/* Login y carga de datos cifrados del Tablero de Rutas CPN. */
(function () {
  const LS = 'cpn-llave-v1';
  const $ = (s) => document.querySelector(s);
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const store = {
    get() { try { return localStorage.getItem(LS); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(LS, v); } catch (e) {} },
    del() { try { localStorage.removeItem(LS); } catch (e) {} },
  };

  // (8-dic-2026, Willy: "se queda 10 seg en negro") pantalla de carga con avance, y los datos cifrados se guardan
  // en el teléfono: solo se vuelven a bajar cuando la noche publica unos nuevos (se compara la fecha del archivo).
  function cargando(txt) {
    let d = document.getElementById('cpn-carga');
    if (txt === null) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement('div'); d.id = 'cpn-carga'; d.setAttribute('role', 'status');
      d.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:#0b3f25;color:#fff;font:16px/1.4 system-ui,sans-serif';
      d.innerHTML = '<img src="logo-cpn.png" alt="" width="84" height="84" style="border-radius:50%"><b style="font-size:20px">Rutas CPN</b><span id="cpn-carga-t"></span>';
      document.body.append(d); }
    d.querySelector('#cpn-carga-t').textContent = txt;
  }
  async function bajarDatos() {
    let lm = null, cache = null;
    try { cache = await caches.open('cpn-datos'); } catch (e) { /* */ }
    try { const h = await fetch('datos.enc.json?h=' + Date.now(), { method: 'HEAD', cache: 'no-store' }); lm = h.headers.get('last-modified') || h.headers.get('etag'); } catch (e) { /* */ }
    if (cache) { try { const c = await cache.match('datos-cpn'); if (c && (!lm || c.headers.get('x-lm') === lm)) { cargando('Abriendo los datos…'); return await c.json(); } } catch (e) { /* */ } }
    cargando('Bajando los datos nuevos…');
    const r = await fetch('datos.enc.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudieron bajar los datos');
    const tot = Number(r.headers.get('content-length')) || 0; let txt;
    if (r.body && r.body.getReader) {
      const rd = r.body.getReader(), partes = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; partes.push(value); n += value.length; cargando('Bajando los datos nuevos… ' + (n / 1048576).toFixed(1) + (tot ? ' de ' + (tot / 1048576).toFixed(1) : '') + ' MB'); }
      txt = await new Blob(partes).text();
    } else txt = await r.text();
    if (cache && lm) { try { await cache.put('datos-cpn', new Response(txt, { headers: { 'x-lm': lm, 'content-type': 'application/json' } })); } catch (e) { /* */ } }
    cargando('Abriendo los datos…');
    return JSON.parse(txt);
  }

  async function derivar(correo, clave, enc) {
    const sal = new Uint8Array([...b64(enc.salt), ...new TextEncoder().encode(correo.trim().toLowerCase())]);
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: enc.it, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
  }

  // (7-dic-2026) v2: los datos van cifrados con una llave propia del paquete; esa llave va envuelta dos veces:
  // con la contraseña de Willy (wa) y con la llave del enlace de los contadores (wc). La clave de Supabase (sa) solo con la de Willy.
  const dec = async (k, o) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(o.iv) }, k, b64(o.ct)));
  async function abrirCon(dk, enc) {
    const k = await crypto.subtle.importKey('raw', dk, 'AES-GCM', false, ['decrypt']);
    let b = await dec(k, enc);
    // (8-dic-2026) los datos vienen comprimidos (gzip) antes de cifrar: pesan ~5 veces menos
    if (enc.z === 'gzip') b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return JSON.parse(new TextDecoder().decode(b));
  }
  async function abrir(llave, enc) {
    if (enc.v === 2) {
      const p = await abrirCon(await dec(llave, enc.wa), enc);
      if (enc.sa) { try { p.supabaseAdmin = new TextDecoder().decode(await dec(llave, enc.sa)); } catch (e) { /* */ } }
      return p;
    }
    const plano = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, llave, b64(enc.ct));
    return JSON.parse(new TextDecoder().decode(plano));
  }

  // (7-dic-2026, Willy) Página de los contadores: mismo tablero del admin, solo lectura, se entra con su enlace (#c-<llave>).
  const LC = 'cpn-contadores-v1';
  const llaveCont = () => { const h = location.hash.slice(1); if (h.startsWith('c-')) { try { localStorage.setItem(LC, h.slice(2)); } catch (e) {} history.replaceState(null, '', location.pathname + location.search + '#v-hoy'); return h.slice(2); } try { return localStorage.getItem(LC); } catch (e) { return null; } };
  async function entrarCont(kc) {
    const enc = await bajarDatos();
    if (enc.v !== 2 || !enc.wc) throw new Error('La página de contadores se activa con la actualización de la noche.');
    const raw = Uint8Array.from(atob(kc.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((kc.length + 3) % 4)), (c) => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    let paquete; try { paquete = await abrirCon(await dec(k, enc.wc), enc); } catch (e) { const x = new Error('Este enlace ya no es válido.'); x.malaClave = true; throw x; }
    document.body.classList.add('modo-cont'); window.CPN = window.CPN || {}; window.CPN.contadores = true;
    mostrarApp(paquete);
    const b = $('#btn-salir'); if (b) b.hidden = true;
    const s = document.getElementById('pp-cont-st'); if (!s) { const st = document.createElement('style'); st.id = 'pp-cont-st'; st.textContent = '.modo-cont [data-vista="tareas"],.modo-cont [data-vista="verificacion"],.modo-cont #v-tareas,.modo-cont #v-verificacion,.modo-cont .side-equipo,.modo-cont [data-vista="abasto"],.modo-cont #v-abasto,.modo-cont [data-cont-oculto]{display:none!important}'; document.head.append(st); }
  }

  function mostrarApp(paquete) {
    cargando(null);
    $('#login').hidden = true;
    $('#app').hidden = false;
    const g = new Date(paquete.generado);
    $('#actualizado').textContent = 'Actualizado ' + g.toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    window.dash.cargar(paquete);
    window.CPN = window.CPN || {}; window.CPN.sbAdmin = paquete.supabaseAdmin || null;
    window.dispatchEvent(new Event('cpn-admin-listo'));
  }

  // "Recordarme": el archivo de datos cambia cada noche, así que el teléfono guarda el acceso
  // cifrado con una llave propia del dispositivo para no pedir la contraseña cada vez.
  async function guardarSesion(correo, clave) {
    const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify({ correo, clave })));
    const jwk = await crypto.subtle.exportKey('jwk', k);
    const enc = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
    store.set(JSON.stringify({ jwk, iv: enc(iv), ct: enc(ct) }));
  }

  async function leerSesion() {
    const s = store.get();
    if (!s) return null;
    try {
      const o = JSON.parse(s);
      const k = await crypto.subtle.importKey('jwk', o.jwk, { name: 'AES-GCM' }, false, ['decrypt']);
      const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(o.iv) }, k, b64(o.ct));
      return JSON.parse(new TextDecoder().decode(p));
    } catch (e) { store.del(); return null; }
  }

  async function entrar(correo, clave, recordar) {
    const enc = await bajarDatos();
    const llave = await derivar(correo, clave, enc);
    let paquete;
    try { paquete = await abrir(llave, enc); }
    catch (e) { const x = new Error('Correo o contraseña incorrectos'); x.malaClave = true; throw x; }
    if (recordar) await guardarSesion(correo, clave);
    mostrarApp(paquete);
  }

  $('#form-login').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = $('#btn-entrar'), err = $('#login-error');
    err.hidden = true; btn.disabled = true; btn.textContent = 'Entrando…';
    try { await entrar($('#correo').value, $('#clave').value, $('#recordar').checked); $('#clave').value = ''; }
    catch (e) { cargando(null); err.textContent = e.message; err.hidden = false; }
    finally { btn.disabled = false; btn.textContent = 'Entrar'; }
  });

  $('#btn-salir').addEventListener('click', () => {
    store.del(); window.dash.vaciar();
    $('#app').hidden = true; $('#login').hidden = false;
  });

  async function arranque() {
    // Página por persona: enlace secreto (?p=...) o enlace guardado en este teléfono (si no hay sesión de Willy).
    const P = window.CPN_PERSONA;
    if (P && P.deUrl) { P.iniciar(); return; }
    const kc = llaveCont();
    if (kc || store.get()) cargando('Entrando…');
    if (kc && !store.get()) {
      for (let i = 0; i < 6; i++) {
        try { await entrarCont(kc); return; }
        catch (e) { if (e.malaClave) { try { localStorage.removeItem(LC); } catch (x) {} break; } if (/noche/.test(e.message)) { cargando(null); $('#login').hidden = false; $('#login-error').textContent = e.message; $('#login-error').hidden = false; return; } await new Promise((r) => setTimeout(r, 4000 * (i + 1))); }
      }
    }
    const s = await leerSesion();
    if (!s && P && P.activo) { P.iniciar(); return; }
    if (!s) { $('#login').hidden = false; return; }
    // (29-nov-2026) si falla la red o GitHub está publicando, NO se borra la sesión: se reintenta. Solo se borra si la contraseña ya no abre los datos.
    for (let i = 0; i < 6; i++) {
      try { await entrar(s.correo, s.clave, false); return; }
      catch (e) { if (e.malaClave) { store.del(); break; } await new Promise((r) => setTimeout(r, 5000 * (i + 1))); }
    }
    cargando(null); $('#login').hidden = false;
  }

  // Al volver a abrir la app (después de la actualización de la noche) se recargan los datos.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || $('#app').hidden) return;
    const s = await leerSesion();
    if (s && !(window.CPN && window.CPN.contadores)) { try { await entrar(s.correo, s.clave, false); } catch (e) {} }
    else if (window.CPN && window.CPN.contadores) { const kc = llaveCont(); if (kc) { try { await entrarCont(kc); } catch (e) {} } }
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  // (24-dic-2026) si la página que se abrió es vieja (copia guardada), se recarga sola con la versión nueva, una vez
  (async () => {
    try {
      const vs = (html) => [...html.matchAll(/src="([\w-]+\.js)\?v=(\d+)"/g)].map((m) => m[1] + m[2]).join('|');
      const actual = vs(document.documentElement.outerHTML);
      const r = await fetch('index.html?nv=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
      const nuevo = vs(await r.text());
      if (nuevo && actual && nuevo !== actual && sessionStorage.getItem('cpn-recarga') !== nuevo) {
        sessionStorage.setItem('cpn-recarga', nuevo);
        try { const ks = await caches.keys(); await Promise.all(ks.filter((k) => k !== 'cpn-datos').map((k) => caches.delete(k))); } catch (e) { /* */ }
        location.reload();
      }
    } catch (e) { /* sin señal: se queda la copia */ }
  })();
  arranque();
})();
