/* Centro de hallazgos (Willy, 24-nov-2026: "fíltrame mejor: hallazgos de ventas (tickets duplicados…), hallazgos Motum
   (alertas y discrepancias de tiempo y ubicación de la venta)… lo más limpio y filtrado posible").
   Junta en una sola pantalla, con los mismos filtros: periodo (día/semana/mes), ruta, categoría, tipo, gravedad, búsqueda y orden.
   Categorías: Ventas y tickets · Ubicación y hora de la venta (GPS) · Alertas Motum · Clientes y saturación · Liquidaciones.
   Admin: reemplaza las tarjetas hallazgosResumen/Lista/Gps.  Páginas: window.CPN_HAL.centro(cont, items, opts). */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
  const $ = (v) => '$' + n0(v);
  const fd = (s) => (s ? new Date(String(s).slice(0, 10) + 'T12:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) : 'Sin fecha');
  const rn = (r) => { if (r == null) return null; const n = Number(String(r).replace(/\D/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
  const tit = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
  const ORD = { alta: 0, media: 1, baja: 2 };
  const GRAV = { alta: ['Urgente', 'bad'], media: ['Revisar', 'warn'], baja: ['Para saber', 'ok'] };
  const CATS = [
    ['ventas', 'Ventas y tickets', 'M4 7h16M4 12h16M4 17h10'],
    ['gps', 'Ubicación y hora', 'M12 21s-7-6.5-7-11a7 7 0 1 1 14 0c0 4.5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
    ['motum', 'Alertas Motum', 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
    ['clientes', 'Clientes y saturación', 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 19v-1a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8'],
    ['liq', 'Liquidaciones', 'M3 6h18v12H3zM3 10h18M7 15h4'],
    ['envase', 'Envase', 'M3 8h18v12H3zM3 8l2-4h14l2 4M8 8v12M16 8v12'],
    ['fondeo', 'Fondeo', 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9'],
    ['bodega', 'Inventario y carga', 'M3 21V8l9-5 9 5v13M7 21v-7h10v7'],
    ['otros', 'Otros', 'M12 8v4M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  ];
  const T_VENTAS = /simulada|dos tickets|duplicad|dos rutas|liquidó a la mañana/i;
  const T_GPS = /cedis|bodega|camión|gps|ubicaci|otra hora|nunca pasó|cerca/i;
  const T_MOTUM = /parada|motum|operador|dispositivo|vuelta|frenad|acelerac|velocidad|cámara|distra|cansancio|cinturón/i;
  const T_CLI = /cliente creciendo|saturaci|grande sin|chico|crece|cae/i;
  const T_LIQ = /liquid|faltante|sin liquidar/i;
  const T_ENV = /envase/i; const T_FON = /fondeo|arqueo/i; const T_BOD = /no subió|agotado|almacén/i;   // (29-nov) bodega
  const catDe = (tipo) => (T_ENV.test(tipo) ? 'envase' : T_FON.test(tipo) ? 'fondeo' : T_BOD.test(tipo) ? 'bodega' : T_VENTAS.test(tipo) ? 'ventas' : T_GPS.test(tipo) ? 'gps' : T_MOTUM.test(tipo) ? 'motum' : T_CLI.test(tipo) ? 'clientes' : T_LIQ.test(tipo) ? 'liq' : 'otros');
  const svg = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'hc-ic'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };

  // ---------- Datos del admin -> lista única ----------
  function deAdmin(g) {
    const it = [];
    const _mp = (window.dash && window.dash.data('mapas_pts') || {}).data; const MP = (Array.isArray(_mp) ? _mp[0] : _mp) || {}; const mp = (f, r, c) => (c ? MP[String(f).slice(0, 10) + '|' + rn(r) + '|' + c] : null);
    g('hallazgos').forEach((h) => it.push({ cat: catDe(h.tipo), tipo: h.tipo, grav: h.gravedad || 'baja', fecha: h.fecha, ruta: rn(h.rutaNum || h.ruta), vendedor: h.vendedor,
      mapa: mp(h.fecha, h.rutaNum || h.ruta, h.clienteId) || h.mapa, clienteId: h.clienteId, cliente: h.clienteId ? '#' + h.clienteId + ' · ' + tit(h.cliente) + (h.prop && tit(h.prop) !== tit(h.cliente) ? ' · ' + tit(h.prop) : '') : tit(h.cliente), monto: h.monto, detalle: h.detalle, accion: h.accion, extra: h.veces > 1 ? h.veces + ' veces en el mes' : '' }));
    const NOCONF = { 'Camión nunca pasó': 'alta', 'Camión en la bodega': 'alta', 'Camión pasó a otra hora': 'media', 'Cerca': 'baja' };
    const dm = (v) => (v == null ? '—' : v < 1000 ? n0(v) + ' m' : (Math.round(v / 100) / 10).toLocaleString('es-MX') + ' km');
    const MC = g('motum_cruce'); const veces = {}; MC.forEach((x) => { if (NOCONF[x.estado] && x.estado !== 'Cerca') veces[x.clienteId] = (veces[x.clienteId] || 0) + 1; });
    MC.forEach((x) => { if (!NOCONF[x.estado]) return;
      const h = x.hora ? 'A las ' + x.hora : 'A la hora del ticket';
      const tel = x.dCaptura == null ? '' : x.dCaptura <= 300 ? ' El teléfono del vendedor estaba junto al camión (a ' + dm(x.dCaptura) + ' de él), o sea que el ticket no se hizo en la tienda.' : ' El teléfono del vendedor estaba a ' + dm(x.dCaptura) + ' del camión (pudo bajarse a pie o ir en otro vehículo).';
      let det, acc;
      if (x.estado === 'Camión nunca pasó') { det = h + ', cuando se hizo el ticket, el camión estaba a ' + dm(x.dCamion) + ' del negocio.' + tel + ' En todo el día el camión no se acercó a menos de ' + dm(x.dDia) + ' del negocio.'; acc = 'Preguntarle a ' + (x.vendedor || 'el vendedor') + ' cómo entregó y llamar al cliente para confirmar que recibió el producto y cuánto.'; }
      else if (x.estado === 'Camión pasó a otra hora') { det = h + ', cuando se hizo el ticket, el camión estaba a ' + dm(x.dCamion) + ' del negocio, pero en otro momento del día sí pasó a ' + dm(x.dDia) + '.' + tel + ' Lo más probable: entregó a una hora y capturó a otra.'; acc = 'Pedir que el ticket se haga al momento de entregar, en la tienda.'; }
      else if (x.estado === 'Cerca') { det = h + ' el camión estaba a ' + dm(x.dCamion) + ' del negocio (se pudo estacionar a la vuelta).'; acc = 'Solo para saber; si se repite, revisar el punto del cliente en Motum.'; }
      else { det = h + ' el camión estaba en la bodega y se hizo el ticket.' + tel; acc = 'Llamar al cliente para confirmar que recibió el producto.'; }
      it.push({ cat: 'gps', mapa: mp(x.fecha, x.rutaNum || x.ruta, x.clienteId) || x.mapa, tipo: x.estado, grav: NOCONF[x.estado], fecha: x.fecha, hora: x.hora, ruta: rn(x.rutaNum || x.ruta), vendedor: x.vendedor, clienteId: x.clienteId,
        cliente: '#' + x.clienteId + ' · ' + tit(x.cliente) + (x.prop && tit(x.prop) !== tit(x.cliente) ? ' · ' + tit(x.prop) : ''), monto: x.venta,
        detalle: det + (x.ubic === 'Motum' ? ' (ubicación del cliente: punto de Motum)' : x.ubic ? ' (ubicación del cliente: ' + x.ubic + ')' : ''), accion: acc,
        extra: veces[x.clienteId] > 1 && x.estado !== 'Cerca' ? veces[x.clienteId] + ' tickets de este cliente este mes con el camión lejos' : '' }); });
    g('motum_alertas').forEach((a) => it.push({ cat: 'motum', tipo: a.tipo, grav: a.gravedad === 'alta' || a.gravedad === 'Alta' ? 'alta' : a.gravedad === 'baja' || a.gravedad === 'Baja' ? 'baja' : 'media', fecha: a.fecha, hora: a.hora, ruta: rn(a.ruta),
      cliente: 'Unidad ' + (a.unidad || ''), detalle: [a.calle, a.velocidad != null ? a.velocidad + ' km/h' : ''].filter(Boolean).join(' · '), lat: a.lat, lng: a.lng, imgs: a.imgs || [] }));
    g('paradas').forEach((p) => it.push({ cat: 'motum', tipo: 'Parada sin cliente', grav: 'media', fecha: p.fecha, hora: p.inicio, ruta: rn(p.rutaNum || p.ruta), vendedor: p.vendedor,
      cliente: 'Parada de ' + n0(p.minutos) + ' min', detalle: 'De ' + p.inicio + ' a ' + p.fin + '. Lo más cercano: ' + (p.clienteCerca || '—') + (p.dCliente != null ? ' a ' + n0(p.dCliente) + ' m' : '') + '.', lat: p.lat, lng: p.lng }));
    g('liquidacion_cruce').forEach((l) => { if (!((l.pendiente || 0) > 50)) return; it.push({ cat: 'liq', tipo: 'Venta sin liquidar', grav: 'alta', fecha: l.fecha, ruta: rn(l.ruta), cliente: 'Ruta ' + rn(l.ruta),
      monto: l.pendiente, detalle: 'Vendió ' + $(l.venta) + ' y se liquidaron ' + $(l.liquidado) + '.', accion: 'Pedir la liquidación pendiente.' }); });
    // (29-nov) hallazgos de bodega: envase, fondeo, liquidación, carga e inventario (analizar_bodega.py)
    g('bodega').forEach((x) => { if (/liquid|faltante/i.test(x.tipo)) return;   // ya salen arriba en Liquidaciones
      it.push({ cat: catDe(x.tipo), tipo: x.tipo, grav: x.gravedad || 'media', fecha: x.fecha, ruta: rn(x.rutaNum || x.ruta), cliente: x.titulo, detalle: x.detalle }); });
    return it;
  }
  // Páginas de cada puesto (vienen de Supabase: fecha, ruta, tipo, titulo, detalle, cliente, gravedad)
  const dePersona = (H) => H.map((h) => ({ cat: catDe(h.tipo || ''), tipo: h.tipo || 'Hallazgo', grav: h.gravedad || 'baja', fecha: h.fecha, ruta: rn(h.ruta), cliente: h.titulo || tit(h.cliente), detalle: h.detalle }));

  // ---------- Pantalla ----------
  // (Willy, 29-nov-2026) "muy estresante ver tanto": semáforo (Urgente / Revisar / Para saber), filtro por día con flechas,
  // agrupado por tipo y plegable. Fuera: cinturón; dos tickets/duplicados de la Ruta 5 (siempre hace varios tickets).
  // A segundo plano (plegado al final): saturación y crecimiento de clientes, "Cerca" y avisos de dispositivo Motum.
  const QUITAR = (x) => /cintur/i.test(x.tipo) || (x.ruta === 5 && /dos tickets|duplicad/i.test(x.tipo));
  const SEGUNDO = (x) => x.cat === 'clientes' || /^cerca$|dispositivo/i.test(x.tipo);
  const SEM = [['alta', 'Urgente', 'Atender hoy', 's-rojo'], ['media', 'Revisar', 'Esta semana', 's-amar'], ['baja', 'Para saber', 'Sin prisa', 's-verde']];
  const lunes = (f) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
  // (29-nov) mapa del caso: cliente, dónde se capturó la venta y el camión a esa hora, con la línea de lado a lado
  const dMetros = (a, b) => { const R = 6371000, r = Math.PI / 180; const dl = (b[0] - a[0]) * r, dg = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const dTxt = (m) => (m < 1000 ? Math.round(m) + ' m' : (Math.round(m / 100) / 10).toLocaleString('es-MX') + ' km');
  function abrirMapa(x) {
    const M = x.mapa; if (!M || !window.L) return;
    const fondo = el('div', 'hc-modal'); const caja = el('div', 'hc-modal-c'); fondo.append(caja);
    const cab = el('div', 'hc-modal-h'); const tt = el('div'); tt.append(el('b', null, x.cliente || x.tipo), el('small', null, [x.tipo, fd(x.fecha), x.hora, x.ruta ? 'Ruta ' + x.ruta : '', x.vendedor].filter(Boolean).join(' · ')));
    const cerrar = el('button', 'hc-modal-x', '✕'); cerrar.type = 'button'; cerrar.setAttribute('aria-label', 'Cerrar'); cab.append(tt, cerrar);
    const mapa = el('div', 'hc-modal-m'); const ley = el('div', 'hc-modal-l');
    caja.append(cab, mapa, ley); document.body.append(fondo);
    const fuera = () => { fondo.remove(); document.removeEventListener('keydown', esc); }; const esc = (e) => { if (e.key === 'Escape') fuera(); };
    cerrar.addEventListener('click', fuera); fondo.addEventListener('click', (e) => { if (e.target === fondo) fuera(); }); document.addEventListener('keydown', esc);
    const m = L.map(mapa, { zoomControl: true });
    const li = (c, t) => { const s = el('span'); const i = el('i'); i.style.background = c; s.append(i, document.createTextNode(t)); ley.append(s); };
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: 'abc', attribution: '&copy; OpenStreetMap' }).addTo(m);
    const pts = []; const pin = (ll, color, txt, dir) => { if (!ll) return; pts.push(ll); L.circleMarker(ll, { radius: 9, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }).addTo(m).bindTooltip(txt, { permanent: true, direction: dir, offset: dir === 'left' ? [-10, 0] : dir === 'right' ? [10, 0] : [0, -10], className: 'hc-tt' }); };
    if (M.tr && M.tr.length > 1) { L.polyline(M.tr, { color: '#4C8DF6', weight: 3, opacity: 0.55 }).addTo(m); }
    const linea = (a, b, color, dash) => { if (!a || !b) return null; const d = dMetros(a, b); L.polyline([a, b], { color, weight: 4, dashArray: dash }).addTo(m)
      .bindTooltip(dTxt(d), { permanent: true, direction: 'center', className: 'hc-tt hc-tt-d' + (dash === '2 6' ? ' hc-tt-k' : '') }); return d; };
    if (M.t) {   // varios tickets del cliente ese día
      const COL = ['#e5484d', '#B678F0', '#F28C38', '#E54DA0'];
      pin(M.c, '#3fb950', 'Cliente', 'left');
      M.t.forEach((t, i) => { const col = COL[i % COL.length]; const caso = x.hora && t.h === x.hora;
        if (t.v) { const d = M.c ? dMetros(M.c, t.v) : null; L.polyline([M.c, t.v].filter(Boolean), { color: col, weight: 4, dashArray: '8 6' }).addTo(m);
          if (d != null) L.polyline([M.c, t.v], { opacity: 0 }).addTo(m).bindTooltip(dTxt(d), { permanent: true, direction: 'center', className: 'hc-tt hc-tt-d' });
          pin(t.v, col, (M.t.length > 1 ? 'Ticket ' + (i + 1) + ' · ' : 'Venta · ') + t.h + (caso && M.t.length > 1 ? ' (este caso)' : ''), i % 2 ? 'left' : 'right'); }
        if (t.k) { pts.push(t.k); L.circleMarker(t.k, { radius: 6, color: '#fff', weight: 2, fillColor: '#4C8DF6', fillOpacity: 1 }).addTo(m).bindTooltip('Camión ' + t.h, { direction: 'top' });
          if (t.v) L.polyline([t.k, t.v], { color: '#E9B949', weight: 2, dashArray: '2 6' }).addTo(m); }
        li(col, (M.t.length > 1 ? 'Ticket ' + (i + 1) : 'Venta') + ' · ' + t.h + (t.m ? ' · ' + $(t.m) : '') + (t.v && M.c ? ' · a ' + dTxt(dMetros(M.c, t.v)) + ' del cliente' : t.v ? '' : ' · sin GPS del teléfono') + (t.v && t.k ? ' · camión a ' + dTxt(dMetros(t.k, t.v)) : '')); });
      if (M.p) { L.circleMarker(M.p.ll, { radius: 7, color: '#4C8DF6', weight: 3, fillOpacity: 0 }).addTo(m).bindTooltip('Lo más cerca que pasó el camión · ' + M.p.h, { direction: 'bottom' });
        li('transparent', '◯ Lo más cerca que pasó el camión del cliente: ' + dTxt(M.p.d) + ' a las ' + M.p.h); }
      li('#3fb950', 'Cliente' + (M.c ? '' : ' (sin ubicación)')); li('#4C8DF6', 'Camión a la hora de cada ticket'); if (M.tr && M.tr.length > 1) li('rgba(76,141,246,.55)', 'Recorrido del camión');
      if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.5), { maxZoom: 18 }); else m.setView([18.77, -96.17], 12);
      setTimeout(() => m.invalidateSize(), 60); return;
    }
    const dCV = linea(M.c, M.v, '#e5484d', '8 6'); const dKV = linea(M.k, M.v, '#E9B949', '2 6');
    pin(M.c, '#3fb950', 'Cliente', 'left'); pin(M.v, '#e5484d', 'Venta', 'right'); pin(M.k, '#4C8DF6', 'Camión', 'top');
    if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.6), { maxZoom: 18 }); else m.setView([18.77, -96.17], 12);
    setTimeout(() => m.invalidateSize(), 60);
    li('#3fb950', 'Cliente' + (M.c ? '' : ' (sin ubicación)')); li('#e5484d', 'Dónde se capturó la venta' + (dCV != null ? ' · a ' + dTxt(dCV) + ' del cliente' : ''));
    li('#4C8DF6', 'Camión a esa hora' + (dKV != null ? ' · a ' + dTxt(dKV) + ' de la venta' : '')); if (M.tr && M.tr.length > 1) li('rgba(76,141,246,.55)', 'Recorrido del camión 20 min antes y después');
  }
  function tarjeta(x, o, conFecha) {
    const c = el('article', 'hc-card ' + (GRAV[x.grav] || ['', ''])[1]);
    const cab = el('div', 'hc-cab');
    cab.append(el('b', 'hc-tit', x.cliente || x.tipo));
    if (x.monto) cab.append(el('span', 'hc-monto', $(x.monto)));
    c.append(cab);
    const meta = [conFecha ? fd(x.fecha) : '', x.hora, x.ruta ? 'Ruta ' + x.ruta : '', x.vendedor, x.extra].filter(Boolean).join(' · '); if (meta) c.append(el('p', 'hc-meta', meta));
    if (x.detalle) c.append(el('p', 'hc-det', x.detalle));
    if (x.accion) { const a = el('p', 'hc-acc'); a.append(el('b', null, 'Qué hacer: '), document.createTextNode(x.accion)); c.append(a); }
    const acc = el('div', 'hc-btns');
    if (x.clienteId && o.ficha) { const b = el('button', 'pill', 'Ver ficha'); b.type = 'button'; b.addEventListener('click', () => o.ficha(x.clienteId)); acc.append(b); }
    if (x.mapa && window.L) { const b = el('button', 'pill hc-vermapa', 'Ver en el mapa'); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); abrirMapa(x); }); acc.append(b); c.classList.add('hc-click'); c.addEventListener('click', (e) => { if (!e.target.closest('button,a,img')) abrirMapa(x); }); }
    if (x.lat && x.lng) { const a = el('a', 'pill', 'Mapa'); a.href = 'https://maps.google.com/?q=' + x.lat + ',' + x.lng; a.target = '_blank'; a.rel = 'noopener'; acc.append(a); }
    (x.imgs || []).slice(0, 3).forEach((src) => { if (!/^data:image\//.test(src)) return; const im = el('img', 'hc-foto'); im.src = src; im.alt = 'Foto de la cámara'; im.loading = 'lazy'; im.addEventListener('click', () => { const w = window.open(''); if (w) w.document.write('<img src="' + src + '" style="max-width:100%">'); }); acc.append(im); });
    if (acc.children.length) c.append(acc);
    return c;
  }
  // (29-nov) "Producto que la ruta no subió": tabla producto × ruta en vez de párrafos
  const NOSUBIO = /no subió/i;
  const lindo = (n) => String(n).toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase()).replace(/\b(\d+)x(\d+)\b/gi, '$1×$2').replace(/\bMl\b/g, 'ml').replace(/\bOz\b/g, 'oz').replace(/\bBot\b/g, 'bot').replace(/\bLat\b/g, 'lat');
  function parseProd(det) {
    const i = String(det || '').indexOf('):'); const txt = i >= 0 ? det.slice(i + 2) : det;
    return txt.split(/;\s*/).map((p) => { const m = p.trim().replace(/\.$/, '').match(/^(.*)\s\((?:última vez (\d\d)-(\d\d)|no lo ha subido en el mes)\)$/); return m ? { n: m[1].trim(), d: m[2] ? m[2] + '/' + m[3] : null } : null; }).filter(Boolean);
  }
  function matriz(xs) {
    const rutas = [...new Set(xs.map((x) => x.ruta).filter(Boolean))].sort((a, b) => a - b);
    const P = new Map();
    xs.forEach((x) => parseProd(x.detalle).forEach((p) => { if (!P.has(p.n)) P.set(p.n, {}); P.get(p.n)[x.ruta] = p.d || 'x'; }));
    const filas = [...P.entries()].sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length || a[0].localeCompare(b[0]));
    const w = el('div', 'hc-mx'); w.append(el('p', 'hc-meta', 'Hay en almacén y la ruta no lo ha cargado en 7 días o más. Regla: al menos 1 caja de cada producto de saturación. ✕ = no lo ha subido en el mes · fecha = última vez que lo subió · vacío = sí lo sube.'));
    const sc = el('div', 'hc-mx-sc'); const t = el('table', 'hc-mx-t'); const th = el('tr'); th.append(el('th', null, 'Producto'));
    rutas.forEach((r) => th.append(el('th', null, 'R' + r))); th.append(el('th', null, 'Rutas')); const thead = el('thead'); thead.append(th); t.append(thead);
    const tb = el('tbody');
    filas.forEach(([n, m]) => { const tr = el('tr'); tr.append(el('td', 'hc-mx-n', lindo(n)));
      rutas.forEach((r) => { const v = m[r]; tr.append(el('td', v === 'x' ? 'mx-no' : v ? 'mx-dt' : 'mx-ok', v === 'x' ? '✕' : v || '')); });
      tr.append(el('td', 'mx-c', String(Object.keys(m).length))); tb.append(tr); });
    t.append(tb); sc.append(t); w.append(sc); return w;
  }
  // Grupo plegable por tipo: "Venta lejos del camión · 5 · R1 R3"
  function grupos(L, o, abierto, conFecha) {
    const box = el('div', 'hc-grupos'); const m = new Map();
    L.forEach((x) => { if (!m.has(x.tipo)) m.set(x.tipo, []); m.get(x.tipo).push(x); });
    [...m.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([tipo, xs]) => {
      const d = el('details', 'hc-grupo'); if (abierto && L.length <= 6) d.open = true;
      const su = el('summary'); const rutas = [...new Set(xs.map((x) => x.ruta).filter(Boolean))].sort((a, b) => a - b);
      const monto = xs.reduce((a, x) => a + (x.monto || 0), 0);
      su.append(el('span', 'hc-gt', tipo), el('b', 'hc-gn', n0(xs.length)));
      if (rutas.length) su.append(el('span', 'hc-gr', rutas.map((r) => 'R' + r).join(' ')));
      if (monto) su.append(el('span', 'hc-gm', $(monto)));
      d.append(su);
      if (NOSUBIO.test(tipo)) { d.append(matriz(xs)); box.append(d); return; }
      const cuerpo = el('div', 'hc-lista'); let n = 0;
      const pinta = () => { xs.slice(n, n + 10).forEach((x) => cuerpo.append(tarjeta(x, o, conFecha))); n += 10; if (n < xs.length) { const b = el('button', 'pill hc-mas', 'Ver más (' + (xs.length - n) + ')'); b.type = 'button'; b.addEventListener('click', () => { b.remove(); pinta(); }); cuerpo.append(b); } };
      d.addEventListener('toggle', () => { if (d.open && !n) pinta(); }); if (d.open) pinta();
      d.append(cuerpo); box.append(d);
    });
    return box;
  }
  function centro(cont, items, o) {
    o = o || {};
    const todos = items.filter((x) => !QUITAR(x));
    const fechas = [...new Set(todos.map((x) => String(x.fecha || '').slice(0, 10)).filter(Boolean))].sort();
    const st = cont._hc || (cont._hc = { per: 'dia', dia: fechas[fechas.length - 1] || null, ruta: null, cat: 'todo', sem: null, q: '' });
    if (st.dia && !fechas.includes(st.dia)) st.dia = fechas[fechas.length - 1] || null;
    const go = () => centro(cont, items, o);
    cont.replaceChildren(); cont.classList.add('hc', 'hc2');
    if (!todos.length) { cont.append(el('p', 'note', 'Sin hallazgos.')); return; }

    // 1) barra: periodo, día con flechas, ruta, categoría y búsqueda
    const bar = el('div', 'hc-bar');
    const seg = el('div', 'cr-seg'); [['dia', 'Día'], ['sem', 'Semana'], ['mes', 'Mes']].forEach(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(st.per === v)); b.addEventListener('click', () => { st.per = v; go(); }); seg.append(b); });
    bar.append(seg);
    if (st.per === 'dia' && st.dia) {
      const k = fechas.indexOf(st.dia); const nav = el('div', 'hc-nav');
      const fl = (t, lab, to) => { const b = el('button', 'hc-fl', t); b.type = 'button'; b.setAttribute('aria-label', lab); b.disabled = to < 0 || to >= fechas.length; b.addEventListener('click', () => { st.dia = fechas[to]; go(); }); return b; };
      nav.append(fl('‹', 'Día anterior', k - 1), el('b', 'hc-hoy', fd(st.dia)), fl('›', 'Día siguiente', k + 1)); bar.append(nav);
    }
    if (st.per === 'sem') { const sems = [...new Set(fechas.map(lunes))].sort(); if (!st.sem || !sems.includes(st.sem)) st.sem = sems[sems.length - 1]; const s = el('select', 'vc-sel'); s.setAttribute('aria-label', 'Semana'); sems.slice().reverse().forEach((f) => { const op = el('option', null, 'Semana del ' + fd(f)); op.value = f; op.selected = f === st.sem; s.append(op); }); s.addEventListener('change', () => { st.sem = s.value; go(); }); bar.append(s); }
    const enPer = todos.filter((x) => { const f = String(x.fecha || '').slice(0, 10); return st.per === 'dia' ? f === st.dia : st.per === 'sem' ? f && lunes(f) === st.sem : true; });
    const rutas = [...new Set(enPer.map((x) => x.ruta).filter(Boolean))].sort((a, b) => a - b);
    if (rutas.length > 1) { const s = el('select', 'vc-sel'); s.setAttribute('aria-label', 'Ruta'); [['', 'Todas las rutas']].concat(rutas.map((r) => [String(r), 'Ruta ' + r])).forEach(([v, t]) => { const op = el('option', null, t); op.value = v; op.selected = String(st.ruta || '') === v; s.append(op); }); s.addEventListener('change', () => { st.ruta = s.value ? Number(s.value) : null; go(); }); bar.append(s); }
    const cats = CATS.filter(([k]) => enPer.some((x) => x.cat === k && !SEGUNDO(x)));
    if (cats.length > 1) { const s = el('select', 'vc-sel'); s.setAttribute('aria-label', 'Tema'); [['todo', 'Todos los temas']].concat(cats.map(([k, t]) => [k, t])).forEach(([v, t]) => { const op = el('option', null, t); op.value = v; op.selected = st.cat === v; s.append(op); }); s.addEventListener('change', () => { st.cat = s.value; go(); }); bar.append(s); }
    const q = el('input', 'vc-q hc-q'); q.type = 'search'; q.placeholder = 'Buscar cliente, número o palabra'; q.value = st.q; bar.append(q);
    cont.append(bar);

    const qq = st.q.trim().toLowerCase();
    const F = enPer.filter((x) => (st.ruta == null || x.ruta === st.ruta) && (st.cat === 'todo' || x.cat === st.cat) && (!qq || [x.cliente, x.vendedor, x.tipo, x.detalle, x.clienteId].join(' ').toLowerCase().includes(qq)));
    const prin = F.filter((x) => !SEGUNDO(x)), seg2 = F.filter(SEGUNDO);
    const conFecha = st.per !== 'dia';

    // 2) semáforo
    const sem = el('div', 'hc-sem');
    SEM.forEach(([g, t, s2, cls]) => { const L = prin.filter((x) => x.grav === g); const b = el('a', 'hc-luz ' + cls); b.href = '#'; b.append(el('i'), el('span', null, t), el('b', null, n0(L.length)), el('small', null, s2));
      b.addEventListener('click', (e) => { e.preventDefault(); const sec = cont.querySelector('.hc-sec-' + g); if (sec) { sec.open = true; sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }); sem.append(b); });
    cont.append(sem);

    // 3) secciones por color, agrupadas por tipo
    if (!prin.length) cont.append(el('p', 'note', st.per === 'dia' ? 'Nada que atender este día. Usa las flechas para ver otro día.' : 'Nada con estos filtros.'));
    SEM.forEach(([g, t, , cls]) => { const L = prin.filter((x) => x.grav === g); if (!L.length) return;
      const d = el('details', 'hc-sec hc-sec-' + g + ' ' + cls); d.open = g !== 'baja';
      const su = el('summary'); su.append(el('i'), el('span', null, t), el('b', null, n0(L.length))); d.append(su, grupos(L, o, g === 'alta', conFecha)); cont.append(d); });
    if (seg2.length) { const d = el('details', 'hc-sec hc-sec-2'); const su = el('summary'); su.append(el('span', null, 'Segundo plano · saturación, crecimiento de clientes y avisos menores'), el('b', null, n0(seg2.length))); d.append(su, grupos(seg2, o, false, conFecha)); cont.append(d); }

    q.addEventListener('input', () => { st.q = q.value; clearTimeout(cont._t); cont._t = setTimeout(() => { go(); const nq = cont.querySelector('.hc-q'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } }, 300); });
  }

  window.CPN_HAL = { centro, dePersona, deAdmin, catDe };
  if (window.dash && window.dash.draw) {
    const g = (k) => { const d = window.dash.data(k); return d && d.status === 'ok' ? d.data : []; };
    window.dash.draw('hallazgosResumen', (e) => centro(e, deAdmin(g), { ficha: window.CPN_CLIDET ? (id) => window.CPN_CLIDET.abrir(id) : null }));
    window.dash.draw('hallazgosLista', (e) => e.replaceChildren());
    window.dash.draw('hallazgosGps', (e) => e.replaceChildren());
  }
})();
