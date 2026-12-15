/* SUPERVISIÓN (Willy, 14-dic-2026): avance diario del censo de mercado que hace el Supervisor (clientes nuestros y puntos de Corona).
   Datos: dataset "supervision" (03 Scripts/censo_avance.py, cada noche después de censo_cruce.py). Participación por número de negocios. */
(function () {
  if (!window.dash) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (x) => (x == null ? '—' : Math.round(x).toLocaleString('es-MX'));
  const pc = (x) => (x == null ? '—' : Math.round(x * 100) + '%');
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fd = (f) => { if (!f) return '—'; const d = new Date(f + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const fc = (f) => (f ? Number(f.slice(8, 10)) + ' ' + MES[Number(f.slice(5, 7)) - 1] : '');
  const EST = [['nuestro', 'Solo Heineken', '#1F9D57'], ['mixto', 'Mixto', '#E08A1E'], ['corona', 'Ya no nos compra', '#C0392B'], ['cerrado', 'Cerrado', '#7F8C8D'], ['no_encontrado', 'No lo encontró', '#B4BAC0']];
  const TIPO = { punto_venta: ['Punto de venta', '#2F6FD0'], centro_consumo: ['Centro de consumo', '#8E44AD'], modelorama: ['Modelorama', '#E5B700'], cerve_espacio: ['Cerve Espacio', '#E67E22'] };
  const st = { dia: null };
  let mapa = null;

  function datos() { const d = window.dash.data('supervision'); if (!d || d.status !== 'ok') return null; return Array.isArray(d.data) ? d.data[0] : d.data; }

  function tile(host, k, v, s, cls) { const d = el('div', 'ht'); d.append(el('span', null, k), el('b', cls || null, v)); if (s) d.append(el('small', null, s)); host.append(d); }

  function grafica(dias) {
    const NS = 'http://www.w3.org/2000/svg'; const W = 760, H = 230, m = { t: 14, r: 44, b: 28, l: 34 };
    const D = dias.slice(-30); if (!D.length) return el('p', 'note', 'Todavía no hay días con captura.');
    const mx = Math.max(1, ...D.map((d) => d.clientes + d.puntos)); const mxa = Math.max(1, ...D.map((d) => d.acumClientes + d.acumPuntos));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'sup-g'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Capturas por día');
    const mk = (t, a) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); return e; };
    const bw = (W - m.l - m.r) / D.length; const y = (v) => H - m.b - (v / mx) * (H - m.t - m.b); const ya = (v) => H - m.b - (v / mxa) * (H - m.t - m.b);
    [0, 0.5, 1].forEach((f) => { mk('line', { x1: m.l, x2: W - m.r, y1: y(mx * f), y2: y(mx * f), class: 'gl' }); const t = mk('text', { x: m.l - 4, y: y(mx * f) + 4, 'text-anchor': 'end', class: 'gt' }); t.textContent = Math.round(mx * f); const t2 = mk('text', { x: W - m.r + 4, y: ya(mxa * f) + 4, class: 'gt acum' }); t2.textContent = Math.round(mxa * f); });
    let path = '';
    D.forEach((d, i) => {
      const x = m.l + i * bw + bw * 0.15, w = bw * 0.7;
      const r1 = mk('rect', { x, y: y(d.clientes), width: w, height: H - m.b - y(d.clientes), class: 'b-cli' + (st.dia === d.fecha ? ' on' : '') });
      const r2 = mk('rect', { x, y: y(d.clientes + d.puntos), width: w, height: Math.max(0, y(d.clientes) - y(d.clientes + d.puntos)), class: 'b-pts' + (st.dia === d.fecha ? ' on' : '') });
      [r1, r2].forEach((r) => { const tt = document.createElementNS(NS, 'title'); tt.textContent = fd(d.fecha) + ': ' + d.clientes + ' clientes, ' + d.puntos + ' puntos Corona'; r.append(tt); r.style.cursor = 'pointer'; r.addEventListener('click', () => { st.dia = d.fecha; window.dash.drawAll(); }); });
      if (D.length <= 16 || i % Math.ceil(D.length / 12) === 0 || i === D.length - 1) { const t = mk('text', { x: x + w / 2, y: H - 9, 'text-anchor': 'middle', class: 'gt' }); t.textContent = fc(d.fecha); }
      path += (i ? 'L' : 'M') + (x + w / 2) + ',' + ya(d.acumClientes + d.acumPuntos);
    });
    mk('path', { d: path, class: 'acum-l' });
    return svg;
  }

  function barraEstados(p) {
    const tot = EST.reduce((s, e) => s + (p[e[0]] || 0), 0); const w = el('div', 'sup-est');
    const b = el('div', 'sup-est-b'); EST.forEach(([k, n, c]) => { const v = p[k] || 0; if (!v) return; const i = el('i'); i.style.width = (v / tot * 100) + '%'; i.style.background = c; i.title = n + ': ' + v; b.append(i); });
    const l = el('div', 'sup-ley'); EST.forEach(([k, n, c]) => { const s = el('span'); const q = el('i'); q.style.background = c; s.append(q, document.createTextNode(n + ' ' + (p[k] || 0) + (tot ? ' (' + Math.round((p[k] || 0) / tot * 100) + '%)' : ''))); l.append(s); });
    w.append(b, l); return w;
  }

  function tabla(cols, filas) {
    const w = el('div', 'tblwrap'); const t = el('table', 'cpn-t'); const h = el('tr'); cols.forEach(([c, cl]) => h.append(el('th', cl || null, c))); const th = el('thead'); th.append(h); t.append(th);
    const b = el('tbody'); filas.forEach((f) => { const tr = el('tr'); f.forEach((v, i) => { const td = el('td', cols[i][1] || null); if (v instanceof Node) td.append(v); else td.textContent = v == null ? '—' : v; tr.append(td); }); b.append(tr); }); t.append(b); w.append(t); return w;
  }
  const barrita = (v) => { const d = el('div', 'sup-av'); const t = el('div', 'trk'); const i = el('i'); i.style.width = Math.min(100, (v || 0) * 100) + '%'; t.append(i); d.append(t, el('span', null, pc(v))); return d; };

  function pintaMapa(host, M) {
    if (!window.L || !M) { host.append(el('p', 'note', 'El mapa necesita conexión.')); return; }
    const div = el('div', 'sup-mapa'); host.append(div);
    setTimeout(() => {
      try { if (mapa) { mapa.remove(); mapa = null; } } catch (e) { /* nada */ }
      mapa = window.L.map(div, { zoomControl: true, attributionControl: true });
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
      const pts = [];
      (M.sinCensar || []).forEach((c) => { pts.push([c[0], c[1]]); window.L.circleMarker([c[0], c[1]], { radius: 3, color: '#9AA0A6', weight: 1, fillOpacity: 0.5 }).bindTooltip('#' + c[2] + ' · ' + (c[3] || '') + ' · sin censar · ' + (c[4] || '')).addTo(mapa); });
      (M.clientes || []).forEach((c) => { const e = EST.find((x) => x[0] === c[2]) || ['', 'Censado', '#1F9D57']; pts.push([c[0], c[1]]); window.L.circleMarker([c[0], c[1]], { radius: 6, color: '#fff', weight: 1.5, fillColor: e[2], fillOpacity: 0.95 }).bindTooltip('#' + c[3] + ' · ' + (c[4] || '') + ' · ' + e[1] + ' · ' + (c[5] || '')).addTo(mapa); });
      (M.puntos || []).forEach((p) => { const t = TIPO[p[2]] || ['Corona', '#2F6FD0']; pts.push([p[0], p[1]]); window.L.circleMarker([p[0], p[1]], { radius: 6, color: '#111', weight: 2, fillColor: t[1], fillOpacity: 0.95 }).bindTooltip('Corona · ' + (p[3] || '') + ' · ' + t[0] + (p[4] === 'si' ? ' · también vende Heineken' : '')).addTo(mapa); });
      if (pts.length) mapa.fitBounds(pts, { padding: [20, 20] }); else mapa.setView([18.8, -96.1], 11);
    }, 60);
  }

  window.dash.draw('supTodo', (host) => {
    host.replaceChildren(); const S = datos();
    if (!S || S.sinDatos || !S.resumen) { host.append(el('p', 'note', 'Todavía no hay datos del censo. Aparecen con la actualización de la noche en cuanto el Supervisor capture clientes o puntos de Corona.')); return; }
    const R = S.resumen; const dias = S.dias || [];
    if (!st.dia || !dias.some((d) => d.fecha === st.dia)) st.dia = R.ultimoDia;
    const dd = dias.find((d) => d.fecha === st.dia) || {};
    // actualización del día
    const up = el('div', 'sup-dia'); up.append(el('h4', null, 'Actualización del día · ' + (R.ultimoDia ? fd(R.ultimoDia) : 'sin capturas')));
    const ul = el('ul'); (R.textoDia || []).forEach((t) => ul.append(el('li', null, t))); up.append(ul, el('small', 'note', 'Calculado el ' + R.generado + '. Participación por número de negocios censados, no por volumen.')); host.append(up);
    // cuadros
    const tl = el('div', 'tiles');
    tile(tl, 'Avance del censo', pc(R.avance), n0(R.censadosActivos) + ' de ' + n0(R.activos) + ' clientes activos', R.avance >= 0.5 ? 'ok' : '');
    tile(tl, 'Último día', n0(dd.clientes) + ' clientes', (dd.puntos || 0) + ' puntos Corona · ' + fd(st.dia));
    tile(tl, 'Puntos de Corona', n0(R.puntosCorona), n0(R.puntosVendenHeineken) + ' también venden Heineken');
    tile(tl, 'Presencia Heineken', pc(R.presenciaHeineken), 'solo Heineken ' + pc(R.exclusividadHeineken), 'ok');
    tile(tl, 'Presencia Corona', pc(R.presenciaCorona), 'de ' + n0(R.universo) + ' negocios contados', 'bad');
    tile(tl, 'Refris', n0(R.refrisHeineken) + ' vs ' + n0(R.refrisCompetencia), 'Heineken contra competencia');
    host.append(tl);
    // gráfica por día
    host.append(el('h4', 'sup-h', 'Capturas por día'), grafica(dias));
    const ley = el('div', 'sup-ley'); [['Clientes censados', '#1F9D57'], ['Puntos Corona', '#2F6FD0'], ['Acumulado (línea)', '#C98A0B']].forEach(([n, c]) => { const s = el('span'); const q = el('i'); q.style.background = c; s.append(q, document.createTextNode(n)); ley.append(s); }); host.append(ley);
    host.append(el('p', 'note', 'Pícale a una barra para ver ese día abajo.'));
    // estado de los clientes censados
    host.append(el('h4', 'sup-h', 'Cómo están nuestros clientes censados'), barraEstados(R.porEstado || {}));
    const pt = el('div', 'sup-ley'); Object.entries(R.puntosPorTipo || {}).forEach(([k, v]) => { const c = Object.values(TIPO).find((x) => x[0] === k); const s = el('span'); const q = el('i'); q.style.background = c ? c[1] : '#888'; s.append(q, document.createTextNode(k + ' ' + v)); pt.append(s); });
    host.append(el('h4', 'sup-h', 'Puntos de Corona por tipo'), pt);
    // por ruta
    host.append(el('h4', 'sup-h', 'Avance por ruta'), tabla([['Ruta'], ['Activos', 'num'], ['Censados', 'num'], ['Avance'], ['Solo Heineken', 'num'], ['Mixto', 'num'], ['Ya no compra', 'num'], ['Cerrado', 'num'], ['No encontrado', 'num']],
      (S.porRuta || []).map((g) => [g.nombre, n0(g.activos), n0(g.censados), barrita(g.avance), n0(g.nuestro), n0(g.mixto), n0(g.corona), n0(g.cerrado), n0(g.noEncontrado)])));
    host.append(el('h4', 'sup-h', 'Por población'), tabla([['Población'], ['Clientes activos', 'num'], ['Censados', 'num'], ['Avance'], ['Mixto', 'num'], ['Ya no compra', 'num'], ['Puntos Corona', 'num']],
      (S.porPoblacion || []).filter((g) => g.base || g.puntosCorona).map((g) => [g.nombre, n0(g.activos), n0(g.censados), barrita(g.avance), n0(g.mixto), n0(g.corona), n0(g.puntosCorona)])));
    // mapa
    host.append(el('h4', 'sup-h', 'Mapa del censo'));
    const ml = el('div', 'sup-ley'); EST.concat([['', 'Sin censar', '#9AA0A6']]).forEach(([, n, c]) => { const s = el('span'); const q = el('i'); q.style.background = c; s.append(q, document.createTextNode(n)); ml.append(s); });
    Object.values(TIPO).forEach(([n, c]) => { const s = el('span'); const q = el('i'); q.style.background = c; q.style.outline = '2px solid #111'; s.append(q, document.createTextNode('Corona · ' + n)); ml.append(s); });
    host.append(ml); pintaMapa(host, S.mapa);
    // lo capturado el día elegido
    const sel = el('select', 'sup-sel'); sel.setAttribute('aria-label', 'Día'); dias.slice().reverse().forEach((d) => { const o = el('option', null, fd(d.fecha) + ' · ' + d.clientes + ' clientes, ' + d.puntos + ' puntos'); o.value = d.fecha; if (d.fecha === st.dia) o.selected = true; sel.append(o); });
    sel.addEventListener('change', () => { st.dia = sel.value; window.dash.drawAll(); });
    const cab = el('div', 'sup-cab'); cab.append(el('h4', 'sup-h', 'Lo que se capturó el día'), sel); host.append(cab);
    const R2 = (S.recientes || []).filter((x) => x.fecha === st.dia);
    host.append(R2.length ? tabla([['Hora'], ['Tipo'], ['Cliente / punto'], ['Ruta'], ['Población'], ['Resultado'], ['Refris H', 'num'], ['Refris comp.', 'num'], ['Capturó']],
      R2.map((x) => [x.hora, x.tipo, (x.id ? '#' + x.id + ' · ' : '') + (x.nombre || ''), x.ruta, x.poblacion, x.estado, x.refrisH, x.refrisC, x.por])) : el('p', 'note', 'Ese día no hubo capturas.'));
    // acciones del cruce
    const A = S.conAcciones || [];
    host.append(el('h4', 'sup-h', 'Qué revisar (cruce contra Power Sales y Motum)'));
    if (Object.keys(R.acciones || {}).length) { const ac = el('div', 'sup-ley'); Object.entries(R.acciones).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => ac.append(el('span', 'pill', k + ': ' + v))); host.append(ac); }
    host.append(A.length ? tabla([['Cliente'], ['Ruta'], ['En campo'], ['Qué revisar'], ['Censado']], A.slice(0, 80).map((x) => ['#' + x.id + ' · ' + (x.negocio || ''), x.ruta, x.estado, x.acciones.join(' · '), fd(x.censado)])) : el('p', 'note', 'Nada que revisar por ahora.'));
    host.append(el('p', 'note', 'Son señales para revisar: nada se cambia solo en Power Sales, Motum ni la base. El Excel completo queda en 05 CLIENTES Y CANALES › Clientes › CENSO DE MERCADO.'));
  });
})();
