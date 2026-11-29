/* Recorridos de los camiones (Willy, 29-nov-2026): Operación › Recorridos.
   Filtro por ruta y día; avanzar visita por visita (1 → 2 → 3…). En cada visita: si el camión de verdad paró en el negocio.
   Punto ROJO: clientes que le tocaban ese día y no tienen visita. Datos: recorridos_dia.json (analizar_recorridos.py). */
(function () {
  if (!window.dash || !window.L) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
  const fd = (s) => new Date(s + 'T12:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  const tit = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
  const EST = { ok: ['#3fb950', 'Paró y se bajó'], 'pasó': ['#E9B949', 'Pasó sin parar'], no: ['#e5484d', 'El camión no estuvo'], sd: ['#8b949e', 'Sin GPS para confirmar'] };
  const st = { ruta: null, fecha: null, i: 0 };
  const rows = () => { const d = dash.data('recorridos_dia'); return d && d.status === 'ok' ? d.data : []; };

  dash.draw('recorridos', (host) => {
    const R = rows(); host.replaceChildren();
    if (!R.length) { host.append(el('p', 'note', 'Todavía no hay recorridos. Se arman cada noche con Power Sales y Motum.')); return; }
    const rutas = [...new Set(R.map((x) => x.ruta))].sort((a, b) => a - b);
    if (st.ruta == null || !rutas.includes(st.ruta)) st.ruta = (R.filter((x) => x.gps).slice(-1)[0] || R.slice(-1)[0]).ruta;
    const deRuta = R.filter((x) => x.ruta === st.ruta).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!st.fecha || !deRuta.some((x) => x.fecha === st.fecha)) { st.fecha = deRuta[deRuta.length - 1].fecha; st.i = 0; }
    const D = deRuta.find((x) => x.fecha === st.fecha); const V = D.v || [];
    const redraw = () => dash.draw('recorridos');

    // --- barra: ruta, día con flechas
    const bar = el('div', 'rc-bar');
    const sr = el('select', 'vc-sel'); sr.setAttribute('aria-label', 'Ruta');
    rutas.forEach((r) => { const o = el('option', null, 'Ruta ' + r + (R.some((x) => x.ruta === r && x.gps) ? '' : ' (sin GPS)')); o.value = r; o.selected = r === st.ruta; sr.append(o); });
    sr.addEventListener('change', () => { st.ruta = Number(sr.value); st.fecha = null; redraw(); });
    const k = deRuta.indexOf(D); const nav = el('div', 'hc-nav');
    const fl = (t, lab, to) => { const b = el('button', 'hc-fl', t); b.type = 'button'; b.setAttribute('aria-label', lab); b.disabled = to < 0 || to >= deRuta.length; b.addEventListener('click', () => { st.fecha = deRuta[to].fecha; st.i = 0; redraw(); }); return b; };
    nav.append(fl('‹', 'Día anterior', k - 1), el('b', 'hc-hoy', fd(st.fecha)), fl('›', 'Día siguiente', k + 1));
    bar.append(sr, nav); host.append(bar);

    // --- resumen del día
    const cnt = (e) => V.filter((x) => x.est === e).length;
    const res = el('div', 'rc-res');
    const chip = (c, t, n) => { const s = el('span', 'rc-chip'); const i = el('i'); i.style.background = c; s.append(i, el('b', null, n0(n)), document.createTextNode(' ' + t)); res.append(s); };
    chip('#ddd', 'visitas', V.length); chip(EST.ok[0], 'paró y se bajó', cnt('ok')); chip(EST['pasó'][0], 'pasó sin parar', cnt('pasó')); chip(EST.no[0], 'el camión no estuvo', cnt('no'));
    if (cnt('sd')) chip(EST.sd[0], 'sin GPS para confirmar', cnt('sd'));
    chip('#ff2d2d', 'le tocaban y no se visitaron', (D.faltan || []).length);
    host.append(res);
    if (!D.gps) host.append(el('p', 'note', 'Esta ruta no manda GPS del camión ese día: solo se ven los negocios visitados y los que faltaron, sin confirmar si el camión paró.'));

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
      L.circleMarker(f.ll, { radius: 8, color: '#fff', weight: 2, fillColor: '#ff2d2d', fillOpacity: 1 }).addTo(m)
        .bindTooltip('<b>No se visitó</b><br>#' + f.id + ' · ' + tit(f.cli) + '<br>Le toca este día (visitado ' + f.veces + ' semanas)' + (f.txt ? '<br>' + f.txt : ''), { direction: 'top' }); });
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
      li.append(i, el('span', null, x.h + ' · ' + tit(x.cli)), el('small', null, x.venta ? '$' + n0(x.venta) : 'sin venta'));
      li.addEventListener('click', () => { st.i = j; pinta(); }); lista.append(li); });
    if ((D.faltan || []).length) { const h = el('h4', 'rc-falt-h', 'Le tocaban y no se visitaron (' + D.faltan.length + ')'); const ul = el('ul', 'rc-falt');
      D.faltan.forEach((f) => { const li = el('li'); li.append(el('i'), el('span', null, '#' + f.id + ' · ' + tit(f.cli)), el('small', null, f.txt || (f.ll ? '' : 'sin ubicación')));
        if (f.ll) li.addEventListener('click', () => m.setView(f.ll, 17)); ul.append(li); }); der.append(h, ul); }

    function pinta() {
      if (!V.length) { lab.textContent = 'Sin visitas'; return; }
      st.i = Math.max(0, Math.min(st.i, V.length - 1)); const x = V[st.i];
      lab.textContent = 'Visita ' + x.n + ' de ' + V.length;
      bIni.disabled = bAnt.disabled = st.i === 0; bSig.disabled = bFin.disabled = st.i === V.length - 1;
      lineaHecha.setLatLngs(tr.filter((p) => p[2] <= (x.hs || x.h)).map((p) => [p[0], p[1]]));
      marks.forEach((mk, j) => { if (!mk) return; const e = mk.getElement(); if (e) e.classList.toggle('rc-act', j === st.i); if (e) e.style.opacity = j <= st.i ? 1 : 0.45; });
      if (capMk) { capMk.remove(); capMk = null; } if (capLn) { capLn.remove(); capLn = null; }
      if (x.cap) { capMk = L.circleMarker(x.cap, { radius: 5, color: '#fff', weight: 1, fillColor: '#B678F0', fillOpacity: 1 }).addTo(m).bindTooltip('Aquí capturó el ticket', { direction: 'bottom' });
        if (x.ll) capLn = L.polyline([x.ll, x.cap], { color: '#B678F0', weight: 2, dashArray: '4 5' }).addTo(m); }
      if (x.ll) m.setView(x.ll, Math.max(m.getZoom(), 16), { animate: true });
      ficha.replaceChildren();
      const [col, tx] = EST[x.est];
      const top = el('div', 'rc-f-top'); const n = el('span', 'rc-f-n', String(x.n)); n.style.background = col; top.append(n, el('b', null, '#' + x.id + ' · ' + tit(x.cli)));
      const e = el('p', 'rc-f-est'); e.style.color = col; e.textContent = (x.est === 'ok' ? '✓ ' : x.est === 'no' ? '✕ ' : x.est === 'pasó' ? '⚠ ' : '') + tx + (x.txt ? ' — ' + x.txt : '');
      ficha.append(top, el('p', 'rc-f-m', 'Llegó ' + x.h + (x.hs ? ', salió ' + x.hs : '') + ' · ' + (x.min >= 1 ? n0(x.min) + ' min' : Math.round(x.min * 60) + ' s') + (x.prog ? ' · programada' : ' · fuera de programa')),
        el('p', 'rc-f-m', x.venta ? 'Vendió $' + n0(x.venta) + ' (' + n0(x.cajas) + ' cajas)' : 'Sin venta' + (x.motivo ? ': ' + x.motivo.toLowerCase() : '')), e);
      if (!x.ll) ficha.append(el('p', 'note', 'El cliente no tiene ubicación: no se puede ver en el mapa.'));
      [...lista.children].forEach((li) => li.classList.toggle('act', Number(li.dataset.i) === st.i));
      const act = lista.children[st.i]; if (act) act.scrollIntoView({ block: 'nearest' });
    }
    pinta();
    host.onkeydown = (ev) => { if (ev.key === 'ArrowRight') bSig.click(); if (ev.key === 'ArrowLeft') bAnt.click(); };
    host.tabIndex = 0;
  });
  document.querySelectorAll('[data-vista="recorridos"]').forEach((b) => b.addEventListener('click', () => {
    const a = document.getElementById('top-tit'), s = document.getElementById('top-sub'); if (a) a.textContent = 'Recorridos'; if (s) s.textContent = 'Visita por visita, por ruta y día';
    setTimeout(() => dash.draw('recorridos'), 30);
  }));
})();
