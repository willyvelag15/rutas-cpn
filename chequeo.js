/* Chequeo diario de la unidad (Willy, 30-dic-2026).
   El vendedor, antes de salir: 7 fotos SOLO con la cámara (no galería), 4 preguntas y, si hay, la falla.
   Cada foto se sube en cuanto se toma y el servidor le pone la hora. La tarea de la noche revisa las fotos con IA
   y lo cruza con Motum (que se haya hecho en el CEDIS y antes de salir). */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  // (Willy, 30-dic-2026) orden de la revisión: primero niveles con el motor APAGADO y frío; el tablero (motor encendido) va al final
  const FOTOS = [
    ['placa', 'Placa o número económico', 'Con el motor apagado. Toma la placa de enfrente completa, que se lea.'],
    ['aceite', 'Aceite', 'Motor APAGADO. Saca la bayoneta, límpiala, métela, sácala y toma la foto con la punta y las marcas a la vista.'],
    ['anticongelante', 'Anticongelante', 'Motor APAGADO y frío: el depósito con las marcas MIN y MAX.'],
    ['llantas_chofer', 'Llantas lado chofer', 'Párate a 2 metros, que se vean completas las llantas de ese lado.'],
    ['llantas_copiloto', 'Llantas lado copiloto', 'Párate a 2 metros, que se vean completas las llantas de ese lado.'],
    ['cabina', 'Cabina', 'Desde la puerta del chofer: asientos, piso y tablero.'],
    ['tablero', 'Tablero (ya con el motor encendido)', 'Hasta ahora enciende el motor: que se vea el kilometraje y los testigos.']
  ];
  const PREG = [['frenos', '¿Frenos bien?'], ['claxon', '¿Claxon funciona?'], ['luces', '¿Luces y direccionales funcionan?'], ['espejos', '¿Espejos completos?']];
  const TIPOS = ['Llanta', 'Aceite', 'Luz', 'Frenos', 'Golpe', 'Otro'];
  const LS = 'cpn-chq-'; const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(LS + k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* */ } }, del: (k) => { try { localStorage.removeItem(LS + k); } catch (e) { /* */ } } };
  const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
  const hora = (iso) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

  function css() {
    if (document.getElementById('chq-css')) return;
    const s = document.createElement('style'); s.id = 'chq-css';
    s.textContent = '.chq{display:grid;gap:14px;max-width:640px}.chq-ok{padding:14px;border-radius:10px;background:rgba(48,164,108,.18);border:1px solid rgba(48,164,108,.5)}' +
      '.chq-pend{padding:14px;border-radius:10px;background:rgba(229,72,77,.16);border:1px solid rgba(229,72,77,.5)}.chq-f{display:grid;grid-template-columns:64px 1fr;gap:10px;align-items:center;padding:10px;border:1px solid rgba(127,127,127,.35);border-radius:10px}' +
      '.chq-f.hecha{border-color:rgba(48,164,108,.7)}.chq-th{width:64px;height:64px;border-radius:8px;object-fit:cover;background:rgba(127,127,127,.18);display:flex;align-items:center;justify-content:center;font-size:22px}' +
      '.chq-f b{display:block}.chq-f small{display:block;opacity:.8;margin:2px 0 6px}.chq-btn{font:inherit;padding:10px 14px;border-radius:9px;border:1px solid rgba(127,127,127,.5);background:transparent;color:inherit;cursor:pointer}' +
      '.chq-btn.pri{background:#c9a227;border-color:#c9a227;color:#111;font-weight:600}.chq-btn[disabled]{opacity:.5;cursor:default}.chq-q{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(127,127,127,.2)}' +
      '.chq-sn{display:flex;gap:6px}.chq-sn button{min-width:56px}.chq-sn button[aria-pressed=true].si{background:rgba(48,164,108,.35)}.chq-sn button[aria-pressed=true].no{background:rgba(229,72,77,.4)}' +
      '.chq-chips{display:flex;flex-wrap:wrap;gap:6px}.chq-chips button[aria-pressed=true]{background:rgba(201,162,39,.35)}.chq-err{color:#e5484d}.chq-h{margin:4px 0 0;font-size:15px}';
    document.head.append(s);
  }

  // Comprime a JPEG de 960 px (la foto completa pesaría 3-5 MB)
  async function comprime(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No se pudo leer la foto')); i.src = url; });
      const k = Math.min(1, 960 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.62);
    } finally { URL.revokeObjectURL(url); }
  }
  const ubic = () => new Promise((ok) => { if (!navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, prec: p.coords.accuracy }), () => ok(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }); });

  async function render(cont, o) {
    css(); const { rpc, clave } = o;
    const box = el('div', 'chq'); cont.replaceChildren(box);
    box.append(el('p', 'pp-mia', 'Cargando…'));
    let H = {}; try { H = await rpc('mi_chequeo_hoy', { p_clave: clave() }) || {}; } catch (e) { box.replaceChildren(el('p', 'chq-err', e.message)); return; }
    if (H.fin) {
      const d = el('div', 'chq-ok'); d.append(el('b', null, '✓ Chequeo de hoy enviado a las ' + hora(H.fin)), el('p', 'pp-mia', 'Gracias. Mañana antes de salir te toca otra vez.'));
      box.replaceChildren(d); ls.del('st'); return;
    }
    let S = ls.get('st'); if (!S || S.dia !== hoy() || (H.id && S.id !== H.id)) S = H.id ? { dia: hoy(), id: H.id, inicio: H.inicio, fotos: {}, resp: {}, falla: null } : null;
    if (S && H.fotos) H.fotos.forEach((p) => { if (!S.fotos[p]) S.fotos[p] = 'subida'; });
    const guarda = () => ls.set('st', S);

    if (!S) {
      const d = el('div', 'chq-pend'); d.append(el('b', null, 'Todavía no haces el chequeo de hoy'), el('p', 'pp-mia', 'Hazlo en el CEDIS, antes de salir. Primero revisa niveles con el motor apagado; el motor se enciende hasta la última foto. Son 7 fotos con la cámara, 4 preguntas y, si algo falla, repórtalo. Te toma unos 4 minutos.'));
      const b = el('button', 'chq-btn pri', 'Empezar chequeo'); b.type = 'button';
      const err = el('p', 'chq-err');
      b.addEventListener('click', async () => {
        b.disabled = true; b.textContent = 'Tomando tu ubicación…'; err.textContent = '';
        const u = await ubic();
        try {
          const r = await rpc('chequeo_iniciar', { p_clave: clave(), p_lat: u ? u.lat : null, p_lng: u ? u.lng : null, p_prec: u ? u.prec : null, p_disp: navigator.userAgent });
          S = { dia: hoy(), id: r.id, inicio: r.inicio, fotos: {}, resp: {}, falla: null, sinUbic: !u }; guarda(); render(cont, o);
        } catch (e) { err.textContent = e.message; b.disabled = false; b.textContent = 'Empezar chequeo'; }
      });
      d.append(b, err); box.replaceChildren(d); return;
    }

    box.replaceChildren();
    if (S.sinUbic) box.append(el('p', 'chq-err', 'No se pudo tomar tu ubicación. Activa la ubicación del teléfono para esta página.'));
    box.append(el('h4', 'chq-h', '1. Fotos en este orden (solo con la cámara; el motor se enciende hasta la última)'));
    const tomaFoto = (punto, onOk) => {
      const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
      inp.addEventListener('change', async () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        const vieja = f.lastModified && (Date.now() - f.lastModified > 3 * 60 * 1000);
        try { const b64 = await comprime(f); await rpc('chequeo_foto', { p_clave: clave(), p_id: S.id, p_punto: punto, p_foto: b64 }); onOk(b64, vieja); }
        catch (e) { alertaEn(e.message); }
      });
      inp.click();
    };
    const msg = el('p', 'chq-err'); const alertaEn = (t) => { msg.textContent = t; };
    const botonesF = [];
    const bloquea = () => botonesF.forEach((b, i) => { const prev = i === 0 || S.fotos[FOTOS[i - 1][0]]; if (b.textContent !== 'Subiendo…') b.disabled = !prev; b.title = prev ? '' : 'Primero toma la foto anterior'; });
    FOTOS.forEach(([k, t, ins], idx) => {
      const f = el('div', 'chq-f' + (S.fotos[k] ? ' hecha' : ''));
      const th = el('div', 'chq-th', S.fotos[k] ? '✓' : '📷');
      const tx = el('div'); tx.append(el('b', null, t), el('small', null, ins));
      const b = el('button', 'chq-btn', S.fotos[k] ? 'Tomar otra vez' : 'Tomar foto'); b.type = 'button';
      b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Subiendo…'; tomaFoto(k, (b64, vieja) => {
        S.fotos[k] = 'subida'; if (vieja) { S.viejas = Array.from(new Set((S.viejas || []).concat(k))); } guarda();
        const im = el('img', 'chq-th'); im.src = b64; th.replaceWith(im); f.classList.add('hecha'); b.disabled = false; b.textContent = 'Tomar otra vez'; bloquea(); pintaEnviar();
      }); setTimeout(() => { if (b.textContent === 'Subiendo…' && !S.fotos[k]) { b.disabled = false; b.textContent = 'Tomar foto'; } }, 15000); });
      botonesF.push(b); tx.append(b); f.append(th, tx); box.append(f);
    });
    bloquea();

    box.append(el('h4', 'chq-h', '2. Preguntas'));
    PREG.forEach(([k, t]) => {
      const q = el('div', 'chq-q'); q.append(el('span', null, t)); const sn = el('div', 'chq-sn');
      [['si', 'Sí'], ['no', 'No']].forEach(([v, tt]) => { const b = el('button', 'chq-btn ' + v, tt); b.type = 'button'; b.setAttribute('aria-pressed', String(S.resp[k] === v)); b.addEventListener('click', () => { S.resp[k] = v; guarda(); sn.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintaEnviar(); }); sn.append(b); });
      q.append(sn); box.append(q);
    });

    box.append(el('h4', 'chq-h', '3. ¿Algo falla?'));
    const fz = el('div', 'chq-chips'); const det = el('div', 'chq');
    const pintaFalla = () => {
      det.replaceChildren(); if (!S.falla) return;
      const ff = el('div', 'chq-f' + (S.falla.foto ? ' hecha' : '')); const th = el('div', 'chq-th', S.falla.foto ? '✓' : '📷'); const tx = el('div'); tx.append(el('b', null, 'Foto de la falla'), el('small', null, 'Que se vea bien qué es lo que falla.'));
      const b = el('button', 'chq-btn', S.falla.foto ? 'Tomar otra vez' : 'Tomar foto'); b.type = 'button';
      b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Subiendo…'; tomaFoto('falla', (b64) => { S.falla.foto = true; guarda(); const im = el('img', 'chq-th'); im.src = b64; th.replaceWith(im); ff.classList.add('hecha'); b.disabled = false; b.textContent = 'Tomar otra vez'; pintaEnviar(); }); });
      tx.append(b); ff.append(th, tx); det.append(ff);
      const ch = el('div', 'chq-chips'); TIPOS.forEach((t) => { const x = el('button', 'chq-btn', t); x.type = 'button'; x.setAttribute('aria-pressed', String(S.falla.tipo === t)); x.addEventListener('click', () => { S.falla.tipo = t; guarda(); ch.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', String(y === x))); pintaEnviar(); }); ch.append(x); });
      det.append(el('b', null, '¿Qué es?'), ch);
      const gv = el('div', 'chq-chips'); [['sale', 'Puedo salir'], ['nosale', 'No puedo salir']].forEach(([v, t]) => { const x = el('button', 'chq-btn', t); x.type = 'button'; x.setAttribute('aria-pressed', String(S.falla.gravedad === v)); x.addEventListener('click', () => { S.falla.gravedad = v; guarda(); gv.querySelectorAll('button').forEach((y) => y.setAttribute('aria-pressed', String(y === x))); pintaEnviar(); }); gv.append(x); });
      const nota = el('input'); nota.type = 'text'; nota.placeholder = 'Detalle (opcional)'; nota.className = 'chq-btn'; nota.value = S.falla.nota || ''; nota.addEventListener('input', () => { S.falla.nota = nota.value.slice(0, 200); guarda(); });
      det.append(el('b', null, '¿Puedes salir así?'), gv, nota);
    };
    [['no', 'No, todo bien'], ['si', 'Sí, reportar falla']].forEach(([v, t]) => { const b = el('button', 'chq-btn', t); b.type = 'button'; b.setAttribute('aria-pressed', String(v === 'si' ? !!S.falla : S.sinFalla === true)); b.addEventListener('click', () => { if (v === 'si') { S.falla = S.falla || {}; S.sinFalla = false; } else { S.falla = null; S.sinFalla = true; } guarda(); fz.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintaFalla(); pintaEnviar(); }); fz.append(b); });
    box.append(fz, det); pintaFalla();

    box.append(el('p', 'pp-mia', 'Reportar una falla no cuenta en tu contra. Lo que cuenta es que haya una falla y no se reporte.'));
    const env = el('button', 'chq-btn pri', 'Enviar chequeo'); env.type = 'button'; const falta = el('p', 'pp-mia');
    function pintaEnviar() {
      const f = FOTOS.filter(([k]) => !S.fotos[k]).length; const q = PREG.filter(([k]) => !S.resp[k]).length;
      const fl = S.falla ? (!S.falla.foto || !S.falla.tipo || !S.falla.gravedad) : S.sinFalla !== true;
      const L = []; if (f) L.push(f + ' foto' + (f > 1 ? 's' : '')); if (q) L.push(q + ' pregunta' + (q > 1 ? 's' : '')); if (fl) L.push(S.falla ? 'completar la falla' : 'decir si algo falla');
      env.disabled = L.length > 0; falta.textContent = L.length ? 'Falta: ' + L.join(', ') + '.' : '';
    }
    env.addEventListener('click', async () => {
      env.disabled = true; env.textContent = 'Enviando…'; const u = await ubic();
      const resp = Object.assign({}, S.resp, { segundos: Math.round((Date.now() - Date.parse(S.inicio)) / 1000), fotosViejas: S.viejas || [] });
      try { await rpc('chequeo_terminar', { p_clave: clave(), p_id: S.id, p_respuestas: resp, p_falla: S.falla, p_lat: u ? u.lat : null, p_lng: u ? u.lng : null }); ls.del('st'); render(cont, o); if (o.alTerminar) o.alTerminar(); }
      catch (e) { msg.textContent = e.message; env.disabled = false; env.textContent = 'Enviar chequeo'; }
    });
    box.append(falta, env, msg); pintaEnviar();
  }

  // Aviso rojo para el inicio del vendedor
  async function aviso(cont, o) {
    css(); try { const H = await o.rpc('mi_chequeo_hoy', { p_clave: o.clave() }) || {}; if (H.fin) return;
      const d = el('button', 'chq-pend'); d.type = 'button'; d.style.cssText = 'width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer;margin-bottom:12px';
      d.append(el('b', null, '🔴 Te falta el chequeo de tu unidad de hoy'), el('div', 'pp-mia', 'Tócalo para hacerlo antes de salir.'));
      d.addEventListener('click', () => o.abrir && o.abrir()); cont.prepend(d);
    } catch (e) { /* sin conexión: no se muestra */ }
  }
  window.CPN_CHQ = { render, aviso, FOTOS, PREG };
})();

/* Admin · Flotilla › "Chequeo de unidades": lo del día en vivo (Supabase) + la revisión con IA de la noche (dataset chequeo). */
(function () {
  if (!window.dash) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const clave = () => (window.CPN && window.CPN.sbAdmin) || null;
  const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' }) : '—');
  const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
  const NOM = { placa: 'Placa', tablero: 'Tablero', aceite: 'Aceite', anticongelante: 'Anticongelante', llantas_chofer: 'Llantas chofer', llantas_copiloto: 'Llantas copiloto', cabina: 'Cabina', falla: 'Falla' };
  const st = { dia: null };
  async function fotos(id, box) {
    box.replaceChildren(el('p', 'note', 'Cargando fotos…'));
    try { const F = await window.cpnRpc('admin_chequeo_fotos', { p_clave: clave(), p_id: id }) || []; box.replaceChildren();
      const g = el('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px';
      F.forEach((f) => { const d = el('figure'); d.style.margin = '0'; const im = el('img'); im.src = f.foto; im.style.cssText = 'width:100%;border-radius:8px;cursor:zoom-in'; im.addEventListener('click', () => window.open().document.write('<img src="' + f.foto + '" style="max-width:100%">')); d.append(im, el('figcaption', 'note', (NOM[f.punto] || f.punto) + ' · ' + hora(f.en))); g.append(d); });
      box.append(g);
    } catch (e) { box.replaceChildren(el('p', 'note', 'No se pudieron abrir las fotos: ' + e.message)); }
  }
  async function pinta(e) {
    const d = dash.data('chequeo'); const N = d && d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null;   // revisión de la noche
    const dias = N && N.dias ? Object.keys(N.dias).sort().reverse() : [];
    if (!st.dia) st.dia = hoy();
    const bar = el('div', 'al-bar'); const sel = el('select'); [hoy()].concat(dias.filter((x) => x !== hoy())).forEach((x) => { const o = el('option', null, new Date(x + 'T12:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) + (x === hoy() ? ' (hoy, en vivo)' : '')); o.value = x; sel.append(o); });
    sel.value = st.dia; sel.addEventListener('change', () => { st.dia = sel.value; pinta(e); }); bar.append(sel);
    const box = el('div'); e.replaceChildren(bar, box);
    let vivo = [];
    if (clave()) { try { vivo = await window.cpnRpc('admin_chequeos', { p_clave: clave(), p_desde: st.dia }) || []; vivo = vivo.filter((c) => String(new Date(c.inicio).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })) === st.dia); } catch (err) { box.append(el('p', 'note', 'Sin conexión a los chequeos en vivo: ' + err.message)); } }
    const R = (N && N.dias && N.dias[st.dia]) || {}; const rutas = (N && N.rutas) || ['Ruta 1', 'Ruta 2', 'Ruta 3', 'Ruta 4', 'Ruta 5', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
    const filas = rutas.map((ru) => { const c = vivo.filter((x) => x.ruta === ru && x.fin).slice(-1)[0] || vivo.filter((x) => x.ruta === ru).slice(-1)[0]; return { ru, c, ia: R[ru] || null }; });
    const hechos = filas.filter((f) => f.c && f.c.fin).length;
    const kv = el('div', 'kv'); const t = (k, v) => { const x = el('div'); x.append(el('span', null, k), el('b', null, v)); kv.append(x); };
    t('Chequeos completos', hechos + ' de ' + rutas.length); t('Con falla', String(filas.filter((f) => f.c && f.c.falla).length)); t('No pueden salir', String(filas.filter((f) => f.c && f.c.falla && f.c.falla.gravedad === 'nosale').length));
    if (N && N.dias && N.dias[st.dia]) t('Revisadas con IA', 'sí (noche)'); else t('Revisadas con IA', st.dia === hoy() ? 'hoy en la noche' : 'no');
    box.append(kv);
    const tb = el('table', 'cpn-t'); const hr = el('tr'); ['Ruta', 'Vendedor', 'Estado', 'Hora', 'Duración', 'Preguntas', 'Falla', 'Revisión IA'].forEach((x) => hr.append(el('th', null, x))); tb.append(el('thead')); tb.tHead.append(hr); const bd = el('tbody');
    filas.forEach(({ ru, c, ia }) => {
      const tr = el('tr'); const sem = !c ? '🔴 Sin chequeo' : !c.fin ? '🟡 Sin terminar' : c.falla && c.falla.gravedad === 'nosale' ? '🔴 No puede salir' : c.falla ? '🟡 Con falla' : '🟢 Completo';
      const r = (c && c.respuestas) || {}; const malas = ['frenos', 'claxon', 'luces', 'espejos'].filter((k) => r[k] === 'no');
      const dur = r.segundos ? Math.round(r.segundos / 60) + ' min' + (r.segundos < 180 ? ' ⚠️' : '') : '—';
      const iaTxt = ia ? ((ia.semaforo === 'rojo' ? '🔴 ' : ia.semaforo === 'amarillo' ? '🟡 ' : '🟢 ') + (ia.resumen || '')) : '—';
      [ru, c ? (c.nombre || '') : '', sem, c ? hora(c.inicio) + (c.fin ? '–' + hora(c.fin) : '') : '—', dur, c && c.fin ? (malas.length ? 'No: ' + malas.join(', ') : 'Todo sí') : '—', c && c.falla ? [c.falla.tipo, c.falla.gravedad === 'nosale' ? 'no sale' : 'sale', c.falla.nota].filter(Boolean).join(' · ') : '—', iaTxt].forEach((x) => tr.append(el('td', null, x)));
      bd.append(tr);
      if (c) { tr.style.cursor = 'pointer'; const fr = el('tr'); const td = el('td'); td.colSpan = 8; fr.hidden = true; fr.append(td); tr.addEventListener('click', () => { fr.hidden = !fr.hidden; if (!fr.hidden && !td.firstChild) { if (ia && ia.detalle) td.append(el('p', 'note', ia.detalle)); const fb = el('div'); td.append(fb); fotos(c.id, fb); } }); bd.append(fr); }
    });
    tb.append(bd); const w = el('div', 'tblwrap'); w.append(tb); box.append(w);
    box.append(el('p', 'note', 'Toca una ruta para ver sus fotos. Cada noche la actualización revisa las fotos con IA (niveles, llantas, testigos, kilometraje contra Motum, placa, fotos repetidas y limpieza) y si el chequeo se hizo en el CEDIS antes de salir.'));
  }
  dash.draw('chequeoX', (e) => { pinta(e); });
})();
