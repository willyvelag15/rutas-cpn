/* Página por persona (13-nov-2026): se entra con el enlace secreto (?p=...) más el código de acceso que pone Willy.
   Tareas para responder (todas) y llamadas de verificación (recepción). Habla con Supabase solo por funciones. */
(function () {
  const SB = { u: 'https://musaubwzbtilbtqymixq.supabase.co', k: 'sb_publishable_v4noGaAwCkdTdkwxODyfMA_Wh_jwM28' };
  async function rpc(fn, body) {
    let r;
    try {
      r = await fetch(SB.u + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB.k, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    } catch (e) { throw new Error('Sin conexión a internet. Intenta de nuevo.'); }
    const t = await r.text();
    if (!r.ok) { let m = ''; try { m = JSON.parse(t).message; } catch (e) {} throw new Error(m || 'No se pudo completar. Intenta de nuevo.'); }
    return t ? JSON.parse(t) : null;
  }
  // (8-dic-2026, Willy) la página abre al instante con lo último que se vio en este teléfono y luego se actualiza sola
  const CK = (k) => './pp-cache/' + k + '/' + encodeURIComponent(String(tok || '').slice(-24));
  async function cget(k) { try { const c = await caches.open('cpn-datos'); const r = await c.match(CK(k)); return r ? await r.json() : null; } catch (e) { return null; } }
  async function cput(k, v) { try { const c = await caches.open('cpn-datos'); await c.put(CK(k), new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } })); } catch (e) { /* */ } }
  window.cpnRpc = rpc;

  const LT = 'cpn-pagina-tok', LP = 'cpn-pagina-pin';
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
  const deUrl = new URLSearchParams(location.search).get('p');
  if (deUrl) ls.set(LT, deUrl);
  // (Willy, 24-nov-2026) sin ?p= en el link, el enlace guardado solo se usa en la app instalada en el celular;
  // en el navegador, el link normal abre la app del administrador (antes abría la última página por persona).
  // (4-dic-2026) también cuenta como app instalada en fullscreen/minimal-ui o abierta desde el ícono en Android
  const instalada = (() => { try { return ['standalone', 'fullscreen', 'minimal-ui'].some((m) => window.matchMedia('(display-mode: ' + m + ')').matches) || window.navigator.standalone === true || String(document.referrer || '').startsWith('android-app://'); } catch (e) { return false; } })();
  // (4-dic-2026, Willy) al instalar la página de una persona en el celular, la app abre DIRECTO su enlace (?p=...):
  // el manifiesto se arma con start_url = su enlace, así ya no depende de lo guardado en el teléfono.
  if (deUrl) {
    try {
      const base = new URL('./', location.href).href;
      const man = { name: 'Rutas CPN', short_name: 'Rutas CPN', lang: 'es-MX', start_url: base + '?p=' + encodeURIComponent(deUrl), scope: base, display: 'standalone', orientation: 'portrait',
        background_color: '#0B3F25', theme_color: '#0B3F25', icons: [{ src: base + 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: base + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] };
      const lk = document.querySelector('link[rel="manifest"]');
      if (lk) lk.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(man));
    } catch (e) { /* */ }
  }
  const tok = deUrl || (instalada ? ls.get(LT) : null);
  // (Willy, 4-dic-2026) los vendedores abrían el link sin ?p= y les salía el acceso del administrador:
  // en esa pantalla se pone un botón a su página (si el teléfono ya la abrió antes) o el aviso de usar su enlace.
  if (!tok) {
    const _pon = () => {
      const f = document.getElementById('form-login'); if (!f || f.querySelector('.pp-ir')) return;
      const t = ls.get(LT); const box = document.createElement('div'); box.className = 'pp-ir';
      box.style.cssText = 'margin-top:18px;padding:12px;border-radius:12px;background:rgba(255,255,255,.12);color:#fff;text-align:center;font-size:14px;line-height:1.4';
      if (t) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Soy del equipo: entrar a mi página';
        b.style.cssText = 'width:100%;padding:12px;border-radius:10px;border:2px solid #fff;background:transparent;color:#fff;font:inherit;font-weight:700';
        b.addEventListener('click', () => { location.href = './?p=' + encodeURIComponent(t); });
        box.append(b);
      } else {
        box.textContent = 'Esta pantalla es solo del administrador. Vendedores y equipo: abran el enlace que les mandó Willy por WhatsApp y pongan su código.';
      }
      f.append(box);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _pon); else _pon();
  }

  const AREA = { almacen_pn: 'Almacén Piedras Negras', almacen_mix: 'Almacén Mixtequilla', recepcion: 'Recepción', sistemas: 'SIAD y Power Sales', encargada_mix: 'Encargada Mixtequilla', vendedor: 'Vendedor', contadora: 'Contabilidad', admin: 'Administrador' };
  const PRONTO = {};
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hoy = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
  const dia = (s) => { if (!s) return ''; const d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const hora = (s) => (s ? new Date(s).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  // Sección del puesto -> pantalla del admin (Willy, 24-nov-2026)
  const ESPEJO = { productos: 'productos', inventario: 'inventario', carga: 'inventario', abasto: 'abasto', avance: 'global', ventas: 'semana',
    clientesMes: 'rendcli', clientesMesBere: 'rendcli', riesgo: 'rendcli', saturacion: 'rendcli', calidad: 'rendcli', margen: 'utilidad', gastovar: 'utilidad',
    bonos: 'bono', bonificacion: 'bonificacion' };
  const _VN = {}; const VNODO = (v) => { if (!_VN[v]) _VN[v] = document.getElementById('v-' + v); return _VN[v]; };
  Object.values(ESPEJO).forEach((v) => VNODO(v));
  const st = { pin: null, yo: null, vista: null, todos: false, ruta: null, pzPer: null, sec: null };
  const clave = () => tok + ':' + (st.pin || '');

  function mostrarForm(msg) {
    $('#pp-form').hidden = false; $('#pp-cuerpo').hidden = true;
    const e = $('#pp-error'); e.hidden = !msg; e.textContent = msg || '';
    setTimeout(() => { const i = $('#pp-codigo'); if (i) i.focus(); }, 50);
  }

  async function entrar(pin, recordar) {
    st.pin = pin;
    const yoC = recordar ? await cget('yo') : null;
    if (yoC && yoC.pin === pin) {
      st.yo = yoC.yo;
      // se valida el código en segundo plano; si ya no sirve, se pide otra vez
      rpc('quien_soy', { p_clave: clave() }).then((y) => { st.yo = y; cput('yo', { pin, yo: y }); }).catch((e) => { if (/código|Enlace/i.test(e.message)) { ls.del(LP); mostrarForm(e.message); } });
    } else {
      st.yo = await rpc('quien_soy', { p_clave: clave() });
      if (recordar) cput('yo', { pin, yo: st.yo });
    }
    if (recordar) ls.set(LP, pin); else ls.del(LP);
    $('#pp-form').hidden = true; $('#pp-cuerpo').hidden = false;
    $('#pp-nombre').textContent = 'Hola, ' + st.yo.nombre.split(' ')[0];
    $('#pp-area').textContent = (AREA[st.yo.rol] || '') + (st.yo.ruta ? ' · ' + st.yo.ruta : '');
    const vistas = st.yo.rol === 'recepcion' ? [['panel', 'Mi resumen'], ['llamadas', 'Llamadas'], ['tareas', 'Mis tareas']]
      : st.yo.rol === 'vendedor' ? [['panel', 'Mi avance'], ['tareas', 'Mis tareas']]
      : st.yo.rol === 'contadora' ? [['panel', 'Subir archivos'], ['tareas', 'Mis tareas']]
      : [['panel', 'Mi resumen'], ['hallazgos', 'Hallazgos'], ['tareas', 'Mis tareas']];
    if (!st.vista || !vistas.some((v) => v[0] === st.vista)) st.vista = vistas[0][0];
    const nav = $('#pp-tabs'); nav.replaceChildren(); nav.hidden = vistas.length < 2;
    vistas.forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(st.vista === k)); b.addEventListener('click', () => { st.vista = k; [...nav.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pintar(); }); nav.append(b); });
    const pr = $('#pp-pronto'); pr.hidden = !PRONTO[st.yo.rol]; pr.textContent = PRONTO[st.yo.rol] || '';
    await pintar();
  }

  async function pintar() {
    const v = $('#pp-vista'); v.setAttribute('aria-busy', 'true');
    try { if (st.vista === 'panel') { st.refrescar = true; await pintarPanel(v); } else if (st.vista === 'llamadas') await pintarLlamadas(v); else if (st.vista === 'hallazgos') await pintarHallazgos(v); else await pintarTareas(v); }
    catch (e) {
      if (/código|Enlace/i.test(e.message)) { ls.del(LP); mostrarForm(e.message); return; }
      v.replaceChildren(el('p', 'pp-err', e.message));
    } finally { v.removeAttribute('aria-busy'); }
  }


  /* ---------- Mi resumen: tablero por puesto (17-nov-2026, rediseño: inicio con indicadores + menú de íconos) ---------- */
  const IC = {
    inicio: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    cierre: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    abasto: 'M3 20h18M5 20V10h6v10M13 20V6h6v14',
    diasInvPN: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    diasInvMIX: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
    bonosTodas: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6',
    programa: 'M2 16V6h11v10M13 9h4.5l3.5 4v3h-8M6 18.5a2 2 0 1 0 0-.01M17 18.5a2 2 0 1 0 0-.01',
    inventario: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    carga: 'M3 17h4l3-8h7l4 8M7 17v2M17 17v2M9 13h8',
    envase: 'M9 3h6M10 3v4l-3 4v9a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-9l-3-4V3M7 13h10',
    productos: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
    crecimiento: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    ventasCli: 'M4 19h16M7 16V9m5 7V5m5 11v-4',
    tickets: 'M4 5h16v4a2 2 0 0 0 0 4v6H4v-6a2 2 0 0 0 0-4zM9 9h6M9 13h6M9 17h4',
    avance: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M21 3l-9 9',
    ventas: 'M4 19V9M10 19V5M16 19v-7M22 19H2',
    liquidaciones: 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 10v4M18 10v4',
    trasRegreso: 'M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    sinCompra: 'M9 8a3.5 3.5 0 1 0 0-.01M2.5 20a6.5 6.5 0 0 1 13 0M17 9l4 4M21 9l-4 4',
    scorecard: 'M9 5h10M9 12h10M9 19h10M4 5l1 1 2-2M4 12l1 1 2-2M4 19l1 1 2-2',
    paradas: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 9.5m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    bonos: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 21h8M9 17h6',
    bonificacion: 'M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zM12 7h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z',
    gastovar: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
    margen: 'M19 5L5 19M7 7m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M17 17m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    slides: 'M3 4h18v12H3zM12 16v4M8 20h8M7 12l3-3 2 2 4-4',
    inv: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
    viajesRec: 'M2 16V6h11v10M13 9h4.5l3.5 4v3h-8M6 18.5a2 2 0 1 0 0-.01M17 18.5a2 2 0 1 0 0-.01M5 10l2 2 4-4',
    pron: 'M4 4h16v16H4zM4 9h16M9 4v16M12 13h5M12 16h3',
    chequeo: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
    cal: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M7 14h3M7 17h3M14 14l2 2 3-3',
    clientesMes: 'M3 20h18M6 16l4-5 3 3 5-7',
    riesgo: 'M12 3l9 16H3zM12 10v4M12 17h.01',
    saturacion: 'M4 20V10M10 20V4M16 20v-8M22 20H2'
  };
  ['clientes:clientesMes', 'semana:sinCompra', 'metaVend:avance', 'topVend:clientesMes', 'caidaVend:riesgo', 'satVend:saturacion', 'productosVend:productos', 'hoy:sinCompra', 'productividad:bonos'].forEach((x) => { const [k, v] = x.split(':'); if (!IC[k]) IC[k] = IC[v] || IC.ventas; });
  const icono = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', IC[k] || IC.ventas); s.append(p); return s; };
  const CORTO = { chequeo: 'Chequeo de mi unidad', cal: 'Calendario de inventario', viajesRec: 'Viajes por confirmar', diasInvPN: 'Días de inventario PN', diasInvMIX: 'Días de inventario Mixtequilla', bonosTodas: 'Bonos de todas las rutas', avance: 'Avance', ventas: 'Ventas', productos: 'Productos', liquidaciones: 'Liquidaciones', envase: 'Envase', scorecard: 'Scorecard', sinCompra: 'Sin compra', trasRegreso: 'Ventas en CEDIS', paradas: 'Paradas', bonos: 'Bonos', productividad: 'Productividad', abasto: 'Abasto', programa: 'Programa Heineken', inventario: 'Inventario camiones', carga: 'Carga', bonificacion: 'Bonificación', gastovar: 'Gasto variable', margen: 'Margen', cierre: 'Cierre del día', slides: 'Presentación', inv: 'Subir inventario', pron: 'Pronóstico S+2', clientesMes: 'Clientes del mes', riesgo: 'Clientes en riesgo', saturacion: 'Saturación semanal', calidad: 'Calidad de datos', hoy: 'Tu lista de hoy', clientes: 'Clientes', semana: 'Para esta semana', tickets: 'Tickets', ventasCli: 'Ventas por cliente', crecimiento: 'Crecen y caen', metaVend: 'Tu meta', topVend: 'Mejores clientes', caidaVend: 'Clientes en caída', satVend: 'Saturación', productosVend: 'Tus productos' };

  function tilesDe(s) { const t = el('div', 'hal-tiles'); (s.tiles || []).forEach((x) => { const d = el('div', 'hal-tile' + (x.tono ? ' ' + x.tono : '')); d.append(el('span', null, x.k), el('b', null, x.v)); if (x.s) d.append(el('small', null, x.s)); t.append(d); }); return t; }
  function tablaDe(cols, filas, ok) {
    const iR = cols.findIndex((x) => x[0] === 'Ruta');
    const F = filas.filter((f) => iR < 0 || ok(f[iR]));
    if (!F.length) return el('p', 'pp-mia', 'Nada que mostrar.');
    const w = el('div', 'tblwrap'); const t = el('table', 'cpn-t pp-tarj'); const h = el('tr'); cols.forEach(([n, cl]) => h.append(el('th', cl || null, n)));
    t.append(el('thead')); t.tHead.append(h); const b = el('tbody');
    F.forEach((f) => { const tr = el('tr'); f.forEach((x, i) => { const td = el('td', (cols[i] && cols[i][1]) || null, x); td.setAttribute('data-k', (cols[i] && cols[i][0]) || ''); tr.append(td); }); b.append(tr); });
    t.append(b); w.append(t); return w;
  }

  async function pintarPanel(v, rDado) {
    if (st.yo && st.yo.rol === 'contadora') { await pintarContadora(v); return; }   // (Willy, 17-dic-2026) su página es para subir los archivos del banco y de Heineken
    let r = rDado;
    if (!r && st.panelR && !st.refrescar) r = st.panelR;   // moverse entre secciones no vuelve a pedir nada
    st.refrescar = false;
    if (!r) {
      const rc = await cget('panel');
      const fresco = rpc('mi_panel', { p_clave: clave() });
      if (rc) {
        fresco.then((rf) => { const firma = (x) => x && x.datos ? (x.actualizado || '') + ':' + JSON.stringify(x.datos).length : ''; cput('panel', rf); st.panelR = rf; if (firma(rf) !== firma(rc) && st.vista === 'panel') pintarPanel(v, rf).catch(() => {}); }).catch(() => {});
        r = rc;
      } else {
        if (!v.firstChild) v.append(el('p', 'pp-res', 'Cargando tu información…'));
        r = await fresco; cput('panel', r);
      }
    }
    st.panelR = r;
    let P = r && r.datos;
    // (25-nov-2026) los paneles grandes viajan comprimidos (gzip + base64) para que suban completos cada noche
    if (P && P.gz && st._rP === r && st._P) P = st._P;
    else if (P && P.gz) { try { const bin = Uint8Array.from(atob(P.gz), (c) => c.charCodeAt(0)); const ds = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip')); P = JSON.parse(await new Response(ds).text()); st._rP = r; st._P = P; } catch (e) { console.error('[panel] gz', e); P = null; } }
    v.replaceChildren();
    if (!P) { v.append(el('p', 'pp-res', 'Tu resumen se carga con la actualización de la noche.')); return; }
    const esVend = st.yo.rol === 'vendedor';
    const ok = (txt) => !st.ruta || !txt || !/^Ruta \d+$/.test(txt) || txt === st.ruta;
    // Con una ruta elegida, cada sección usa sus números de esa ruta (porRuta) y no los de todas
    const S = (P.secciones || []).filter((s) => s.id !== 'envase').map((s) => (st.ruta && s.porRuta && s.porRuta[st.ruta]) ? Object.assign({}, s, s.porRuta[st.ruta]) : s);
    const items = [];
    if (st.yo.rol === 'almacen_pn') items.push({ id: 'inv' });   // (Willy, 29-nov-2026) el pronóstico lo hace Willy: a Rubí solo le queda inventario
    if (st.yo.rol === 'almacen_mix') items.push({ id: 'inv' });   // (25-nov-2026) con el mismo reporte de días de inventario que Rubí
    if ((st.yo.rol === 'almacen_pn' || st.yo.rol === 'almacen_mix') && P.viajesRec) items.splice(1, 0, { id: 'viajesRec' });
    if (st.yo.rol === 'almacen_pn' && P.pron && P.pron.calendario) items.splice(1, 0, { id: 'cal' });   // (Willy, 30-dic-2026) calendario de días de inventario en la página de Rubí   // (Willy, 17-dic-2026) capturan lo que bajó de cada viaje
    if ((P.slides || []).length && window.CPN_PZ && !esVend) items.push({ id: 'slides' });
    // (Willy, 12-dic-2026) vendedor: Clientes (buscador) y Para esta semana arriba; fuera Tu lista de hoy, Ventas por cliente, Mejores clientes y Clientes en caída
    const QUITA_VEND = new Set(['hoy', 'ventasCli', 'topVend', 'caidaVend']);
    if (esVend && window.CPN_CHQ) items.push({ id: 'chequeo' });   // (Willy, 30-dic-2026) chequeo diario de la unidad, primero en su menú
    if (esVend) { items.push({ id: 'clientes' }); if (semanaOps(P).length) items.push({ id: 'semana' }); }
    // (Willy, 24-nov-2026) mismas pantallas que el admin: si el panel trae los datos del admin (ds), esas secciones se ven igual
    const ESP = P.ds && window.dash && window.dash.cargar ? ESPEJO : null;
    if (ESP) { window.CPN = window.CPN || {}; window.CPN.sinMargen = st.yo.rol === 'encargada_mix'; window.CPN.espejo = true; if (window.CPN._dsCargado !== P) { window.dash.cargar({ datasets: P.ds }); window.CPN._dsCargado = P; } }
    const yaV = new Set();
    S.forEach((s) => {
      if (esVend && QUITA_VEND.has(s.id)) return;
      if (ESP && s.id === 'crecimiento' && S.some((q) => q.id === 'productos')) return;
      const vv = ESP && ESP[s.id]; if (vv) { if (yaV.has(vv)) return; yaV.add(vv); }
      items.push({ id: s.id, s });
    });
    if (esVend && (P.slides || []).length && window.CPN_PZ) items.push({ id: 'slides' });
    if (st.sec && !items.some((x) => x.id === st.sec)) st.sec = null;

    const dash = el('div', 'pp-dash');
    // menú lateral (computadora) / barra de íconos
    const menu = el('nav', 'pp-menu'); menu.setAttribute('aria-label', 'Secciones');
    const boton = (id, t) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String((st.sec || 'inicio') === id)); b.append(icono(id), el('span', null, t)); b.addEventListener('click', () => { st.sec = id === 'inicio' ? null : id; pintarPanel(v); window.scrollTo({ top: 0, behavior: 'smooth' }); }); return b; };
    menu.append(boton('inicio', 'Inicio'));
    items.forEach((x) => menu.append(boton(x.id, (esVend && x.id === 'slides') ? 'Mi análisis semanal' : (CORTO[x.id] || (x.s && x.s.titulo) || x.id))));
    const main = el('div', 'pp-main');
    const velo = el('div', 'pp-velo');
    const cierra = () => { menu.classList.remove('abierto'); velo.classList.remove('abierto'); };
    velo.addEventListener('click', cierra);
    dash.append(menu, velo, main); v.append(dash);
    // celular: menú lateral que se abre con el botón ☰ (Willy, 21-nov-2026: nada de puro scroll)
    const mb = el('button', 'pp-menubtn'); mb.type = 'button'; mb.setAttribute('aria-label', 'Abrir menú');
    mb.append(el('span', 'pp-hamb', '☰'), el('span', null, (st.sec ? (((esVend && st.sec === 'slides') ? 'Mi análisis semanal' : CORTO[st.sec]) || ((items.find((x) => x.id === st.sec) || {}).s || {}).titulo || 'Menú') : 'Menú')));
    mb.addEventListener('click', () => { menu.classList.add('abierto'); velo.classList.add('abierto'); });
    main.append(mb);

    const cab = el('div', 'pp-cabeza');
    cab.append(el('span', 'pp-mia', 'Datos al ' + dia(P.corte) + ' · se actualiza cada noche'));
    const rutas = P.rutas || [];
    if (rutas.length > 1 && st.sec !== 'inv' && st.sec !== 'pron' && st.sec !== 'tickets' && !(P.ds && ESPEJO[st.sec])) {
      const f = el('div', 'pp-rutas'); ['Todas'].concat(rutas).forEach((x) => { const b = el('button', null, x === 'Todas' ? x : x.replace('Ruta ', 'R')); b.type = 'button'; b.setAttribute('aria-pressed', String((st.ruta || 'Todas') === x)); b.addEventListener('click', () => { st.ruta = x === 'Todas' ? null : x; pintarPanel(v); }); f.append(b); });
      cab.append(f);
    }
    main.append(cab);

    if (!st.sec) {
      { const root = document.querySelector('#persona .pp'); if (root) root.classList.remove('pp-ancho'); }
      if (esVend && window.CPN_CHQ) { const av = el('div'); main.append(av); window.CPN_CHQ.aviso(av, { rpc, clave, abrir: () => { st.sec = 'chequeo'; pintarPanel(v); window.scrollTo({ top: 0 }); } }); }
      if (/^almacen_/.test(st.yo.rol) && P.viajesRec && window.CPN_VC) { const av = el('div'); main.append(av); window.CPN_VC.aviso(av, P.viajesRec.viajes, st.yo.rol === 'almacen_mix' ? 'Mixtequilla' : 'Piedras Negras', rpc, clave, () => { st.sec = 'viajesRec'; pintarPanel(v); window.scrollTo({ top: 0 }); }); }   // (Willy, 30-dic-2026)
      if (esVend && (P.slides || []).length) main.append(inicioVendedor(P));
      else {
        // indicadores clave: el primer cuadro de cada sección
        const k = el('div', 'pp-kpis');
        S.forEach((s) => { const x = (s.tiles || [])[0]; if (!x || k.children.length >= 6) return; const d = el('button', 'pp-kpi' + (x.tono ? ' ' + x.tono : '')); d.type = 'button'; d.append(icono(s.id), el('span', null, x.k), el('b', null, x.v)); if (x.s) d.append(el('small', null, x.s)); d.addEventListener('click', () => { st.sec = s.id; pintarPanel(v); }); k.append(d); });
        main.append(k);
        if (P.mix && (P.mix.filas || []).length) main.append(graficaMix(P.mix));
      }
      // (21-nov-2026, Willy) sin cuadros de secciones en el Inicio: todo se abre desde el menú lateral
      return;
    }

    const it = items.find((x) => x.id === st.sec);
    { const root = document.querySelector('#persona .pp'); if (root) root.classList.toggle('pp-ancho', st.sec === 'pron' || st.sec === 'inv'); }
    const c = el('section', 'card pp-panel');
    const h = el('div', 'pp-sec-cab'); const vb = el('button', 'pp-volver'); vb.type = 'button'; vb.setAttribute('aria-label', 'Volver al inicio'); vb.textContent = '‹'; vb.addEventListener('click', () => { st.sec = null; pintarPanel(v); });
    h.append(vb, icono(it.id), el('h3', null, it.s ? it.s.titulo : (esVend && it.id === 'slides') ? 'Mi análisis semanal' : CORTO[it.id]));
    c.append(h);
    if (ESP && ESP[it.id] && VNODO(ESP[it.id])) {
      const nodo = VNODO(ESP[it.id]); nodo.hidden = false; nodo.classList.add('pp-espejo');
      nodo.querySelectorAll('[data-solo-admin]').forEach((x) => { x.hidden = true; });
      if (window.CPN.sinMargen) nodo.querySelectorAll('[data-dinero]').forEach((x) => { x.hidden = true; });
      c.append(nodo); main.append(c); { const root = document.querySelector('#persona .pp'); if (root) root.classList.add('pp-ancho'); }
      setTimeout(() => window.dash.drawAll(), 30); return;
    }
    if (it.id === 'hoy') { c.append(listaHoy(P)); main.append(c); return; }
    if (it.id === 'clientes') { c.append(buscadorClientes(P)); main.append(c); return; }
    if (it.id === 'chequeo' && window.CPN_CHQ) { const b = el('div'); window.CPN_CHQ.render(b, { rpc, clave }); c.append(b); main.append(c); return; }
    if (it.id === 'cal' && window.CPN_PRON && window.CPN_PRON.calendarioSolo) { const b = el('div'); window.CPN_PRON.calendarioSolo(b, P.pron); c.append(b); main.append(c); { const root = document.querySelector('#persona .pp'); if (root) root.classList.add('pp-ancho'); } return; }
    if (it.id === 'viajesRec') { c.append(await viajesRecibidos(P)); main.append(c); return; }
    if (it.id === 'semana') { const ul = el('ul', 'pp-sem'); semanaOps(P).forEach((x) => ul.append(el('li', null, x))); c.append(el('p', 'pp-mia', 'Lo que te conviene trabajar esta semana para crecer tu venta.'), ul); main.append(c); return; }
    if (it.id === 'tickets' && window.CPN_TK) { const b = el('div'); window.CPN_TK.render(b, it.s.tk || [], { ficha: window.CPN_CLIDET && P.ds ? (id) => window.CPN_CLIDET.abrir(id) : null }); c.append(b); main.append(c); { const root = document.querySelector('#persona .pp'); if (root) root.classList.add('pp-ancho'); } return; }
    // (Willy, 24-nov-2026) ventas por cliente con pesos, por día, semana y mes
    if (it.id === 'ventasCli' && it.s.vc && window.CPN_VCLI) { const b = el('div'); window.CPN_VCLI.render(b, it.s.vc); c.append(b); main.append(c); return; }
    if (it.id === 'crecimiento' && window.CPN_CREC) { const b = el('div'); window.CPN_CREC.render(b, it.s.crec, { rutas: (P.rutas || []).map((r) => Number(String(r).replace(/\D/g, ''))) }); c.append(b); main.append(c); return; }
    // (Willy, 24-nov-2026) Programa Heineken de Rubí en recuadros, más fácil de leer
    if (it.id === 'programa' && P.pron && P.pron.programa && window.CPN_PRON && window.CPN_PRON.programaCards) { const b = el('div'); window.CPN_PRON.programaCards(b, P.pron); c.append(b); main.append(c); return; }
    if (it.id === 'inv') {
      // (Willy, 24-nov-2026) a la derecha, el reporte de días de inventario listo para imprimir
      const pr = P.pron; const der = el('div', 'ir-der');
      // (Willy, 25-nov-2026) Joselin tiene el mismo reporte con el inventario de Mixtequilla y la venta de las rutas 4 y 6
      const ALM = st.yo.rol === 'almacen_mix' ? 'Mixtequilla' : 'Piedras Negras'; const LSK = st.yo.rol === 'almacen_mix' ? 'cpn-inv-ult-mix' : 'cpn-inv-ult';
      const pinta = (src) => { try { if (window.CPN_INVREP) window.CPN_INVREP.render(der, pr, src); } catch (e) { der.replaceChildren(el('p', 'pp-err', 'No se pudo armar el reporte: ' + e.message)); } };
      const ultimo = () => { try { const u = JSON.parse(localStorage.getItem(LSK)); if (u && pr && u.ts > Date.parse((pr.generado || '') + 'Z')) return { archivo: u.nombre, cuando: u.ts, porClave: u.porClave, nombres: u.nombres }; } catch (e) { /* */ } return pr ? { archivo: pr.inventarioArchivo, cuando: Date.parse((pr.fecha || '') + 'T12:00') || Date.now() } : null; };
      const izq = await cajaInventario(true, null, async (file, almacen) => {
        if (!pr || almacen !== ALM || !/\.xls[xm]?$/i.test(file.name) || !window.CPN_INVREP) return;
        try { const L = await window.CPN_INVREP.leer(file); const u = { nombre: file.name, ts: Date.now(), porClave: L.porClave, nombres: L.nombres }; try { localStorage.setItem(LSK, JSON.stringify(u)); } catch (e) { /* */ } pinta({ archivo: u.nombre, cuando: u.ts, porClave: u.porClave, nombres: u.nombres }); }
        catch (e) { der.replaceChildren(el('p', 'pp-err', 'Se subió, pero no pude leer el Excel para el reporte: ' + e.message)); }
      });
      if (pr) {
        const g = el('div', 'ir-grid'); g.append(izq, der); c.append(g); const u0 = ultimo(); pinta(u0);
        // (Willy, 24-nov-2026) el último inventario de Piedras Negras que se subió, aunque se haya subido desde otra computadora
        (async () => { try {
          const L = (await rpc('mis_inventarios', { p_clave: clave() })).filter((x) => x.almacen === ALM && /\.xls[xm]?$/i.test(x.nombre || ''));
          const u = L[0]; if (!u || !(Date.parse(u.subido_en) > Date.parse((pr.generado || '') + 'Z')) || (u0 && u0.cuando >= Date.parse(u.subido_en) - 60000 && u0.porClave)) return;
          const f = await rpc('mi_inventario', { p_clave: clave(), p_id: u.id }); if (!f || !f.contenido) return;
          const bin = atob(f.contenido); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
          const R = await window.CPN_INVREP.leer(new Blob([a]));
          pinta({ archivo: u.nombre, cuando: Date.parse(u.subido_en), porClave: R.porClave, nombres: R.nombres });
        } catch (e) { /* sin la función en Supabase se queda con el de la noche */ } })();
      } else { c.append(izq); c.append(el('p', 'pp-mia', 'El reporte de días de inventario aparece aquí en cuanto tu página reciba la venta del mes (se actualiza cada noche).')); }
      main.append(c); return;
    }
    if (it.id === 'pron') {
      // Pronóstico S+2 editable (Willy, 20-nov-2026): la app sugiere el pedido en viajes y Rubí lo ajusta
      if (P.pron && window.CPN_PRON) {
        const box = el('div'); c.append(box);
        window.CPN_PRON.render(box, P.pron, { subir: (nombre, b64) => rpc('subir_inventario', { p_clave: clave(), p_almacen: 'Pronóstico S+2', p_nombre: nombre, p_tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', p_contenido: b64 }) });
        const det = el('details', 'pp-det'); det.append(el('summary', null, 'O sube tu archivo de pronóstico'), await cajaInventario(true, 'pron')); c.append(det);
      } else c.append(await cajaInventario(true, 'pron'));
      main.append(c); return;
    }
    if (it.id === 'slides') {
      const PZ = window.CPN_PZ;
      const per = []; P.slides.forEach((x) => { if (!per.some((p) => p.id === x.periodo.id)) per.push(x.periodo); });
      const sel = el('select', 'pp-sel'); per.forEach((p) => { const o = el('option', null, p.etiqueta + (p.tipo === 'mes' ? ' (al ' + dia(p.hasta) + ')' : p.completa ? '' : ' (en curso)')); o.value = p.id; sel.append(o); });
      if (st.pzPer && per.some((p) => p.id === st.pzPer)) sel.value = st.pzPer;
      const caja = el('div', 'pz-list');
      const dibuja = () => { st.pzPer = sel.value; caja.replaceChildren(); const pp = per.find((p) => p.id === sel.value);
        P.slides.filter((x) => x.periodo.id === sel.value && ok(x.slide.ruta)).forEach((x) => { const w = el('div', 'pz-wrap'); w.style.alignItems = 'flex-start'; const n = PZ.slide(x.slide, pp, P.corte); w.append(n); caja.append(w); const z = Math.min(1, (caja.clientWidth || 540) / 540); if (z < 1) n.style.zoom = z; }); };
      sel.addEventListener('change', dibuja); c.append(sel, caja); main.append(c); dibuja(); return;
    }
    const s = it.s;
    if ((s.id === 'riesgo' || s.id === 'saturacion') && window.CPN_CLI) {
      if (s.nota) c.append(el('p', 'pp-mia', s.nota));
      const box = el('div', 'envf'); c.append(box); main.append(c);
      if (s.id === 'riesgo') { st.rsg = st.rsg || {}; window.CPN_CLI.riesgo(box, { filas: (s.cli || {}).filas || [], okRuta: ok, estado: st.rsg }); }
      else window.CPN_CLI.satSem(box, { sem: (s.sat || {}).sem || [], filas: (s.sat || {}).casos || [], okRuta: ok });
      return;
    }
    if (s.id === 'clientesMes' && s.cli && window.CPN_CLI) {
      if (s.nota) c.append(el('p', 'pp-mia', s.nota));
      const box = el('div', 'envf rcli'); c.append(box); main.append(c);
      st.cli = st.cli || {};
      // (Willy, 24-nov-2026) Monse y Berenice: al picarle a un cliente se abre su ficha completa, como en el admin
      const fx = s.cli.fichas; const crS = (P.secciones || []).find((q) => q.id === 'crecimiento');
      const ficha = fx && window.CPN_CLIDET ? (id) => window.CPN_CLIDET.abrir(id, { clientes: fx.clientes || [], crecimiento: crS && crS.crec ? [crS.crec] : [], clientes_mes: s.cli.filas, clientes_mes_det: s.cli.det, dinero: P.dinero !== false, sinMargen: !!s.cli.sinMargen }) : null;
      window.CPN_CLI.render(box, { filas: s.cli.filas, det: s.cli.det, okRuta: ok, estado: st.cli, dinero: P.dinero !== false, sinMargen: !!s.cli.sinMargen, ficha });
      return;
    }
    if (s.id === 'recorridos' && s.rec && window.CPN_REC) {   // (Willy, 29-nov-2026) recorridos para Berenice
      if (s.nota) c.append(el('p', 'pp-mia', s.nota));
      const box = el('div', 'rc-host'); c.append(box); main.append(c);
      { const root = document.querySelector('#persona .pp'); if (root) root.classList.add('pp-ancho'); }
      st.rec = st.rec || { ruta: null, fecha: null, i: 0 };
      setTimeout(() => window.CPN_REC.render(box, s.rec.filter((o) => ok('Ruta ' + o.ruta)), { dinero: P.dinero !== false, estado: st.rec }), 30);
      return;
    }
    if (s.id === 'envase' && s.mov && window.CPN_ENV) {
      if (s.nota) c.append(el('p', 'pp-mia', s.nota));
      const box = el('div', 'envf'); c.append(box); main.append(c);
      st.env = st.env || {};
      window.CPN_ENV.render(box, { mov: s.mov, corteDev: s.corteDev, okRuta: ok, estado: st.env });
      return;
    }
    if (s.nota) c.append(el('p', 'pp-mia', s.nota));
    if (s.tiles && s.tiles.length) c.append(tilesDe(s));
    if (s.cols && s.cols.length) c.append(tablaDe(s.cols, s.filas, ok));
    [s.detalle, s.detalle2].forEach((dd, i) => { if (!dd) return; const d = el('details'); if (i === 1) d.open = true; d.append(el('summary', null, dd.titulo), tablaDe(dd.cols, dd.filas, ok)); c.append(d); });
    main.append(c);
  }

  /* ---------- Gráficas de pastel: cómo se reparte la venta por producto (día, semana, mes) ---------- */
  const COLS_P = ['#2E7D4F', '#E0A43A', '#3B82C4', '#C0392B', '#8E5BB5', '#16A3A3', '#D9653B', '#7A8B2E', '#9AA0A6'];
  function graficaMix(M) {
    const w = el('section', 'card pp-mix');
    st.mix = st.mix || { per: 'dia', med: 'cajas', fecha: null };
    const m = st.mix;
    const F = (M.filas || []).filter((x) => !st.ruta || 'Ruta ' + x[1] === st.ruta);
    const fechas = [...new Set((M.filas || []).map((x) => x[0]))].sort();
    if (!fechas.length) return w;
    const ult = fechas[fechas.length - 1];
    if (!m.fecha || !fechas.includes(m.fecha)) m.fecha = ult;
    const lun = (s0) => { const d = new Date(s0 + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    const h = el('div', 'pp-mix-cab');
    h.append(el('h3', null, 'Cómo se reparte la venta por producto' + (st.ruta ? ' · ' + st.ruta : '')));
    const ctr = el('div', 'pp-mix-ctr');
    const seg = (opts, key) => { const g = el('div', 'pp-seg'); opts.forEach(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(m[key] === v)); b.addEventListener('click', () => { m[key] = v; w.replaceWith(graficaMix(M)); }); g.append(b); }); return g; };
    ctr.append(seg([['dia', 'Día'], ['sem', 'Semana'], ['mes', 'Mes']], 'per'));
    const meds = [['cajas', 'Cajas'], ['hl', 'Hl']]; if (M.dinero) meds.push(['pesos', '$']);
    ctr.append(seg(meds, 'med'));
    let opciones;
    if (m.per === 'dia') opciones = fechas.slice().reverse().map((f) => [f, dia(f)]);
    else if (m.per === 'sem') opciones = [...new Set(fechas.map(lun))].sort().reverse().map((f) => [f, 'Semana del ' + dia(f)]);
    else opciones = [...new Set(fechas.map((f) => f.slice(0, 7)))].sort().reverse().map((f) => [f, new Date(f + '-15T12:00:00').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })]);
    const sel = el('select', 'pp-sel'); opciones.forEach(([v, t]) => { const o = el('option', null, t); o.value = v; sel.append(o); });
    const k0 = m.per === 'dia' ? m.fecha : m.per === 'sem' ? lun(m.fecha) : m.fecha.slice(0, 7);
    sel.value = opciones.some((o) => o[0] === k0) ? k0 : opciones[0][0];
    sel.addEventListener('change', () => { const v0 = sel.value; m.fecha = m.per === 'dia' ? v0 : m.per === 'sem' ? (fechas.filter((f) => lun(f) === v0).pop() || v0) : (fechas.filter((f) => f.slice(0, 7) === v0).pop() || ult); w.replaceWith(graficaMix(M)); });
    ctr.append(sel);
    h.append(ctr); w.append(h);
    const clave0 = sel.value;
    const enPer = (f) => m.per === 'dia' ? f === clave0 : m.per === 'sem' ? lun(f) === clave0 : f.slice(0, 7) === clave0;
    const iv = m.med === 'cajas' ? 3 : m.med === 'hl' ? 4 : 5;
    const ag = {}; F.filter((x) => enPer(x[0])).forEach((x) => { ag[x[2]] = (ag[x[2]] || 0) + (x[iv] || 0); });
    const tot = Object.values(ag).reduce((a, b) => a + b, 0);
    if (!tot) { w.append(el('p', 'pp-mia', 'Sin venta en ese periodo.')); return w; }
    const orden = Object.entries(ag).sort((a, b) => b[1] - a[1]);
    const top = orden.slice(0, 8).map(([i, v]) => [M.productos[i], v]);
    const resto = orden.slice(8).reduce((a, x) => a + x[1], 0); if (resto > 0) top.push(['Otros ' + (orden.length - 8) + ' productos', resto]);
    const fmt = (v) => m.med === 'pesos' ? '$' + Math.round(v).toLocaleString('es-MX') : m.med === 'hl' ? (Math.round(v * 10) / 10).toLocaleString('es-MX') + ' Hl' : Math.round(v).toLocaleString('es-MX') + ' cajas';
    const cuerpo = el('div', 'pp-mix-cuerpo');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('class', 'pp-pastel'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Reparto de la venta por producto');
    let a0 = -Math.PI / 2;
    top.forEach(([n, v], i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2;
      const path = document.createElementNS(NS, 'path');
      const R1 = 92, R0 = 56;
      const p = (r, a) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
      const big = a1 - a0 > Math.PI ? 1 : 0;
      const [x1, y1] = p(R1, a0), [x2, y2] = p(R1, a1 - 0.0001), [x3, y3] = p(R0, a1 - 0.0001), [x4, y4] = p(R0, a0);
      path.setAttribute('d', `M${x1},${y1}A${R1},${R1} 0 ${big} 1 ${x2},${y2}L${x3},${y3}A${R0},${R0} 0 ${big} 0 ${x4},${y4}Z`);
      path.setAttribute('fill', COLS_P[i % COLS_P.length]); path.setAttribute('stroke', 'var(--color-panel)'); path.setAttribute('stroke-width', '1.5');
      const tt = document.createElementNS(NS, 'title'); tt.textContent = n + ': ' + fmt(v) + ' (' + Math.round(v / tot * 100) + '%)'; path.append(tt);
      svg.append(path); a0 = a1;
    });
    const t1 = document.createElementNS(NS, 'text'); t1.setAttribute('x', 100); t1.setAttribute('y', 98); t1.setAttribute('text-anchor', 'middle'); t1.setAttribute('class', 'pp-pastel-v'); t1.textContent = m.med === 'pesos' ? '$' + (tot >= 1e6 ? (tot / 1e6).toFixed(2) + 'M' : Math.round(tot / 1000) + 'k') : Math.round(tot).toLocaleString('es-MX');
    const t2 = document.createElementNS(NS, 'text'); t2.setAttribute('x', 100); t2.setAttribute('y', 118); t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('class', 'pp-pastel-k'); t2.textContent = m.med === 'cajas' ? 'cajas' : m.med === 'hl' ? 'hectolitros' : 'venta';
    svg.append(t1, t2);
    const ley = el('ul', 'pp-ley');
    top.forEach(([n, v], i) => { const li = el('li'); const sw = el('i'); sw.style.background = COLS_P[i % COLS_P.length]; li.append(sw, el('span', null, n), el('b', null, Math.round(v / tot * 100) + '%'), el('small', null, fmt(v))); ley.append(li); });
    cuerpo.append(svg, ley); w.append(cuerpo);
    w.append(el('p', 'pp-mia', (m.per === 'dia' ? 'Venta del ' + dia(m.fecha) : m.per === 'sem' ? 'Semana del ' + dia(clave0) + ' (lunes a sábado)' : 'Mes completo al ' + dia(ult)) + (st.ruta ? '' : ', todas las rutas') + '. Usa los botones de ruta de arriba para ver una sola.'));
    return w;
  }

  /* ---------- Inicio del vendedor, hecho para el celular ---------- */
  function listaHoy(P) {
    const H = P.hoy;
    if (H && (H.clientes || []).length) {
      const lh = el('section', 'card pp-hoy');
      const pend = H.clientes.filter((c) => !c.comproSemana);
      lh.append(el('h3', null, 'Tu lista del ' + H.dia + ' ' + dia(H.fecha).replace(/^\S+\s/, '')));
      lh.append(el('p', 'pp-mia', H.clientes.length + ' clientes te tocan. ' + (pend.length ? pend.length + ' no te han comprado últimamente: ábreles venta primero.' : 'Todos te compraron la semana pasada, ¡a mantenerlo!')));
      const ul = el('ul', 'pp-hoy-l');
      H.clientes.forEach((c, i) => {
        const li = el('li', (c.comproSemana ? '' : 'pend') + (i >= 12 ? ' oculto' : ''));
        const top = el('div', 'pp-hoy-top'); top.append(el('b', null, cpnCli(c, 'id')), el('span', 'pill ' + (c.comproSemana ? 'ok' : 'warn'), c.comproSemana ? 'te compró' : 'ábrele venta'));
        li.append(top);
        if (c.motivo.length) li.append(el('small', null, c.motivo.join(' · ')));
        if (c.ofrecer.length) { const o = el('div', 'pp-hoy-of'); o.append(el('span', null, 'Ofrécele: ')); c.ofrecer.forEach((x) => o.append(el('span', 'pill' + (c.bono.includes(x) ? ' ok' : ''), x + (c.bono.includes(x) ? ' (bono)' : '')), document.createTextNode(' '))); li.append(o); }
        ul.append(li);
      });
      lh.append(ul);
      if (H.clientes.length > 12) { const m = el('button', 'pp-btn2', 'Ver los ' + H.clientes.length); m.type = 'button'; m.addEventListener('click', () => { ul.querySelectorAll('.oculto').forEach((x) => x.classList.remove('oculto')); m.remove(); }); lh.append(m); }
      return lh;
    }
    return el('p', 'pp-mia', 'Tu lista sale con la actualización de la noche.');
  }

  /* ---------- Pastel de marcas del vendedor (Willy, 21-nov-2026): su cartera por marca, saturación contra XX Lager ---------- */
  const MARCAS_RE = [[/^(XX|DOS EQUIS)/i, 'XX Lager'], [/^TECATE/i, 'Tecate'], [/^CARTA BLANCA/i, 'Carta Blanca'], [/^INDIO/i, 'Indio'], [/^SOL\b/i, 'Sol'],
    [/^HEINEKEN/i, 'Heineken'], [/^AMSTEL/i, 'Amstel Ultra'], [/^MILLER/i, 'Miller'], [/^SUPERIOR/i, 'Superior'], [/^BOHEMIA/i, 'Bohemia'],
    [/^COORS/i, 'Coors'], [/^NOCHE BUENA/i, 'Noche Buena'], [/^STRONGBOW/i, 'Strongbow'], [/^KLOSTER/i, 'Kloster'], [/^LAGUNITAS/i, 'Lagunitas']];
  const marcaDe = (p) => { const x = MARCAS_RE.find(([r]) => r.test(String(p).trim())); return x ? x[1] : String(p).trim().split(/\s+/).slice(0, 2).join(' '); };
  function graficaMarcas(P) {
    const sP = (P.secciones || []).find((x) => x.id === 'productosVend');
    if (!sP || !(sP.filas || []).length) return null;
    const num = (t) => parseFloat(String(t).replace(/,/g, '')) || 0;
    const ag = {}; sP.filas.forEach((f) => { const m = marcaDe(f[0]); ag[m] = (ag[m] || 0) + num(f[2]); });
    const tot = Object.values(ag).reduce((a, b) => a + b, 0);
    if (!tot) return null;
    const xx = ag['XX Lager'] || 0; const sat = 1 - xx / tot;
    const orden = Object.entries(ag).sort((a, b) => (a[0] === 'XX Lager' ? -1 : b[0] === 'XX Lager' ? 1 : b[1] - a[1]));
    const top = orden.length <= 9 ? orden.slice() : orden.slice(0, 8); const resto = orden.length <= 9 ? 0 : orden.slice(8).reduce((a, x) => a + x[1], 0); if (resto > 0) top.push(['Otras ' + (orden.length - 8) + ' marcas', resto]);
    const COL = ['#1F7A45', '#E0A526', '#3B82C4', '#C2410C', '#8B5CF6', '#0EA5A4', '#DB2777', '#65A30D', '#94A3B8'];
    const w = el('section', 'card pp-mix');
    const h = el('div', 'pp-mix-cab'); h.append(el('h3', null, 'Tu cartera por marca')); w.append(h);
    const ok = sat >= 0.13;
    const res = el('div', 'hal-tiles');
    [['Saturación', Math.round(sat * 100) + '%', 'meta: 13% o más', ok ? 'ok' : 'bad'], ['XX Lager', Math.round((1 - sat) * 100) + '%', 'máximo 87%', ok ? 'ok' : 'bad']].forEach(([k, v, s0, tono]) => { const d = el('div', 'hal-tile ' + tono); d.append(el('span', null, k), el('b', null, v), el('small', null, s0)); res.append(d); });
    w.append(res);
    const cuerpo = el('div', 'pp-mix-cuerpo');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('class', 'pp-pastel'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Tu venta del mes por marca');
    let a0 = -Math.PI / 2;
    top.forEach(([n, v], i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2; const R1 = 92, R0 = 56; const p = (r, a) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; const big = a1 - a0 > Math.PI ? 1 : 0;
      const [x1, y1] = p(R1, a0), [x2, y2] = p(R1, a1 - 0.0001), [x3, y3] = p(R0, a1 - 0.0001), [x4, y4] = p(R0, a0);
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', `M${x1},${y1}A${R1},${R1} 0 ${big} 1 ${x2},${y2}L${x3},${y3}A${R0},${R0} 0 ${big} 0 ${x4},${y4}Z`);
      path.setAttribute('fill', COL[i % COL.length]); path.setAttribute('stroke', 'var(--color-panel)'); path.setAttribute('stroke-width', '1.5');
      const tt = document.createElementNS(NS, 'title'); tt.textContent = n + ': ' + (Math.round(v * 10) / 10) + ' Hl (' + Math.round(v / tot * 100) + '%)'; path.append(tt); svg.append(path); a0 = a1;
    });
    const t1 = document.createElementNS(NS, 'text'); t1.setAttribute('x', 100); t1.setAttribute('y', 98); t1.setAttribute('text-anchor', 'middle'); t1.setAttribute('class', 'pp-pastel-v'); t1.textContent = Math.round(sat * 100) + '%';
    const t2 = document.createElementNS(NS, 'text'); t2.setAttribute('x', 100); t2.setAttribute('y', 118); t2.setAttribute('text-anchor', 'middle'); t2.setAttribute('class', 'pp-pastel-k'); t2.textContent = 'saturación';
    svg.append(t1, t2);
    const ley = el('ul', 'pp-ley');
    top.forEach(([n, v], i) => { const li = el('li'); const sw = el('i'); sw.style.background = COL[i % COL.length]; li.append(sw, el('span', null, n), el('b', null, Math.round(v / tot * 100) + '%'), el('small', null, (Math.round(v * 10) / 10).toLocaleString('es-MX') + ' Hl')); ley.append(li); });
    cuerpo.append(svg, ley); w.append(cuerpo);
    w.append(el('p', 'pp-mia', ok ? 'Vas bien: traes ' + Math.round(sat * 100) + '% de saturación. Mantenlo arriba de 13%.' : 'Te falta saturación: vendes ' + Math.round((1 - sat) * 100) + '% de XX Lager. Ofrece otras marcas para llegar al 13%: unos ' + (Math.round(Math.max(0, (0.13 * tot - (tot - xx)) / 0.87) * 10) / 10) + ' Hl más de otras marcas.'));
    w.append(el('p', 'pp-mia', 'Hectolitros del mes. Saturación = todo lo que no es XX Lager.'));
    return w;
  }

  // "Para esta semana" (Willy, 12-dic-2026): ahora va en su propio botón del menú
  function semanaOps(P) { const sl = P.slides || []; const i = sl.findIndex((x) => x.periodo && x.periodo.tipo === 'semana'); const s = (i >= 0 ? sl[i] : sl[0] || {}).slide || {}; return s.oportunidades || []; }

  /* ---------- Clientes del vendedor (Willy, 12-dic-2026): busca por número, negocio o dueño y ve su ficha para platicar con él. Sin pesos. ---------- */
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const sinAc = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function buscadorClientes(P) {
    const L = P.clientes || []; const w = el('div', 'pp-cli');
    if (!L.length) { w.append(el('p', 'pp-mia', 'Tus clientes aparecen aquí con la actualización de esta noche.')); return w; }
    // (Willy, 12-dic-2026 noche) todos sus clientes en lista, con el buscador fijo arriba
    const inp = el('input', 'pp-cli-q'); inp.type = 'search'; inp.placeholder = 'Buscar: número, negocio o dueño'; inp.setAttribute('aria-label', 'Buscar cliente');
    const barra = el('div', 'pp-cli-bar'); barra.style.cssText = 'position:sticky;top:0;z-index:5;background:var(--color-panel);padding:6px 0';
    const cuenta = el('small', 'pp-mia'); barra.append(inp, cuenta);
    const lista = el('div', 'pp-cli-l'); const ficha = el('div');
    w.append(barra, lista, ficha);
    const abrir = (c) => {
      const volver = el('button', 'pp-btn2', '← Ver todos mis clientes'); volver.type = 'button';
      volver.addEventListener('click', () => { ficha.replaceChildren(); inp.value = ''; pinta(); barra.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      ficha.replaceChildren(volver, fichaCliente(c)); lista.replaceChildren(); cuenta.textContent = ''; inp.value = '#' + c.id + ' ' + (c.n || '');
      ficha.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const pinta = () => {
      const q = sinAc(inp.value.trim().replace(/^#/, '')); lista.replaceChildren();
      const R = q ? L.filter((c) => c.id.includes(q) || sinAc(c.n).includes(q) || sinAc(c.p).includes(q)) : L;
      cuenta.textContent = q ? R.length + ' de ' + L.length + ' clientes' : 'Tus ' + L.length + ' clientes, del que más te compra al que menos. Toca uno para ver su ficha.';
      if (!R.length) lista.append(el('p', 'pp-mia', 'No encontré ese cliente en tu ruta.'));
      R.forEach((c) => { const b = el('button', 'pp-cli-i'); b.type = 'button'; b.append(el('b', null, '#' + c.id + ' · ' + (c.n || 'Sin nombre')), el('small', null, [c.p || '', c.m26 ? 'este mes ' + fmt1(c.m26[mesAct(c)]) + ' Hl' : '', c.dias != null && c.dias > 10 ? c.dias + ' días sin comprar' : ''].filter(Boolean).join(' · '))); b.addEventListener('click', () => abrir(c)); lista.append(b); });
    };
    inp.addEventListener('input', () => { ficha.replaceChildren(); pinta(); });
    inp.addEventListener('focus', () => { if (ficha.childNodes.length) { inp.select(); } });
    pinta(); return w;
  }
  const fmt1 = (x) => (x == null ? '—' : (Math.round(x * 10) / 10).toLocaleString('es-MX'));
  const mesAct = (c) => { let i = 11; while (i > 0 && c.m26[i] == null) i--; return i; };
  function fichaCliente(c) {
    const w = el('section', 'card pp-cli-f'); const mi = mesAct(c);
    w.append(el('h3', null, '#' + c.id + ' · ' + (c.n || 'Sin nombre')));
    w.append(el('p', 'pp-mia', [c.p, c.giro, c.est && c.est !== 'Activo' ? c.est : ''].filter(Boolean).join(' · ')));
    const ch = el('div', 'pp-cli-ch'); const chip = (t, cls) => ch.append(el('span', 'pill' + (cls ? ' ' + cls : ''), t));
    if ((c.diasVisita || []).length) chip('Lo visitas: ' + c.diasVisita.join(', '));
    if (c.prox) chip('Próxima visita: ' + dia(c.prox));
    if (c.ult) chip('Última compra: ' + (String(c.ult).startsWith('mes:') ? MESL[Number(c.ult.slice(9, 11)) - 1] + ' ' + c.ult.slice(4, 8) : dia(c.ult)), c.dias > 10 ? 'warn' : '');
    if (c.dias != null && c.dias > 0) chip('Lleva ' + c.dias + ' días sin comprar', c.dias > 10 ? 'warn' : '');
    if (c.riesgo) chip('Va cayendo: visítalo primero', 'warn');
    w.append(ch);
    // números
    const a26 = c.m26.slice(0, mi + 1).reduce((s, v) => s + (v || 0), 0); const a25 = c.m25.slice(0, mi + 1).reduce((s, v) => s + (v || 0), 0);
    const a26c = c.m26.slice(0, mi).reduce((s, v) => s + (v || 0), 0), a25c = c.m25.slice(0, mi).reduce((s, v) => s + (v || 0), 0);
    const vs = a25c > 0.05 ? a26c / a25c - 1 : null;
    const best = c.m26.slice(0, mi).concat(c.m25).reduce((b, v, i) => (v != null && v > b.v ? { v, i } : b), { v: 0, i: -1 });
    const t = el('div', 'pp-k6');
    const cuadro = (titulo, valor, sub, cls) => { const d = el('div', 'pp-k6-c' + (cls ? ' ' + cls : '')); d.append(el('div', 'pp-k6-t', titulo), el('b', null, valor)); if (sub) d.append(el('small', null, sub)); t.append(d); };
    cuadro('Este mes', fmt1(c.m26[mi]) + ' Hl', c.compras ? c.compras + ' compras · ' + Math.round(c.cajas) + ' cajas' : 'no ha comprado este mes', c.m26[mi] ? 'ok' : 'warn');
    cuadro(MESL[mi].replace(/^./, (x) => x.toUpperCase()) + ' del año pasado', fmt1(c.m25[mi]) + ' Hl', 'el mes completo de 2025');
    cuadro('Promedio al mes', c.prom26 != null ? fmt1(c.prom26) + ' Hl' : '—', c.mesesCompra26 ? 'en ' + c.mesesCompra26 + ' meses que te compró este año' : 'sin compras este año');
    cuadro('Este año contra el año pasado', vs == null ? (a26c > 0 ? 'nuevo' : '—') : (vs >= 0 ? '+' : '') + Math.round(vs * 100) + '%', fmt1(a26c) + ' Hl contra ' + fmt1(a25c) + ' de ene a ' + MESES[Math.max(0, mi - 1)], vs == null ? '' : vs >= 0 ? 'ok' : 'bad');
    cuadro('Cajas por compra', c.cxc != null ? fmt1(c.cxc) : '—', 'lo que te pide cada vez este mes');
    cuadro('Saturación', c.sat != null ? Math.round(c.sat * 100) + '%' : '—', 'otras marcas que no son XX Lager · meta 13%', c.sat == null ? '' : c.sat >= 0.13 ? 'ok' : 'bad');
    w.append(t);
    // gráfica de barras: meses de 2025 contra 2026
    w.append(el('h4', null, 'Mes por mes: este año contra el año pasado (Hl)'));
    const NS = 'http://www.w3.org/2000/svg'; const W = 360, H = 170, m = { t: 10, b: 22, l: 26, r: 4 };
    const mx = Math.max(0.5, ...c.m25, ...c.m26.map((v) => v || 0));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'pp-cli-g'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Hectolitros por mes, 2025 contra 2026');
    const bw = (W - m.l - m.r) / 12; const y = (v) => H - m.b - (v / mx) * (H - m.t - m.b);
    const mk = (tag, at) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k2, v]) => e.setAttribute(k2, v)); svg.append(e); return e; };
    [0, mx / 2, mx].forEach((v) => { mk('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: 'pp-cli-gl' }); const tx = mk('text', { x: m.l - 3, y: y(v) + 3, 'text-anchor': 'end', class: 'pp-cli-gt' }); tx.textContent = fmt1(v); });
    for (let i = 0; i < 12; i++) {
      const x0 = m.l + i * bw; const v1 = c.m25[i] || 0, v2 = c.m26[i];
      const r1 = mk('rect', { x: x0 + bw * 0.12, y: y(v1), width: bw * 0.36, height: Math.max(0, H - m.b - y(v1)), rx: 1.5, class: 'pp-cli-b25' }); const t1 = document.createElementNS(NS, 'title'); t1.textContent = MESL[i] + ' 2025: ' + fmt1(v1) + ' Hl'; r1.append(t1);
      if (v2 != null) { const r2 = mk('rect', { x: x0 + bw * 0.5, y: y(v2), width: bw * 0.36, height: Math.max(0, H - m.b - y(v2)), rx: 1.5, class: 'pp-cli-b26' + (i === mi ? ' parcial' : '') }); const t2 = document.createElementNS(NS, 'title'); t2.textContent = MESL[i] + ' 2026: ' + fmt1(v2) + ' Hl' + (i === mi ? ' (va en curso)' : ''); r2.append(t2); }
      const tx = mk('text', { x: x0 + bw / 2, y: H - 7, 'text-anchor': 'middle', class: 'pp-cli-gt' }); tx.textContent = MESES[i];
    }
    w.append(svg);
    const ley = el('div', 'pp-cli-ley'); ley.append(el('span', 'a25', '2025'), el('span', 'a26', '2026'), el('span', 'par', MESL[mi] + ' va en curso')); w.append(ley);
    // qué compra y qué ofrecer
    if ((c.prods || []).length) { w.append(el('h4', null, 'Lo que te compra este mes')); const ul = el('ul', 'pp-cli-p'); c.prods.forEach((p) => { const li = el('li'); li.append(el('span', null, p[0]), el('b', null, fmt1(p[1]))); ul.append(li); }); w.append(ul); }
    if ((c.huecos || []).length) { const o = el('div', 'pp-cli-of'); o.append(el('h4', null, 'Ofrécele')); c.huecos.forEach((x) => o.append(el('span', 'pill ok', x), document.createTextNode(' '))); w.append(o); }
    // argumentos para platicar
    const arg = [];
    if (vs != null) arg.push(vs >= 0 ? 'Este año te ha comprado ' + Math.round(vs * 100) + '% más que el año pasado. Agradécele y apóyate en eso para ofrecerle algo nuevo.' : 'Este año va ' + Math.round(-vs * 100) + '% abajo que el año pasado (' + fmt1(a26c) + ' Hl contra ' + fmt1(a25c) + '). Pregúntale qué le hace falta o si alguien más le está surtiendo.');
    if (c.m25[mi] > 0.05) arg.push('En ' + MESL[mi] + ' del año pasado te compró ' + fmt1(c.m25[mi]) + ' Hl; este mes lleva ' + fmt1(c.m26[mi]) + '.' + (c.m26[mi] < c.m25[mi] ? ' Todavía hay espacio para pedirle más.' : ' Ya lo pasó, ¡vas bien!'));
    if (best.i >= 0 && best.v > 0.05) arg.push('Su mejor mes fue ' + (best.i < mi ? MESL[best.i] + ' 2026' : MESL[best.i - mi] + ' 2025') + ' con ' + fmt1(best.v) + ' Hl: sí puede vender más.');
    if (c.sat != null && c.sat < 0.13) arg.push('Casi todo lo que te compra es XX Lager. Ofrécele otras marcas' + ((c.huecos || []).length ? ' (empieza por ' + c.huecos[0] + ')' : '') + ' para que tenga más variedad para su cliente.');
    if (c.dias != null && c.dias > 10) arg.push('Lleva ' + c.dias + ' días sin comprar: pasa a verlo aunque no le toque y pregúntale por qué.');
    if (arg.length) { const a = el('section', 'pp-cli-arg'); a.append(el('h4', null, 'Para platicar con él')); const ul = el('ul'); arg.forEach((x) => ul.append(el('li', null, x))); a.append(ul); w.append(a); }
    return w;
  }

  window.__ppVend = { get inicioVendedor() { return inicioVendedor; }, get buscadorClientes() { return buscadorClientes; } };
  window.__ppAlm = { get viajesRecibidos() { return viajesRecibidos; }, get pdfRemision() { return pdfRemision; } };   // solo para pruebas
  function inicioVendedor(P) {
    const w = el('div', 'pp-vend');
    const sl = (P.slides || []).map((x) => x.slide);
    const per = (P.slides || []).map((x) => x.periodo);
    const iAct = per.findIndex((p) => p.tipo === 'semana');
    const s = iAct >= 0 ? sl[iAct] : sl[0];
    if (!s) { w.append(el('p', 'pp-mia', 'Tu avance se carga con la actualización de la noche.')); return w; }
    const K = s.kpi, M = s.mes, Sc = s.score;
    const pc = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
    const n1 = (x) => (x == null ? '—' : (Math.round(x * 10) / 10).toLocaleString('es-MX'));
    const n0 = (x) => (x == null ? '—' : Math.round(x).toLocaleString('es-MX'));
    const barra = (val, max, cls) => { const b = el('div', 'pp-barra'); const i = el('i', cls || ''); i.style.width = Math.min(100, (val / (max || 1)) * 100) + '%'; b.append(i); return b; };
    // (Willy, 12-dic-2026) Inicio: 6 cuadros con su nombre arriba, luego el círculo de marcas y luego los pendientes.
    const mv = (P.secciones || []).find((x) => x.id === 'metaVend'); const aa = mv && (mv.tiles || []).find((x) => /año pasado/i.test(x.k));
    const k = el('div', 'pp-k6');
    const cuadro = (ic, titulo, valor, sub, cls) => { const d = el('div', 'pp-k6-c' + (cls ? ' ' + cls : '')); const h = el('div', 'pp-k6-t'); h.append(icono(ic), el('span', null, titulo)); d.append(h, el('b', null, valor)); if (sub) d.append(el('small', null, sub)); k.append(d); };
    cuadro('avance', 'Venta del mes', n1(M.hlMes) + ' Hl', 'de ' + n0(M.metaHl) + ' Hl de meta · ' + pc(M.avance), (((mv && (mv.tiles || [])[0]) || {}).tono) || '');
    cuadro('crecimiento', 'Contra el año pasado', aa ? aa.v : '—', aa ? aa.s : 'mismo periodo del año pasado', aa ? aa.tono : '');
    cuadro('ventas', 'Cajas vendidas en la semana', n0(K.cajas), per[iAct >= 0 ? iAct : 0].etiqueta);
    cuadro('scorecard', 'Efectividad', pc(Sc.efectividad), 'de cada 10 clientes que visitas, ' + (Sc.efectividad == null ? '—' : Math.round(Sc.efectividad * 10)) + ' te compran', Sc.efectividad < 0.6 ? 'bad' : 'ok');
    cuadro('paradas', 'Visitas programadas visitadas', pc(Sc.cumplimiento), 'de los clientes que te tocaban', Sc.cumplimiento < 0.85 ? 'bad' : 'ok');
    cuadro('cierre', 'Hora de salida', Sc.salida || '—', 'lo ideal: antes de las 10:00', Sc.salida > '10:00' ? 'bad' : 'ok');
    w.append(k);
    { const gm = graficaMarcas(P); if (gm) w.append(gm); }
    if (M.necesitaDia > 0) w.append(el('p', 'pp-mia', 'Para llegar a tu meta ocupas ' + n1(M.necesitaDia) + ' Hl diarios en los ' + M.diasRestan + ' días que quedan.'));
    // pendientes
    if ((s.alertas || []).length) {
      const al = el('section', 'card'); al.append(el('h3', null, 'Pendientes'));
      s.alertas.slice(0, 5).forEach((a) => { const d = el('p', 'pp-alerta ' + (a.nivel === 'alta' ? 'bad' : 'warn')); d.append(el('b', null, a.tipo + ': '), document.createTextNode(a.txt)); al.append(d); });
      w.append(al);
    }
    return w;
  }

  /* ---------- Viajes recibidos (Willy, 17-dic-2026): almacén cuenta lo que bajó de cada viaje del Programa ----------
     Solo cajas, nunca pesos. En la noche se cruza contra el Programa de Franquicias y el estado de cuenta de Heineken. */
  const leerB64 = (file) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(new Error('No se pudo leer el archivo')); r.readAsDataURL(file); });
  // PDF con la misma estructura que la nota de remisión, con lo que capturó almacén (documento interno de CPN)
  let _jspdf = null;
  const cargaJsPDF = () => _jspdf || (_jspdf = new Promise((ok, mal) => { if (window.jspdf) return ok(window.jspdf); const sc = document.createElement('script'); sc.src = 'jspdf.umd.min.js?v=1'; sc.onload = () => ok(window.jspdf); sc.onerror = () => mal(new Error('No se pudo cargar el PDF')); document.head.append(sc); }));
  const imgB64 = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => { try { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); ok([c.toDataURL('image/png'), i.naturalWidth / i.naturalHeight]); } catch (e) { ok(null); } }; i.onerror = () => ok(null); i.src = src; });
  async function pdfRemision(R) {
    const { jsPDF } = await cargaJsPDF();
    const d = new jsPDF({ unit: 'mm', format: 'letter' }); const W = 215.9, M = 14, X2 = W - M;
    const fdmy = (f) => (f ? String(f).slice(8, 10) + '.' + String(f).slice(5, 7) + '.' + String(f).slice(0, 4) : '—');
    const ahora = new Date(R.capturado || Date.now()); const hh = ahora.toTimeString().slice(0, 8);
    d.setLineWidth(0.5); d.rect(M, 10, W - 2 * M, 250);
    const lg = await imgB64('logo-cpn.png'); if (lg) d.addImage(lg[0], 'PNG', M + 4, 13, 22 * lg[1] > 40 ? 40 : 22 * lg[1], 22 * lg[1] > 40 ? 40 / lg[1] : 22);
    d.setFont('helvetica', 'normal'); d.setFontSize(11); d.text('Fecha: ' + fdmy(ahora.toISOString().slice(0, 10)) + ' Hora: ' + hh, X2 - 4, 18, { align: 'right' });
    d.setFont('helvetica', 'bold'); d.setFontSize(14); d.text('NOTA DE REMISIÓN', X2 - 4, 26, { align: 'right' });
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5); d.text('Captura de recepción de almacén · documento interno de CPN', X2 - 4, 31, { align: 'right' });
    let y = 40; d.setFontSize(10); d.setFont('helvetica', 'normal');
    d.text('VENDEDOR/EXPEDIDOR:', M + 4, y); d.setFont('helvetica', 'bold'); d.text('CERVECERÍA CUAUHTÉMOC MOCTEZUMA, S.A. DE C.V.', M + 4, y + 6); d.setFont('helvetica', 'normal');
    d.text('Según la nota de remisión física que llegó con el viaje', M + 4, y + 11);
    const banda = (t, yy) => { d.setLineWidth(0.4); d.line(M, yy, X2, yy); d.setFont('helvetica', 'bold'); d.setFontSize(13); d.text(t, W / 2, yy + 6, { align: 'center' }); d.line(M, yy + 9, X2, yy + 9); d.setFont('helvetica', 'normal'); d.setFontSize(10); return yy + 9; };
    y = banda('DATOS GENERALES', 56) + 7;
    d.text('ORIGEN:', M + 4, y); d.text(R.origen || '—', M + 4, y + 6);
    d.text('COMPRADOR/DESTINATARIO:', W / 2 + 2, y); d.setFont('helvetica', 'bold'); d.text('COMERCIALIZADORA DE PIEDRAS NEGRAS', W / 2 + 2, y + 6); d.setFont('helvetica', 'normal'); d.text('Almacén ' + (R.almacen || ''), W / 2 + 2, y + 11);
    y += 20; d.setFillColor(255, 210, 235); d.rect(M + 3, y - 4.5, 72, 6.5, 'F'); d.setFont('helvetica', 'bold'); d.text('Fecha de Embarque: ' + fdmy(R.fechaEmbarque), M + 4, y); d.setFont('helvetica', 'normal');
    y = banda('DATOS DE TRANSPORTE', y + 5) + 7;
    const par = (k, v, x, yy, rosa) => { if (rosa) { d.setFillColor(255, 210, 235); d.rect(x - 1, yy - 4.5, d.getTextWidth(k + ' ' + v) + 3, 6.5, 'F'); } d.setFont('helvetica', 'bold'); d.text(k, x, yy); const w = d.getTextWidth(k + ' '); d.setFont('helvetica', 'normal'); d.text(String(v || '—'), x + w, yy); };
    par('Pedido del cliente:', R.pedido, W / 2 + 2, y, true); par('Número de Entrega:', R.entrega, M + 4, y);
    par('Pedido p/pago:', R.pedidoPago, W / 2 + 2, y + 7); par('Recibió:', (R.recibio || '') + ' · ' + (R.almacen || ''), M + 4, y + 7);
    y = banda('DETALLE DE ENVÍO', y + 12) + 7;
    const cx = [M + 3, M + 30, M + 118, M + 150, X2 - 4];
    d.setFont('helvetica', 'bold'); d.setFontSize(10);
    [['Código/Material', cx[0], 'left', true], ['Descripción del Material', cx[1], 'left', true], ['Tarimas', cx[3], 'right', true], ['Cajas/Piezas', cx[4], 'right', false]].forEach(([t, x, al, rosa]) => { if (rosa) { const w = d.getTextWidth(t); d.setFillColor(255, 210, 235); d.rect(al === 'right' ? x - w - 1 : x - 1, y - 4.5, w + 2, 6.5, 'F'); } d.text(t, x, y, { align: al }); });
    d.setFont('helvetica', 'normal'); y += 9; let tt = 0, tc = 0;
    R.renglones.forEach((r) => {
      const desc = d.splitTextToSize(r.descripcion || '', 84);
      d.text(String(r.codigo), cx[0], y); d.text(desc, cx[1], y); d.text(r.esTarima ? '0.000' : Number(r.tarimas || 0).toFixed(3), cx[3], y, { align: 'right' });
      d.text(Number(r.cajas || 0).toLocaleString('es-MX'), cx[4], y, { align: 'right' }); tt += r.esTarima ? 0 : Number(r.tarimas || 0); tc += Number(r.cajas || 0);
      y += Math.max(8, desc.length * 5 + 3);
    });
    d.setLineWidth(0.2); d.line(cx[2] - 4, y - 3, X2 - 3, y - 3); d.setFont('helvetica', 'bold'); d.text('Total:', cx[2] - 2, y + 2); d.text(tt.toFixed(3), cx[3], y + 2, { align: 'right' }); d.text(tc.toLocaleString('es-MX'), cx[4], y + 2, { align: 'right' }); d.setFont('helvetica', 'normal');
    y += 12;
    if (R.programa && R.programa.length) {
      d.setFontSize(9); d.setTextColor(90); d.text('Contra el Programa de Franquicias:', M + 4, y); y += 5;
      R.programa.forEach((x) => { d.text('• ' + x, M + 6, y); y += 4.5; }); d.setTextColor(0); d.setFontSize(10); y += 2;
    }
    if (R.nota) { d.setFontSize(9.5); d.text(d.splitTextToSize('Nota: ' + R.nota, W - 2 * M - 8), M + 4, y); d.setFontSize(10); }
    d.line(M + 20, 245, M + 85, 245); d.line(X2 - 85, 245, X2 - 20, 245); d.setFontSize(9);
    d.text('Recibió (almacén)', M + 52, 250, { align: 'center' }); d.text('Entregó (operador)', X2 - 52, 250, { align: 'center' });
    d.setFontSize(7.5); d.setTextColor(120); d.text('Generado en la app Rutas CPN el ' + ahora.toLocaleString('es-MX') + '. Copia de lo capturado por almacén; el original es la nota de remisión física.', W / 2, 257, { align: 'center' });
    d.save('Remision ' + R.pedido + ' ' + fdmy(R.fechaEmbarque) + '.pdf');
  }

  async function viajesRecibidos(P) {
    const VR = P.viajesRec || { viajes: [], catalogo: {} };
    const CAT = VR.catalogo || {};
    const w = el('div', 'vr');
    const hechos = {}; let subidos = []; const VC = window.CPN_VC; const CLAVE = (dat, alm) => String(dat.pedido) + '|' + (alm || dat.almacen || 'Piedras Negras');   // un registro por almacén: el viaje puede bajar en los dos
    try { subidos = await rpc('mis_archivos', { p_clave: clave() }); subidos.filter((x) => x.tipo === 'viaje_recibido').forEach((x) => { const k = CLAVE(x.datos || {}, x.almacen); if ((x.datos || {}).pedido && !hechos[k]) hechos[k] = x; }); }
    catch (e) { w.append(el('p', 'pp-err', 'No pude ver lo que ya capturaste: ' + e.message)); }
    const PROG = Object.fromEntries((VR.viajes || []).map((v) => [String(v.pedido), v]));
    const nombreYo = (st.yo && st.yo.nombre) || '';
    const almacenDe = () => ((st.yo || {}).rol === 'almacen_mix' ? 'Mixtequilla' : 'Piedras Negras');
    const remDe = (dat, cuando) => {
      const v = PROG[String(dat.pedido)];
      const prog = v ? v.productos.map((x) => { const r = (dat.productos || []).find((q) => String(q.material) === String(x.material)); const t = r ? Number(r.tarimas || 0) : 0; return (x.producto + ': Programa ' + x.tarimas + ' tarimas, se capturaron ' + t + (t === x.tarimas ? ' (cuadra)' : ' (NO CUADRA)')); }) : [];
      return { pedido: dat.pedido, entrega: dat.entrega, pedidoPago: dat.pedidoPago, fechaEmbarque: dat.fechaEmbarque || dat.fecha, almacen: dat.almacen, recibio: nombreYo, nota: dat.nota, capturado: cuando, programa: dat.resto === 'sigue' || hechos[CLAVE(dat, dat.almacen === 'Mixtequilla' ? 'Piedras Negras' : 'Mixtequilla')] ? [] : prog,
        renglones: (dat.productos || []).map((q) => ({ codigo: q.material, descripcion: q.producto, tarimas: q.tarimas, cajas: q.cajas, esTarima: String(q.material) === '171015' })) };
    };
    const cuerpo = el('div', 'vr');
    const lista = (aviso) => {
      cuerpo.replaceChildren();
      if (aviso) cuerpo.append(aviso);
      // (Willy, 30-dic-2026) los viajes ya vienen llenos: solo se confirma lo que bajó en este almacén
      const REG = VC.registros(subidos, VR.viajes); const pend = VC.pendientes(VR.viajes, REG, almacenDe());
      cuerpo.append(el('h4', null, pend.length ? 'Por confirmar (' + pend.length + ')' : 'Por confirmar'));
      cuerpo.append(el('p', 'pp-mia', pend.length ? 'Estos viajes ya salieron de planta. Cuando el camión llegue a ' + almacenDe() + ', toca el viaje y confirma lo que bajó aquí. Si se fue directo a ' + (almacenDe() === 'Mixtequilla' ? 'Piedras Negras' : 'Mixtequilla') + ', déjalo: se quita solo cuando lo confirmen allá.' : 'No tienes viajes por confirmar. Los nuevos aparecen con la actualización de la noche.'));
      if (pend.length) { const L = el('div', 'vr-lista'); pend.forEach((v) => L.append(VC.tarjeta(v, REG[v.pedido], almacenDe(), conf))); cuerpo.append(L); }
      const nuevo = el('button', 'pp-btn sec vr-nuevo', 'Llegó un viaje que no está en la lista'); nuevo.type = 'button'; nuevo.addEventListener('click', () => abrir(null)); cuerpo.append(nuevo);
      const H = Object.values(hechos).sort((a, b) => String(b.subido_en).localeCompare(String(a.subido_en)));
      cuerpo.append(el('h4', null, 'Viajes confirmados'));
      const L2 = el('div', 'vr-lista');
      H.slice(0, 20).forEach((x) => {
        const dat = x.datos || {}; const v = PROG[String(dat.pedido)]; const E = v && VC.estado(v, REG[v.pedido]); const cu = E && (E.cuadra ? 'ok' : E.cerrado ? 'dif' : 'falta'); const otroA = (x.almacen || dat.almacen) === 'Mixtequilla' ? 'Piedras Negras' : 'Mixtequilla';
        const c = el('div', 'vr-card ' + (cu === 'dif' ? 'dif' : cu === 'ok' ? 'ok' : ''));
        c.append(el('b', null, 'Pedido ' + dat.pedido + ' · ' + (dat.almacen || '')), el('span', null, 'Embarque ' + dia(dat.fechaEmbarque || dat.fecha) + ' · ' + (dat.productos || []).filter((q) => String(q.material) !== '171015').reduce((a, q) => a + Number(q.cajas || 0), 0).toLocaleString('es-MX') + ' cajas · confirmado ' + hora(x.subido_en)),
          el('small', null, cu === 'dif' ? 'No cuadra con lo que salió de planta: revísalo' : cu === 'ok' ? 'Viaje completo' : cu === 'falta' ? 'Falta que ' + otroA + ' confirme ' + E.faltan.toLocaleString('es-MX') + ' cajas' : 'Se revisa contra el Programa esta noche'));
        const fila = el('div', 'vr-acc');
        const bp = el('button', 'pp-btn', 'Descargar PDF'); bp.type = 'button'; bp.addEventListener('click', async () => { bp.disabled = true; try { await pdfRemision(remDe(dat, x.subido_en)); } catch (e) { alert(e.message); } bp.disabled = false; });
        const be = el('button', 'pp-btn sec', 'Corregir'); be.type = 'button'; be.addEventListener('click', () => (v && dat.origen === 'confirma' && (x.almacen || dat.almacen) === almacenDe() ? conf(v) : abrir(v || null, dat)));
        fila.append(bp, be); c.append(fila); L2.append(c);
      });
      if (!H.length) L2.append(el('p', 'pp-mia', 'Todavía no has confirmado ninguno.'));
      cuerpo.append(L2);
    };
    const anota = (datos) => { const cuando = new Date().toISOString(); const x = { tipo: 'viaje_recibido', almacen: datos.almacen, datos, subido_en: cuando }; subidos.unshift(x); hechos[CLAVE(datos, datos.almacen)] = x; return cuando; };
    const conf = (v) => VC.confirmar(cuerpo, v, VC.registros(subidos, VR.viajes)[v.pedido], almacenDe(), {
      cat: CAT, volver: () => lista(), remision: (q) => abrir(q),
      guardar: async (datos, file) => { await rpc('subir_archivo', { p_clave: clave(), p_tipo: 'viaje_recibido', p_nombre: file ? file.name : 'confirmado ' + datos.pedido, p_mime: file ? (file.type || '') : '', p_contenido: file ? await leerB64(file) : '', p_datos: datos }); },
      listo: (txt, datos) => { anota(datos); const av = el('div', 'vr-ok'); av.append(el('p', 'pp-ok', txt)); lista(av); window.scrollTo({ top: 0 }); } });
    const abrir = (v, previo) => {
      cuerpo.replaceChildren();
      const f = el('form', 'vr-form vr-rem'); f.noValidate = true;
      const volver = el('button', 'pp-volver', '‹ Volver'); volver.type = 'button'; volver.addEventListener('click', () => lista()); f.append(volver);
      const cab = el('div', 'vr-remcab'); cab.append(el('b', null, 'NOTA DE REMISIÓN'), el('small', null, 'Copia lo que viene marcado en rosa')); f.append(cab);
      const campo = (lbl, inp, rosa) => { const l = el('label', 'vr-campo' + (rosa ? ' rosa' : '')); l.append(el('span', null, lbl), inp); return l; };
      const inPed = el('input'); inPed.type = 'text'; inPed.inputMode = 'numeric'; inPed.placeholder = '9504…'; inPed.value = (previo && previo.pedido) || (v && v.pedido) || '';
      const dl = el('datalist'); dl.id = 'vr-peds'; (VR.viajes || []).forEach((q) => { const o = el('option'); o.value = q.pedido; o.label = (q.fechaReal ? 'salió ' : 'plan ') + (q.fechaReal || q.fechaPlan); dl.append(o); }); inPed.setAttribute('list', 'vr-peds');
      const fe = el('input'); fe.type = 'date'; fe.value = (previo && (previo.fechaEmbarque || previo.fecha)) || (v && v.fechaReal) || new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
      const inEnt = el('input'); inEnt.type = 'text'; inEnt.inputMode = 'numeric'; inEnt.placeholder = '74…'; inEnt.value = (previo && previo.entrega) || (v && v.entrega) || '';
      const inPP = el('input'); inPP.type = 'text'; inPP.inputMode = 'numeric'; inPP.placeholder = '42… (opcional)'; inPP.value = (previo && previo.pedidoPago) || '';
      const g1 = el('div', 'vr-grid2'); g1.append(campo('Pedido del cliente', inPed, true), campo('Fecha de embarque', fe, true), campo('Número de entrega', inEnt), campo('Pedido p/pago', inPP)); f.append(g1, dl);
      const pista = el('p', 'pp-mia'); f.append(pista);
      let selA = null;
      if ((st.yo || {}).rol === 'almacen_pn') { selA = el('select'); ['Piedras Negras', 'Mixtequilla'].forEach((x) => { const o = el('option', null, x); o.value = x; selA.append(o); }); if (previo && previo.almacen) selA.value = previo.almacen; f.append(campo('Almacén donde llegó', selA)); }
      const pon = () => { const q = PROG[inPed.value.trim()]; pista.textContent = q ? 'Está en el Programa: ' + (q.fechaReal ? 'salió ' + dia(q.fechaReal) : 'programado ' + dia(q.fechaPlan)) + ' · ' + q.productos.length + ' producto' + (q.productos.length > 1 ? 's' : '') + '.' : inPed.value.trim() ? 'Ese pedido no viene en el Programa de este mes; captúralo igual y sube la foto de la remisión.' : '';
        if (q) { if (!inEnt.value) inEnt.value = q.entrega || ''; if (q.fechaReal && !previo) fe.value = q.fechaReal; } };
      inPed.addEventListener('change', pon); inPed.addEventListener('input', pon); pon();
      // detalle de envío: código → descripción automática, tarimas → cajas
      const det = el('div', 'vr-det'); const hd = el('div', 'vr-row vr-hd'); hd.append(el('span', 'rosa', 'Código'), el('span', 'rosa', 'Descripción del material'), el('span', 'rosa num', 'Tarimas'), el('span', 'num', 'Cajas')); det.append(hd);
      const filas = [];
      const total = el('div', 'vr-row vr-tot');
      const sumar = () => { let t = 0, c = 0; filas.forEach((r) => { if (!r.esT()) t += Number(r.tar.value || 0); c += r.cajas(); }); total.replaceChildren(el('span'), el('b', null, 'Total'), el('b', 'num', t.toLocaleString('es-MX', { maximumFractionDigits: 3 })), el('b', 'num', c.toLocaleString('es-MX'))); };
      const renglon = (cod, tar) => {
        const r = el('div', 'vr-row'); const ic = el('input'); ic.type = 'text'; ic.inputMode = 'numeric'; ic.placeholder = '139297'; ic.value = cod || '';
        const ds = el('span', 'vr-desc', ''); const it = el('input'); it.type = 'number'; it.inputMode = 'decimal'; it.step = 'any'; it.min = '0'; it.placeholder = '0'; it.value = tar != null ? tar : '';
        const cj = el('span', 'num vr-cj', '—'); const x = el('button', 'vr-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Quitar renglón');
        const o = { r, ic, tar: it, esT: () => ic.value.trim() === '171015', cajas: () => { const k = CAT[ic.value.trim()]; const t = Number(it.value || 0); return o.esT() ? t : Math.round(t * ((k && k.cxp) || 0)); } };
        const act = () => { const k = CAT[ic.value.trim()]; ds.textContent = ic.value.trim() ? (k ? k.desc : 'Código no encontrado: revísalo') : ''; ds.classList.toggle('mal', !!ic.value.trim() && !k); it.placeholder = o.esT() ? 'piezas' : '0'; const c = o.cajas(); cj.textContent = ic.value.trim() && it.value !== '' ? (k && (k.cxp || o.esT()) ? c.toLocaleString('es-MX') : '—') : '—'; sumar(); };
        ic.addEventListener('input', act); it.addEventListener('input', act);
        x.addEventListener('click', () => { r.remove(); filas.splice(filas.indexOf(o), 1); sumar(); });
        r.append(ic, ds, it, cj, x); det.append(r); filas.push(o); act(); return o;
      };
      const ini = previo ? (previo.productos || []).map((q) => [q.material, q.tarimas]) : [[], [], []];
      ini.forEach((q) => renglon(q[0], q[1]));
      f.append(det, total);
      const mas = el('button', 'pp-btn sec', '＋ Otro producto'); mas.type = 'button'; mas.addEventListener('click', () => { const o = renglon(); total.before(o.r); o.ic.focus(); }); f.append(mas);
      sumar();
      const lab = el('label', 'pp-file'); const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*,.pdf'; const nomb = el('span', null, 'Foto de la remisión (opcional)');
      lab.append(inp, el('b', null, 'Tomar foto o elegir archivo'), nomb); inp.addEventListener('change', () => { nomb.textContent = (inp.files && inp.files[0]) ? inp.files[0].name : 'Foto de la remisión (opcional)'; }); f.append(lab);
      const nota = el('textarea'); nota.rows = 2; nota.placeholder = 'Nota (producto dañado, faltante, sobrante…)'; nota.value = (previo && previo.nota) || ''; f.append(nota);
      const rs = el('select'); [['cierra', 'Eso fue todo el viaje'], ['sigue', 'El resto se baja en el otro almacén']].forEach(([a, t]) => { const o = el('option', null, t); o.value = a; rs.append(o); }); if (previo && previo.resto) rs.value = previo.resto; f.append(campo('¿Bajó todo aquí?', rs));
      const msg = el('p', 'pp-err'); const b = el('button', 'pp-btn', 'Guardar remisión'); b.type = 'submit'; f.append(b, msg);
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); msg.textContent = '';
        const pedido = inPed.value.trim();
        if (!/^\d{6,12}$/.test(pedido)) { msg.textContent = 'Escribe el pedido del cliente (solo números).'; inPed.focus(); return; }
        if (!fe.value) { msg.textContent = 'Pon la fecha de embarque.'; return; }
        const R = filas.filter((o) => o.ic.value.trim() || o.tar.value !== '');
        if (!R.length) { msg.textContent = 'Captura al menos un producto.'; return; }
        const malo = R.find((o) => !CAT[o.ic.value.trim()] || o.tar.value === '' || Number(o.tar.value) < 0);
        if (malo) { msg.textContent = !CAT[malo.ic.value.trim()] ? 'El código ' + (malo.ic.value || '(vacío)') + ' no existe: revísalo.' : 'Pon las tarimas de ' + CAT[malo.ic.value.trim()].desc + '.'; malo.ic.focus(); return; }
        const file = inp.files && inp.files[0];
        if (file && file.size > 10 * 1024 * 1024) { msg.textContent = 'La foto es muy grande (máximo 10 MB).'; return; }
        b.disabled = true; b.textContent = 'Guardando…';
        try {
          const datos = { pedido, entrega: inEnt.value.trim(), pedidoPago: inPP.value.trim(), fechaEmbarque: fe.value, fecha: fe.value, almacen: selA ? selA.value : almacenDe(), resto: rs.value, nota: nota.value.trim(),
            productos: R.map((o) => { const k = o.ic.value.trim(); const t = Number(o.tar.value); return o.esT() ? { material: k, producto: CAT[k].desc, tarimas: 0, cajas: t } : { material: k, producto: CAT[k].desc, tarimas: t, cajas: o.cajas() }; }) };
          await rpc('subir_archivo', { p_clave: clave(), p_tipo: 'viaje_recibido', p_nombre: file ? file.name : 'remision ' + pedido, p_mime: file ? (file.type || '') : '', p_contenido: file ? await leerB64(file) : '', p_datos: datos });
          const cuando = anota(datos);
          const q = PROG[pedido]; let txt = 'Se guardó la remisión del pedido ' + pedido + '.';
          if (q) { const E = VC.estado(q, VC.registros(subidos, VR.viajes)[pedido]); txt += E.cuadra ? ' Cuadra con el Programa de Franquicias.' : E.cerrado ? ' Ojo: no cuadra con el Programa de Franquicias.' : ' Faltan ' + E.faltan.toLocaleString('es-MX') + ' cajas por bajar en el otro almacén.'; }
          const av = el('div', 'vr-ok'); av.append(el('p', 'pp-ok', txt));
          const bp = el('button', 'pp-btn', 'Descargar PDF'); bp.type = 'button'; bp.addEventListener('click', async () => { bp.disabled = true; try { await pdfRemision(remDe(datos, cuando)); } catch (e) { alert(e.message); } bp.disabled = false; }); av.append(bp);
          lista(av);
        } catch (e) { msg.textContent = e.message; b.disabled = false; b.textContent = 'Guardar remisión'; }
      });
      cuerpo.append(f); if (!inPed.value) inPed.focus();
    };
    lista(); w.append(cuerpo);
    return w;
  }

  /* ---------- Página de la contadora (Willy, 17-dic-2026): sube los archivos del banco y de Heineken ----------
     Movimientos del banco: lunes y jueves. Estados de cuenta: el día 7 de cada mes. */
  const TIPOS_CONT = [
    ['movimientos', 'Movimientos del banco', 'Lunes y jueves. Elige el banco y sube los movimientos de esa cuenta. Santander: CSV o el PDF de Consulta de movimientos. Azteca: Excel o PDF.'],
    ['edo_banco', 'Estado de cuenta del banco', 'El día 7 de cada mes, el PDF del mes anterior de Santander y de Azteca.'],
    ['edo_heineken', 'Estado de cuenta de Heineken', 'Cuando llegue: el PDF o Excel con los documentos pendientes.'],
    ['proveedores', 'Relación de proveedores', 'El Excel de la relación de proveedores completo (cuenta la hoja más reciente).'],
    ['facturas', 'Saldos de cadenas', 'SALDO ADEUDO OXXO, SALDO ADEUDO 3B y SALDO BODEGA AURRERA, tal cual.'],
    ['pagos', 'Comprobantes de pago', 'Pagos a Heineken y a proveedores.']];
  async function pintarContadora(v) {
    v.replaceChildren();
    const w = el('div', 'vr');
    const hoyD = new Date(Date.now() - 6 * 3600e3); const ds = hoyD.getUTCDay(); const dm = hoyD.getUTCDate();
    const toca = [ds === 1 || ds === 4 ? 'los movimientos del banco' : null, dm === 7 ? 'los estados de cuenta del mes' : null].filter(Boolean);
    // (Willy, 30-dic-2026) Yadhel: dos tarjetas grandes, cuentas por pagar y por cobrar; lo demás va en "Otro archivo"
    const top = el('section', 'card yd-top');
    top.append(el('h3', null, 'Tus archivos de la semana'), el('p', 'pp-mia', 'Sube tus Excel tal cual los llevas. En la noche cruzo cada factura con los movimientos del banco y en la conciliación sale en verde la que ya se pagó o cobró.'));
    const gT = el('div', 'yd-g'); top.append(gT); w.append(top);
    const ydMsg = el('p', 'yd-ok'); ydMsg.hidden = true; top.append(ydMsg);
    const TARJ = [
      { tipo: 'proveedores', titulo: 'Cuentas por pagar', sub: 'Relación de proveedores', ic: '📤', ayuda: 'Tu Excel de la relación de proveedores completo. La nómina no se toma.' },
      { tipo: 'facturas', titulo: 'Cuentas por cobrar', sub: 'Saldos OXXO, 3B y Bodega Aurrera', ic: '📥', ayuda: 'Tus Excel de SALDO ADEUDO OXXO, 3B y BODEGA AURRERA. Puedes subir los tres juntos.' }];
    const pintaTarj = (L) => {
      gT.replaceChildren();
      TARJ.forEach((o) => {
        const u = (L || []).find((x) => x.tipo === o.tipo); const dd = u ? Math.round((hoyD - new Date(u.subido_en)) / 864e5) : null;
        const cls = !u ? 'no' : dd <= 7 ? 'ok' : 'tarde';
        const c = el('div', 'yd-c ' + cls); const h = el('div', 'yd-h'); const tt = el('div'); tt.append(el('b', null, o.titulo), el('small', null, o.sub)); h.append(el('span', 'yd-ic', o.ic), tt); c.append(h);
        c.append(el('p', 'yd-est', !u ? '● Todavía no lo subes' : '● Subido ' + (dd <= 0 ? 'hoy' : dd === 1 ? 'ayer' : 'hace ' + dd + ' días') + ' · ' + u.nombre));
        c.append(el('p', 'pp-mia', o.ayuda));
        const inp = el('input'); inp.type = 'file'; inp.multiple = true; inp.accept = '.xlsx,.xls,.csv'; inp.hidden = true;
        const b = el('button', 'yd-b', u ? 'Subir la nueva versión' : 'Subir Excel'); b.type = 'button'; const er = el('p', 'pp-err');
        b.addEventListener('click', () => inp.click());
        inp.addEventListener('change', async () => {
          const files = [...(inp.files || [])]; if (!files.length) return; b.disabled = true; let n = 0;
          try {
            for (const file of files) { if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' es muy grande (máximo 10 MB).'); b.textContent = 'Subiendo ' + (n + 1) + ' de ' + files.length + '…'; await rpc('subir_archivo', { p_clave: clave(), p_tipo: o.tipo, p_nombre: file.name, p_mime: file.type || '', p_contenido: await leerB64(file), p_datos: {} }); n++; }
            ydMsg.hidden = false; ydMsg.textContent = '✓ ' + o.titulo + ': ' + (n > 1 ? n + ' archivos subidos' : 'archivo subido') + '. Esta noche se cruza con el banco.'; await pintaHist();
          } catch (e) { er.textContent = (n ? 'Se subieron ' + n + '. ' : '') + e.message; b.disabled = false; b.textContent = 'Subir Excel'; }
        });
        c.append(b, inp, er); gT.append(c);
      });
    };
    pintaTarj([]);
    const caja = el('details', 'card yd-det');
    caja.append(el('summary', null, 'Otro archivo (Heineken, comprobantes, banco)'), el('p', 'pp-mia', toca.length ? 'Hoy toca subir ' + toca.join(' y ') + '.' : 'Los movimientos del banco van lunes y jueves; los estados de cuenta, el día 7.'));
    const f = el('form', 'vr-form');
    const sel = el('select'); sel.setAttribute('aria-label', 'Qué archivo es'); TIPOS_CONT.forEach(([k, t]) => { const o = el('option', null, t); o.value = k; sel.append(o); });
    if (dm === 7) sel.value = 'edo_banco';
    const ayuda = el('p', 'pp-mia'); const pon = () => { ayuda.textContent = (TIPOS_CONT.find((x) => x[0] === sel.value) || [])[2] || ''; }; sel.addEventListener('change', pon); pon();
    // (Willy, 17-dic-2026) de qué banco son los movimientos
    const ban = el('select'); ban.setAttribute('aria-label', 'De qué banco es'); [['', 'Elige el banco'], ['Santander', 'Santander'], ['Azteca', 'Banco Azteca'], ['Citibanamex', 'Citibanamex']].forEach(([k, t]) => { const o = el('option', null, t); o.value = k; ban.append(o); });
    const verBan = () => { ban.hidden = sel.value !== 'movimientos'; ban.style.display = ban.hidden ? 'none' : ''; }; sel.addEventListener('change', verBan); verBan();
    const lab = el('label', 'pp-file'); const inp = el('input'); inp.type = 'file'; inp.multiple = true; inp.accept = '.csv,.xlsx,.xls,.pdf,image/*'; const nomb = el('span', null, 'Ningún archivo elegido');
    lab.append(inp, el('b', null, 'Elegir archivos'), nomb); inp.addEventListener('change', () => { const n = (inp.files || []).length; nomb.textContent = n ? (n === 1 ? inp.files[0].name : n + ' archivos') : 'Ningún archivo elegido'; });
    const msg = el('p', 'pp-mia'); const b = el('button', 'pp-btn', 'Subir'); b.type = 'submit';
    f.append(sel, ban, ayuda, lab, b, msg); caja.append(f); w.append(caja);
    // (Willy, 17-dic-2026) cuentas por pagar que captura la contadora (la nómina no va: es variable)
    const cx = el('details', 'card yd-det'); cx.append(el('summary', null, 'Capturar a mano una cuenta por pagar'), el('p', 'pp-mia', 'Captura aquí lo que hay que pagar (proveedores, servicios, impuestos, créditos). La nómina no va. La encargada de banca lo verá en su lista para marcarlo como pagado.'));
    const fx = el('form', 'vr-form'); const g = el('div', 'vr-grid2');
    const campo = (lbl, inp) => { const l = el('label', 'vr-campo'); l.append(el('span', null, lbl), inp); return l; };
    const iPr = el('input'); iPr.type = 'text'; iPr.placeholder = 'Proveedor';
    const iCo = el('input'); iCo.type = 'text'; iCo.placeholder = 'Concepto (renta, luz, IMSS…)';
    const iIm = el('input'); iIm.type = 'number'; iIm.step = '0.01'; iIm.min = '0'; iIm.inputMode = 'decimal';
    const iVe = el('input'); iVe.type = 'date';
    const iFa = el('input'); iFa.type = 'text'; iFa.placeholder = 'Folio de factura (opcional)';
    g.append(campo('Proveedor', iPr), campo('Concepto', iCo), campo('Importe', iIm), campo('Vence', iVe), campo('Factura', iFa));
    const mx = el('p', 'pp-err'); const bx = el('button', 'pp-btn', 'Agregar cuenta por pagar'); bx.type = 'submit';
    fx.append(g, bx, mx); cx.append(fx);
    const lx = el('div'); cx.append(lx);
    // (Willy, 17-dic-2026) lo que la encargada ya marcó como pagado: la contadora lo quita de su Excel; aquí se queda el historial
    const pg = el('section', 'card'); pg.append(el('h3', null, 'Ya pagadas'), el('p', 'pp-mia', 'Lo que la encargada de banca ya marcó como pagado. Puedes quitarlo de tu Excel; el historial se queda guardado en el sistema.'));
    const lp = el('div'); pg.append(lp);
    const pintaPagadas = async () => {
      lp.replaceChildren();
      let M = []; try { M = await rpc('mis_pagos', { p_clave: clave() }); } catch (e) { lp.append(el('p', 'pp-err', e.message)); return; }
      const P = M.filter((x) => /^(cxp|prov):/.test(x.pedido));
      if (!P.length) { lp.append(el('p', 'pp-mia', 'Todavía no hay pagos marcados.')); return; }
      const ul = el('ul', 'pp-ult'); P.slice(0, 40).forEach((x) => ul.append(el('li', null, '✓ ' + dia(x.fecha_pago) + ' · ' + (x.nota || x.pedido) + ' · $' + Number(x.importe || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 }) + (x.referencia ? ' · ref ' + x.referencia : '')))); lp.append(ul);
    };
    const pintaCxp = (L) => {
      lx.replaceChildren(); const C = (L || []).filter((x) => x.tipo === 'cxp');
      if (!C.length) { lx.append(el('p', 'pp-mia', 'Todavía no hay cuentas capturadas.')); return; }
      const ul = el('ul', 'pp-ult'); C.slice(0, 25).forEach((x) => { const d = x.datos || {}; ul.append(el('li', null, d.proveedor + ' · ' + (d.concepto || '') + ' · $' + Number(d.importe || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 }) + ' · vence ' + dia(d.vence))); }); lx.append(ul);
    };
    fx.addEventListener('submit', async (ev) => {
      ev.preventDefault(); mx.textContent = '';
      if (!iPr.value.trim() || !(Number(iIm.value) > 0) || !iVe.value) { mx.textContent = 'Pon proveedor, importe y fecha de vencimiento.'; return; }
      if (/n[oó]mina/i.test(iCo.value + ' ' + iPr.value)) { mx.textContent = 'La nómina no se captura aquí.'; return; }
      bx.disabled = true;
      try {
        await rpc('subir_archivo', { p_clave: clave(), p_tipo: 'cxp', p_nombre: iPr.value.trim() + ' ' + iVe.value, p_mime: '', p_contenido: '', p_datos: { proveedor: iPr.value.trim(), concepto: iCo.value.trim(), importe: Number(iIm.value), vence: iVe.value, factura: iFa.value.trim() } });
        [iPr, iCo, iIm, iVe, iFa].forEach((x) => { x.value = ''; }); await pintaHist();
      } catch (e) { mx.textContent = e.message; } finally { bx.disabled = false; }
    });
    w.append(pg, cx); pintaPagadas();
    const hist = el('section', 'card'); w.append(hist);
    const pintaHist = async () => {
      hist.replaceChildren(el('h3', null, 'Lo que ya subiste'));
      let L = [];
      try { L = await rpc('mis_archivos', { p_clave: clave() }); } catch (e) { hist.append(el('p', 'pp-err', e.message)); return; }
      pintaCxp(L); pintaTarj(L); L = L.filter((x) => x.tipo !== 'cxp');
      // calendario: lunes y jueves (movimientos) y día 7 (estados de cuenta), últimas 4 semanas
      const cal = el('div', 'vr-cal'); const hoyS = hoyD.toISOString().slice(0, 10);
      for (let i = 28; i >= 0; i--) {
        const d = new Date(hoyD.getTime() - i * 864e5); const iso = d.toISOString().slice(0, 10); const wd = d.getUTCDay(); const md = d.getUTCDate();
        if (iso < '2026-12-17') continue;   // su página empezó el 17-dic-2026
        [[wd === 1 || wd === 4, 'movimientos', 'Movimientos'], [md === 7, 'edo_banco', 'Estados de cuenta']].forEach(([si, tipo, txt]) => {
          if (!si) return;
          const sig = new Date(d.getTime() + 864e5).toISOString().slice(0, 10);
          const ok = L.some((x) => x.tipo === tipo && (x.subido_en || '').slice(0, 10) >= iso && (x.subido_en || '').slice(0, 10) <= sig);
          const c = el('div', ok ? 'ok' : iso === hoyS ? 'hoy' : 'no'); c.append(el('b', null, dia(iso)), el('br'), document.createTextNode(txt + (ok ? ' ✓' : iso === hoyS ? ' · hoy' : ' · falta'))); cal.append(c);
        });
      }
      // (Willy, 30-dic-2026) los movimientos del banco los sube la encargada de banca: ya no se le muestra a Yadhel ese calendario
      const N = Object.fromEntries(TIPOS_CONT.map((x) => [x[0], x[1]]));
      if (!L.length) { hist.append(el('p', 'pp-mia', 'Todavía no has subido ninguno.')); return; }
      const ul = el('ul', 'pp-ult'); L.slice(0, 20).forEach((x) => ul.append(el('li', null, hora(x.subido_en) + ' · ' + (N[x.tipo] || x.tipo) + ' · ' + x.nombre))); hist.append(ul);
    };
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const files = [...(inp.files || [])];
      if (!files.length) { msg.textContent = 'Elige el archivo primero.'; return; }
      if (sel.value === 'movimientos' && !ban.value) { msg.textContent = 'Elige de qué banco son los movimientos.'; return; }
      b.disabled = true; let n = 0;
      try {
        for (const file of files) {
          if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' es muy grande (máximo 10 MB).');
          b.textContent = 'Subiendo ' + (n + 1) + ' de ' + files.length + '…';
          await rpc('subir_archivo', { p_clave: clave(), p_tipo: sel.value, p_nombre: file.name, p_mime: file.type || '', p_contenido: await leerB64(file), p_datos: sel.value === 'movimientos' ? { banco: ban.value } : {} }); n++;
        }
        msg.textContent = 'Listo, se ' + (n > 1 ? 'subieron ' + n + ' archivos' : 'subió el archivo') + '. Esta noche se concilia.'; inp.value = ''; nomb.textContent = 'Ningún archivo elegido'; await pintaHist();
      } catch (e) { msg.textContent = (n ? 'Se subieron ' + n + '. ' : '') + e.message; }
      finally { b.disabled = false; b.textContent = 'Subir'; }
    });
    v.append(w); await pintaHist();
  }

  /* ---------- Rubí sube el inventario de almacén (Piedras Negras y Mixtequilla), 17-nov-2026 ---------- */
  async function cajaInventario(dentro, modo, alSubir) {
    const esPron = modo === 'pron';
    const c = el('div', 'pp-invbox'); c.id = esPron ? 'pp-s-pron' : 'pp-s-inv';
    c.append(el('p', 'pp-mia', esPron
      ? 'Sube aquí el pronóstico de la S+2 tal como lo mandas a Heineken (el Excel del martes). Esa misma noche la app lo toma para el abasto. Recuerda: la S+1 ya no se cambia, se queda con lo que se pronosticó.'
      : 'Tal como te llega: Excel, PDF o foto. Uno por almacén.'));
    const f = el('form', 'pp-inv');
    const sel = el('select'); sel.setAttribute('aria-label', esPron ? 'Semana' : 'Almacén'); (esPron ? ['Pronóstico S+2'] : st.yo.rol === 'almacen_mix' ? ['Mixtequilla'] : ['Piedras Negras', 'Mixtequilla']).forEach((x) => { const o = el('option', null, x); o.value = x; sel.append(o); });
    if (esPron || st.yo.rol === 'almacen_mix') { sel.hidden = true; f.classList.add('solo'); }
    const lab2 = el('label', 'pp-file'); const inp = el('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.xlsm,.csv,.pdf,image/*';
    const nomb = el('span', null, 'Ningún archivo elegido'); lab2.append(inp, el('b', null, 'Elegir archivo'), nomb);
    inp.addEventListener('change', () => { nomb.textContent = (inp.files && inp.files[0]) ? inp.files[0].name : 'Ningún archivo elegido'; });
    const msg = el('p', 'pp-mia'); const b = el('button', 'pp-btn', 'Subir'); b.type = 'submit';
    f.append(sel, lab2, b); c.append(f, msg);
    const lista = el('div'); c.append(lista);
    const pintaLista = async () => {
      lista.replaceChildren();
      try {
        const L = await rpc('mis_inventarios', { p_clave: clave() });
        if (!L.length) { lista.append(el('p', 'pp-mia', 'Todavía no has subido ninguno.')); return; }
        const LL = L.filter((x) => (x.almacen === 'Pronóstico S+2') === esPron);
        if (!LL.length) { lista.append(el('p', 'pp-mia', 'Todavía no has subido ninguno.')); return; }
        const ul = el('ul', 'pp-ult'); LL.slice(0, 4).forEach((x) => ul.append(el('li', null, x.almacen + ' · ' + x.nombre + ' · ' + hora(x.subido_en)))); lista.append(ul);
      } catch (e) { lista.append(el('p', 'pp-err', e.message)); }
    };
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const file = inp.files && inp.files[0];
      if (!file) { msg.textContent = 'Elige el archivo primero.'; return; }
      if (file.size > 10 * 1024 * 1024) { msg.textContent = 'El archivo es muy grande (máximo 10 MB).'; return; }
      b.disabled = true; b.textContent = 'Subiendo…'; msg.textContent = '';
      try {
        const b64 = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(new Error('No se pudo leer el archivo')); r.readAsDataURL(file); });
        await rpc('subir_inventario', { p_clave: clave(), p_almacen: sel.value, p_nombre: file.name, p_tipo: file.type || '', p_contenido: b64 });
        if (alSubir) await alSubir(file, sel.value);
        msg.textContent = esPron ? 'Listo, se subió el pronóstico S+2.' : 'Listo, se subió el inventario de ' + sel.value + '.'; inp.value = ''; nomb.textContent = 'Ningún archivo elegido'; await pintaLista();
      } catch (e) { msg.textContent = e.message; }
      finally { b.disabled = false; b.textContent = 'Subir'; }
    });
    await pintaLista();
    return c;
  }

  /* ---------- Hallazgos (solo lo que se encontró; sin recomendaciones) ---------- */
  const GRAV = { alta: ['Importante', 'bad'], media: ['Revisar', 'warn'], baja: ['Para saber', 'ok'] };
  async function pintarHallazgos(v) {
    // (Willy, 29-nov-2026) el aviso de Abasto (programado y pronosticado vs. venta) ya no le sale a nadie del equipo; el pronóstico lo hace Willy
    const H0 = ((await rpc('mis_hallazgos', { p_clave: clave() })) || []).filter((h) => !/^abasto$/i.test(h.tipo || h.tipo_hallazgo || '') && !/programado y pronosticado/i.test(h.titulo || ''));
    v.replaceChildren();
    // (Willy, 24-nov-2026) el mismo centro de hallazgos del admin: periodo, ruta, categoría, tipo, gravedad, búsqueda y orden
    if (window.CPN_HAL) {
      v.append(el('p', 'pp-mia', 'Lo que encontró el análisis de la noche en tu área. Rojo: atender hoy · Amarillo: revisar · Verde: para saber. Usa las flechas para cambiar de día.'));
      const box = st.halBox || (st.halBox = el('div')); v.append(box);
      window.CPN_HAL.centro(box, window.CPN_HAL.dePersona(H0), {});
      return;
    }
    v.append(el('p', 'pp-res', H0.length + ' hallazgos.'));
  }

  /* ---------- Tareas ---------- */
  const EST = { abierta: ['Pendiente', 'warn'], devuelta: ['Te la regresaron', 'bad'], respondida: ['Enviada · Willy la revisa', 'ok'], aprobada: ['Cerrada', 'ok'] };
  const DATO = { ruta: 'Ruta', fecha: 'Fecha', cliente: 'Cliente', hora: 'Hora', venta_fecha: 'Venta del', monto: 'Monto', cajas: 'Cajas', producto: 'Producto' };
  async function pintarTareas(v) {
    // (Willy, 29-nov-2026) las tareas fijas de días que todavía no llegan no se muestran
    const T = (await rpc('mis_tareas', { p_clave: clave() })).filter((t) => !(t.tipo === 'fija' && t.datos && t.datos.fecha > hoy()));
    v.replaceChildren();
    const abiertas = T.filter((t) => t.estado === 'abierta' || t.estado === 'devuelta');
    const res = el('p', 'pp-res'); res.textContent = abiertas.length ? (abiertas.length === 1 ? 'Tienes 1 tarea pendiente.' : 'Tienes ' + abiertas.length + ' tareas pendientes.') : 'No tienes tareas pendientes. Buen trabajo.';
    v.append(res);
    T.forEach((t) => {
      const c = el('article', 'card pp-t'); const cab = el('div', 'pp-cab');
      const [et, cls] = t.tipo === 'fija' && t.estado === 'respondida' ? ['Hecha ✓', 'ok'] : (EST[t.estado] || [t.estado, '']); cab.append(el('span', 'pill ' + cls, et)); if (t.tipo === 'fija') cab.append(el('span', 'pill', 'Fija'));
      if (t.fecha_limite && (t.estado === 'abierta' || t.estado === 'devuelta')) { const venc = t.fecha_limite < hoy(); cab.append(el('span', 'pp-lim' + (venc ? ' bad' : ''), (venc ? 'Venció ' : 'Para el ') + dia(t.fecha_limite))); }
      c.append(cab, el('h3', null, t.titulo));
      if (t.detalle) c.append(el('p', 'pp-det', t.detalle));
      const d = t.datos || {}; const ks = Object.keys(DATO).filter((k) => d[k] != null && d[k] !== '' && (k !== 'monto' || st.yo.rol === 'sistemas'));
      if (ks.length) { const dl = el('dl', 'pp-datos'); ks.forEach((k) => { dl.append(el('dt', null, DATO[k]), el('dd', null, /fecha/.test(k) ? dia(d[k]) : k === 'monto' ? '$' + Number(d[k]).toLocaleString('es-MX', { maximumFractionDigits: 0 }) : String(d[k]))); }); c.append(dl); }
      if (t.estado === 'devuelta' && t.comentario_admin) c.append(el('p', 'pp-coment', 'Willy: ' + t.comentario_admin));
      if (t.tipo === 'fija' && (t.estado === 'abierta' || t.estado === 'devuelta')) {
        // Tarea fija: solo palomita y, si quiere, una anotación
        const f = el('form', 'pp-resp'); const chk = el('label', 'pp-chk'); const cb = el('input'); cb.type = 'checkbox'; chk.append(cb, document.createTextNode(' Ya la hice'));
        const lab = el('label', null, 'Anotaciones (opcional)'); const ta = el('textarea'); ta.rows = 2; ta.placeholder = 'Algo que Willy deba saber'; lab.append(ta);
        const btn = el('button', 'pp-btn', 'Guardar'); btn.type = 'submit'; const err = el('p', 'pp-err'); err.hidden = true;
        f.append(chk, lab, btn, err);
        f.addEventListener('submit', async (ev) => { ev.preventDefault(); if (!cb.checked) { err.textContent = 'Marca la palomita cuando ya la hayas hecho.'; err.hidden = false; return; }
          btn.disabled = true; btn.textContent = 'Guardando…'; err.hidden = true;
          try { await rpc('responder_tarea', { p_clave: clave(), p_id: t.id, p_respuesta: '✔ Hecha' + (ta.value.trim() ? ' · ' + ta.value.trim() : '') }); await pintar(); }
          catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Guardar'; } });
        c.append(f);
      } else if (t.estado === 'abierta' || t.estado === 'devuelta') {
        const f = el('form', 'pp-resp'); const lab = el('label', null, '¿Qué hiciste?'); const ta = el('textarea'); ta.rows = 3; ta.required = true; ta.placeholder = 'Escribe qué hiciste o qué encontraste'; if (t.respuesta) ta.value = t.respuesta; lab.append(ta);
        const btn = el('button', 'pp-btn', 'Enviar respuesta'); btn.type = 'submit'; const err = el('p', 'pp-err'); err.hidden = true;
        f.append(lab, btn, err);
        f.addEventListener('submit', async (ev) => { ev.preventDefault(); btn.disabled = true; btn.textContent = 'Enviando…'; err.hidden = true;
          try { await rpc('responder_tarea', { p_clave: clave(), p_id: t.id, p_respuesta: ta.value }); await pintar(); }
          catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Enviar respuesta'; } });
        c.append(f);
      } else if (t.respuesta) { c.append(el('p', 'pp-mia', 'Tu respuesta: ' + t.respuesta)); if (t.comentario_admin && t.estado === 'aprobada') c.append(el('p', 'pp-coment', 'Willy: ' + t.comentario_admin)); }
      v.append(c);
    });
  }

  /* ---------- Llamadas (recepción) ---------- */
  const RES = { recibio: 'Sí recibió', no_recibio: 'No recibió', no_contesto: 'No contestó', numero_equivocado: 'Número equivocado' };
  async function pintarLlamadas(v) {
    const L = await rpc('mis_llamadas', { p_clave: clave() });
    v.replaceChildren();
    const pend = L.filter((l) => !l.resultado), hechas = L.filter((l) => l.resultado);
    v.append(el('p', 'pp-res', pend.length ? (pend.length === 1 ? 'Te falta 1 llamada.' : 'Te faltan ' + pend.length + ' llamadas.') + ' Llevas ' + hechas.length + ' hoy.' : (hechas.length ? 'Terminaste las llamadas de hoy (' + hechas.length + '). Gracias.' : 'Hoy no hay llamadas en tu lista.')));
    const g = el('details', 'card pp-guion'); g.append(el('summary', null, 'Qué decir en la llamada'));
    [['Saludo', '"Buenos días, le hablamos de la Comercializadora de Piedras Negras, la distribuidora de cerveza. Estamos confirmando los pedidos de la semana."'],
     ['Pregunta', '"¿Le surtieron cerveza el [día de la venta]? ¿Cuántas cajas recibió más o menos? ¿Recuerda a qué precio se las dejaron?"'],
     ['Cierre', '"Muchas gracias, es para darle mejor servicio."'],
     ['Importante', 'No menciones al vendedor ni digas que hay un problema. Solo pregunta y anota lo que te diga el cliente.']].forEach(([a, b]) => { const p = el('p'); p.append(el('b', null, a + ': '), document.createTextNode(b)); g.append(p); });
    v.append(g);
    pend.forEach((l) => v.append(tarjetaLlamada(l)));
    if (hechas.length) { v.append(el('h3', 'pp-sub', 'Hechas hoy')); hechas.forEach((l) => v.append(tarjetaLlamada(l))); }
  }

  function tarjetaLlamada(l) {
    const c = el('article', 'card pp-l' + (l.resultado ? ' hecha' : ''));
    const cab = el('div', 'pp-cab'); cab.append(el('span', 'pill', l.ruta || 'Sin ruta'));
    if (l.fecha && l.fecha < hoy() && !l.resultado) cab.append(el('span', 'pp-lim bad', 'De ' + dia(l.fecha)));
    c.append(cab, el('h3', null, cpnCli(l, 'cliente_id')));
    const venta = 'Venta a confirmar: ' + (l.venta_fecha ? dia(l.venta_fecha) : 'fecha sin dato') + (l.venta_cajas != null ? ' · ' + Number(l.venta_cajas).toLocaleString('es-MX') + ' cajas' : '');
    c.append(el('p', 'pp-det', venta));
    if (l.pista) c.append(el('p', 'pp-det', 'Ese día hay dos entregas registradas (' + l.pista.replace(/^Dos ventas el mismo día en lugares distintos: /, '').replace(/, a [\d,]+ m una de otra.*$/, '') + '). Pregunta si recibió las dos y cuántas cajas en cada una.'));
    if (l.telefono) { const a = el('a', 'pp-tel', 'Llamar ' + l.telefono); a.href = 'tel:' + String(l.telefono).replace(/[^0-9+]/g, ''); c.append(a); }
    else c.append(el('p', 'pp-sintel', 'Sin teléfono registrado. Pídelo a la ruta o búscalo en el directorio, y anótalo en la nota.'));
    if (l.resultado) {
      c.append(el('p', 'pp-mia', RES[l.resultado] + (l.cajas_dichas != null ? ' · ' + l.cajas_dichas + ' cajas' : '') + (l.precio_dicho != null ? ' · $' + l.precio_dicho + ' por caja' : '') + (l.contesto ? ' · contestó ' + l.contesto : '') + (l.nota ? ' · ' + l.nota : '') + ' · ' + hora(l.hecha_en)));
      return c;
    }
    const f = el('form', 'pp-resp'); const opc = el('div', 'seg seg-sm pp-opc'); let sel = null;
    const extra = el('div', 'pp-extra'); extra.hidden = true;
    const campo = (t, tipo, ph) => { const lab = el('label', null, t); const i = el('input'); i.type = tipo; if (tipo === 'number') { i.inputMode = 'decimal'; i.min = '0'; i.step = 'any'; } if (ph) i.placeholder = ph; lab.append(i); return [lab, i]; };
    const [lc, ic] = campo('¿Cuántas cajas dice que recibió?', 'number', 'Ej. 10');
    const [lp, ip] = campo('¿A qué precio por caja?', 'number', 'Ej. 150');
    const [lq, iq] = campo('¿Quién contestó?', 'text', 'Nombre o "la dueña", "el encargado"');
    const [ln, inn] = campo('Nota', 'text', 'Algo más que dijo el cliente, o el teléfono correcto');
    extra.append(lc, lp, lq);
    Object.entries(RES).forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { sel = k; [...opc.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); extra.hidden = k !== 'recibio' && k !== 'no_recibio'; lc.hidden = lp.hidden = k !== 'recibio'; btn.disabled = false; }); opc.append(b); });
    const btn = el('button', 'pp-btn', 'Guardar'); btn.type = 'submit'; btn.disabled = true; const err = el('p', 'pp-err'); err.hidden = true;
    f.append(el('p', 'pp-q', '¿Qué dijo el cliente?'), opc, extra, ln, btn, err);
    const num = (i) => (i.value === '' ? null : Number(i.value));
    f.addEventListener('submit', async (ev) => { ev.preventDefault(); if (!sel) return; btn.disabled = true; btn.textContent = 'Guardando…'; err.hidden = true;
      try { await rpc('capturar_llamada', { p_clave: clave(), p_id: l.id, p_resultado: sel, p_cajas: sel === 'recibio' ? num(ic) : null, p_precio: sel === 'recibio' ? num(ip) : null, p_contesto: iq.value, p_nota: inn.value }); await pintar(); }
      catch (e) { err.textContent = e.message; err.hidden = false; btn.disabled = false; btn.textContent = 'Guardar'; } });
    c.append(f);
    return c;
  }

  /* ---------- Arranque ---------- */
  function iniciar() {
    $('#login').hidden = true; $('#app').hidden = true; $('#persona').hidden = false;
    document.title = 'Rutas CPN';
    $('#pp-form').addEventListener('submit', async (ev) => {
      ev.preventDefault(); const b = $('#pp-entrar'); b.disabled = true; b.textContent = 'Entrando…';
      try { await entrar($('#pp-codigo').value.trim(), $('#pp-recordar').checked); $('#pp-codigo').value = ''; }
      catch (e) { mostrarForm(e.message); }
      finally { b.disabled = false; b.textContent = 'Entrar'; }
    });
    $('#pp-salir').addEventListener('click', () => { ls.del(LT); ls.del(LP); location.href = location.pathname; });
    $('#pp-actualizar').addEventListener('click', () => pintar());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.yo) pintar(); });
    const guardado = ls.get(LP);
    if (guardado) entrar(guardado, true).catch((e) => mostrarForm(e.message)); else mostrarForm('');
  }

  window.CPN_PERSONA = { activo: !!tok, deUrl: !!deUrl, iniciar };
})();
