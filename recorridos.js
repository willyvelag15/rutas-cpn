/* Recorridos de los camiones (Willy, 29-nov-2026): Operación › Recorridos.
   Filtro por ruta y día; avanzar visita por visita (1 → 2 → 3…). En cada visita: si el camión de verdad paró en el negocio.
   Punto ROJO: clientes que le tocaban ese día y no tienen visita. Datos: recorridos_dia.json (analizar_recorridos.py). */
(function () {
  if (!window.L) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
  const fd = (s) => new Date(s + 'T12:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const tit = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
  // (29-nov) estados revisados con Willy: ver analizar_recorridos.py
  const EST = { ok: ['#3fb950', 'Paró en el negocio', '✓'], cerca: ['#9be3a9', 'Se estacionó cerca (fue a pie)', '✓'],
    otra: ['#E9B949', 'Fue a una hora y capturó a otra', '⏱'], 'pasó': ['#F28C38', 'Solo pasó, sin detenerse', '⚠'],
    ubic: ['#B678F0', 'Revisar ubicación del cliente', '?'], lote: ['#e5484d', 'Tickets capturados en bola', '✕'],
    no: ['#e5484d', 'El camión no fue', '✕'], sd: ['#8b949e', 'Sin GPS para confirmar', ''],
    // (29-nov) rutas sin GPS en el camión: GPS del teléfono contra la ubicación del cliente
    tok: ['#3fb950', 'Ticket hecho en el negocio (teléfono)', '✓'], tcerca: ['#9be3a9', 'Ticket a la vuelta (teléfono)', '✓'],
    tlejos: ['#e5484d', 'Ticket hecho lejos del negocio', '✕'] };
  const VENDS = { 1: 'Alejandro Martínez', 2: 'Ismael Duarte', 3: 'Gregorio Virgen', 4: 'Itzel Sánchez', 5: 'Vicente Elías', 6: 'Miguel Ángel Fernández', 7: 'Félix Panamá', 13: 'Manuel Yépez' };
  const vendDe = (r) => (VENDS[r] ? 'Ruta ' + r + ' · ' + VENDS[r] : '');
  const ORDEN = ['ok', 'tok', 'cerca', 'tcerca', 'otra', 'pasó', 'ubic', 'lote', 'no', 'tlejos', 'sd'];
  // (Willy, 29-nov) clientes que tocaban sin visita: amarillo si el camión sí paró ahí; rojo si pasó sin bajarse o ni pasó
  const FAL = { paro: ['#E9B949', 'el camión paró pero no hay pedido'], nopar: ['#ff2d2d', 'pasó y no se bajaron'], nopaso: ['#ff2d2d', 'el camión ni pasó'], sd: ['#8b949e', 'sin GPS para confirmar'] };
  const fcol = (f) => (FAL[f.est] || FAL.sd)[0];
  const rows = () => { const d = window.dash && dash.data('recorridos_dia'); return d && d.status === 'ok' ? d.data : []; };
  // (29-nov) también para la página de Berenice: CPN_REC.render(host, filas, { dinero, estado })
  function render(host, R, o) {
    o = o || {}; const st = o.estado || (host._st || (host._st = { ruta: null, fecha: null, i: 0 })); const dinero = o.dinero !== false;
    host.replaceChildren();
    if (!R.length) { host.append(el('p', 'note', 'Todavía no hay recorridos. Se arman cada noche con Power Sales y Motum.')); return; }
    const rutas = [...new Set(R.map((x) => x.ruta))].sort((a, b) => a - b);
    if (st.ruta == null || !rutas.includes(st.ruta)) st.ruta = (R.filter((x) => x.gps).slice(-1)[0] || R.slice(-1)[0]).ruta;
    const deRuta = R.filter((x) => x.ruta === st.ruta).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!st.fecha || !deRuta.some((x) => x.fecha === st.fecha)) { st.fecha = deRuta[deRuta.length - 1].fecha; st.i = 0; }
    const D = deRuta.find((x) => x.fecha === st.fecha); const V = D.v || [];
    const redraw = () => render(host, R, o);

    // --- barra: ruta, día con flechas
    const bar = el('div', 'rc-bar');
    const sr = el('select', 'vc-sel'); sr.setAttribute('aria-label', 'Ruta');
    rutas.forEach((r) => { const o = el('option', null, 'Ruta ' + r + (R.some((x) => x.ruta === r && x.gps) ? '' : ' (sin GPS)')); o.value = r; o.selected = r === st.ruta; sr.append(o); });
    // (1-dic-2026, Willy) al cambiar de ruta se queda en el mismo día si esa ruta lo tiene
    sr.addEventListener('change', () => { st.ruta = Number(sr.value); st.i = 0; redraw(); });
    const k = deRuta.indexOf(D); const nav = el('div', 'hc-nav');
    const fl = (t, lab, to) => { const b = el('button', 'hc-fl', t); b.type = 'button'; b.setAttribute('aria-label', lab); b.disabled = to < 0 || to >= deRuta.length; b.addEventListener('click', () => { st.fecha = deRuta[to].fecha; st.i = 0; redraw(); }); return b; };
    // (1-dic-2026, Willy) filtrar por día: lista con todos los días de la ruta (además de las flechas)
    const DSEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const sd = el('select', 'vc-sel rc-dia'); sd.setAttribute('aria-label', 'Día');
    deRuta.slice().reverse().forEach((x) => { const dw = DSEM[new Date(x.fecha + 'T12:00:00').getDay()];
      const op = el('option', null, dw + ' ' + fd(x.fecha) + ' · ' + ((x.v || []).length) + ' visitas' + (x.gps ? '' : ' (sin GPS)')); op.value = x.fecha; op.selected = x.fecha === st.fecha; sd.append(op); });
    sd.addEventListener('change', () => { st.fecha = sd.value; st.i = 0; redraw(); });
    nav.append(fl('‹', 'Día anterior', k - 1), sd, fl('›', 'Día siguiente', k + 1));
    bar.append(sr, nav); host.append(bar);

    // --- resumen del día
    const cnt = (e) => V.filter((x) => x.est === e).length;
    const res = el('div', 'rc-res');
    const chip = (c, t, n) => { const s = el('span', 'rc-chip'); const i = el('i'); i.style.background = c; s.append(i, el('b', null, n0(n)), document.createTextNode(' ' + t)); res.append(s); };
    chip('#ddd', 'visitas', V.length); ORDEN.forEach((e) => { if (cnt(e)) chip(EST[e][0], EST[e][1].toLowerCase(), cnt(e)); });
    ['paro', 'nopar', 'nopaso', 'sd'].forEach((e) => { const n = (D.faltan || []).filter((f) => (f.est || 'sd') === e).length; if (n) chip(FAL[e][0], 'le tocaban · ' + FAL[e][1], n); });
    host.append(res);
    // (Willy, 29-nov-2026) interpretación del recorrido en texto: qué hizo bien, qué hizo mal, distancias y conclusión
    if (D.res && (D.res.datos || []).length) {
      const box = el('div', 'rc-int'); box.append(el('h4', null, 'Interpretación del día · ' + (vendDe(D.ruta) || 'Ruta ' + D.ruta)));
      const ul = el('ul', 'rc-int-d'); D.res.datos.forEach((t) => ul.append(el('li', null, t))); box.append(ul);
      const col = (cls, tit, L) => { if (!L || !L.length) return; const d = el('div', 'rc-int-c ' + cls); d.append(el('b', null, tit)); const u = el('ul'); L.forEach((t) => u.append(el('li', null, t))); d.append(u); box.append(d); };
      col('bien', '✓ Lo que hizo bien', D.res.bien); col('mal', '✕ Lo que hizo mal', D.res.mal);
      if (D.res.conclusion) box.append(el('p', 'rc-int-con ' + ((D.res.mal || []).length ? 'mal' : 'bien'), D.res.conclusion));
      host.append(box);
    }
    if (!D.gps) host.append(el('p', 'note', 'Esta ruta no manda GPS del camión: cada visita se revisa con el GPS del teléfono del vendedor al hacer el ticket (punto morado) contra la ubicación del cliente.'));

    // --- mapa + lista
    const cuerpo = el('div', 'rc-body'); const izq = el('div', 'rc-izq'); const der = el('div', 'rc-der');
    const mapa = el('div', 'rc-map'); izq.append(mapa); cuerpo.append(izq, der); host.append(cuerpo);
    const m = L.map(mapa, { zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: '&copy; OpenStreetMap' }).addTo(m);
    const pts = [];
    const tr = D.tr || [];
    const lineaHecha = L.polyline([], { color: '#4C8DF6', weight: 4, opacity: 0.9 }).addTo(m);
    if (tr.length > 1) L.polyline(tr.map((p) => [p[0], p[1]]), { color: '#4C8DF6', weight: 3, opacity: 0.18 }).addTo(m);
    (D.faltan || []).forEach((f) => { if (!f.ll) return; pts.push(f.ll);
      L.circleMarker(f.ll, { radius: 8, color: '#fff', weight: 2, fillColor: fcol(f), fillOpacity: 1 }).addTo(m)
        .bindTooltip('<b>' + (f.est === 'paro' ? 'El camión paró, sin pedido' : 'No se visitó') + '</b><br>#' + f.id + ' · ' + tit(f.cli) + '<br>Le toca este día (visitado ' + f.veces + ' semanas)' + (f.txt ? '<br>' + f.txt : ''), { direction: 'top' }); });
    const marks = V.map((x, j) => { if (!x.ll) return null; pts.push(x.ll);
      const ic = L.divIcon({ className: 'rc-pin', html: '<span style="background:' + EST[x.est][0] + '">' + x.n + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] });
      const mk = L.marker(x.ll, { icon: ic }).addTo(m); mk.on('click', () => { st.i = j; pinta(); }); return mk; });
    let capMk = null, capLn = null;
    if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.15)); else if (tr.length) m.fitBounds(L.latLngBounds(tr.map((p) => [p[0], p[1]]))); else m.setView([18.77, -96.17], 12);
    setTimeout(() => m.invalidateSize(), 80);

    // controles de avance
    const ctl = el('div', 'rc-ctl');
    const b = (t, lab, fn) => { const x = el('button', 'rc-btn', t); x.type = 'button'; x.setAttribute('aria-label', lab); x.addEventListener('click', fn); ctl.append(x); return x; };
    const bIni = b('⏮', 'Primera visita', () => { st.i = 0; pinta(); });
    const bAnt = b('‹ Anterior', 'Visita anterior', () => { if (st.i > 0) { st.i--; pinta(); } });
    const lab = el('b', 'rc-lab'); ctl.append(lab);
    const bSig = b('Siguiente ›', 'Visita siguiente', () => { if (st.i < V.length - 1) { st.i++; pinta(); } });
    const bFin = b('⏭', 'Última visita', () => { st.i = V.length - 1; pinta(); });
    const ficha = el('div', 'rc-ficha'); const lista = el('ol', 'rc-lista');
    der.append(ctl, ficha, lista);
    V.forEach((x, j) => { const li = el('li'); li.dataset.i = j; const i = el('i'); i.style.background = EST[x.est][0]; i.textContent = x.n;
      li.append(i, el('span', null, x.h + ' · ' + tit(x.cli)), el('small', null, x.venta ? (dinero ? '$' + n0(x.venta) : n0(x.cajas) + ' cajas') : 'sin venta'));
      li.addEventListener('click', () => { st.i = j; pinta(); }); lista.append(li); });
    if ((D.faltan || []).length) { const h = el('h4', 'rc-falt-h', 'Le tocaban y no se visitaron (' + D.faltan.length + ')'); const ul = el('ul', 'rc-falt');
      D.faltan.forEach((f) => { const li = el('li'); const ic = el('i'); ic.style.background = fcol(f); li.append(ic, el('span', null, '#' + f.id + ' · ' + tit(f.cli)), el('small', null, f.txt || (f.ll ? '' : 'sin ubicación')));
        if (f.ll) li.addEventListener('click', () => m.setView(f.ll, 17)); ul.append(li); }); der.append(h, ul); }

    function pinta() {
      if (!V.length) { lab.textContent = 'Sin visitas'; return; }
      st.i = Math.max(0, Math.min(st.i, V.length - 1)); const x = V[st.i];
      lab.textContent = 'Visita ' + x.n + ' de ' + V.length;
      bIni.disabled = bAnt.disabled = st.i === 0; bSig.disabled = bFin.disabled = st.i === V.length - 1;
      lineaHecha.setLatLngs(tr.filter((p) => p[2] <= (x.hs || x.h)).map((p) => [p[0], p[1]]));
      marks.forEach((mk, j) => { if (!mk) return; const e = mk.getElement(); if (e) e.classList.toggle('rc-act', j === st.i); if (e) e.style.opacity = j <= st.i ? 1 : 0.45; });
      if (capMk) { capMk.remove(); capMk = null; } if (capLn) { capLn.remove(); capLn = null; }
      if (window._rcK) { window._rcK.remove(); window._rcK = null; }
      if (x.k) window._rcK = L.circleMarker(x.k, { radius: 7, color: '#fff', weight: 2, fillColor: '#4C8DF6', fillOpacity: 1 }).addTo(m).bindTooltip('Camión a la hora del ticket', { direction: 'top' });
      if (x.cap) { capMk = L.circleMarker(x.cap, { radius: 5, color: '#fff', weight: 1, fillColor: '#B678F0', fillOpacity: 1 }).addTo(m).bindTooltip('Aquí capturó el ticket', { direction: 'bottom' });
        if (x.ll) capLn = L.polyline([x.ll, x.cap], { color: '#B678F0', weight: 2, dashArray: '4 5' }).addTo(m); }
      if (x.ll) m.setView(x.ll, Math.max(m.getZoom(), 16), { animate: true });
      ficha.replaceChildren();
      const [col, tx] = EST[x.est];
      const top = el('div', 'rc-f-top'); const n = el('span', 'rc-f-n', String(x.n)); n.style.background = col; top.append(n, el('b', null, '#' + x.id + ' · ' + tit(x.cli)));
      const e = el('p', 'rc-f-est'); e.style.color = col; e.append(el('b', null, (EST[x.est][2] ? EST[x.est][2] + ' ' : '') + tx)); if (x.txt) e.append(el('span', 'rc-f-txt', x.txt));
      ficha.append(top, el('p', 'rc-f-m', 'Llegó ' + x.h + (x.hs ? ', salió ' + x.hs : '') + ' · ' + (x.min >= 1 ? n0(x.min) + ' min' : Math.round(x.min * 60) + ' s') + (x.prog ? ' · programada' : ' · fuera de programa')),
        el('p', 'rc-f-m', x.venta ? (dinero ? 'Vendió $' + n0(x.venta) + ' (' + n0(x.cajas) + ' cajas)' : 'Vendió ' + n0(x.cajas) + ' cajas') : 'Sin venta' + (x.motivo ? ': ' + x.motivo.toLowerCase() : '')), e);
      if (!x.ll) ficha.append(el('p', 'note', 'El cliente no tiene ubicación: no se puede ver en el mapa.'));
      [...lista.children].forEach((li) => li.classList.toggle('act', Number(li.dataset.i) === st.i));
      const act = lista.children[st.i]; if (act) act.scrollIntoView({ block: 'nearest' });
    }
    pinta();
    host.onkeydown = (ev) => { if (ev.key === 'ArrowRight') bSig.click(); if (ev.key === 'ArrowLeft') bAnt.click(); };
    host.tabIndex = 0;
  }
  window.CPN_REC = { render };
  if (window.dash && window.dash.draw) dash.draw('recorridos', (host) => render(host, rows()));
  document.querySelectorAll('[data-vista="recorridos"]').forEach((b) => b.addEventListener('click', () => {
    const a = document.getElementById('top-tit'), s = document.getElementById('top-sub'); if (a) a.textContent = 'Recorridos'; if (s) s.textContent = 'Visita por visita, por ruta y día';
    setTimeout(() => dash.draw('recorridos'), 30);
  }));
})();
