/* Admin › Bonificación › "Bonificación del mes, al día" (Willy, 24-dic-2026).
   Lo que se lleva dado en el mes en curso (bonificación y promoción), acumulado, día por día y por cliente.
   Datos: bonifdia (bonif_dia.py, de los tickets de Power Sales con la lista de precios y de descuento de cada cliente):
   {mes, dias: [[fecha, bonif, promo, venta, cajas]], clientes: {id: [negocio, ruta, bonif, promo, venta, cajas, propietario]},
    filas: [[iDia, id, bonif, promo, venta]]} */
(function () {
  const F = window.CPN.fmt;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const $ = (v) => F.money(v || 0);
  const pct = (v) => (v == null || !isFinite(v) ? '—' : (Math.round(v * 1000) / 10) + '%');
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const dCorto = (f) => { const d = new Date(f + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' }).replace('.', ''); };
  const color = (r) => (window.CPN.routeColor && window.CPN.routeColor[r]) || '#6B7280';
  const st = { dia: -1, ruta: '', q: '', orden: 'total', todos: false };
  const datos = () => { const d = dash.data('bonifdia'); const x = d && d.status === 'ok' ? d.data : null; return Array.isArray(x) ? x[0] : x; };
  const nombre = (B, id) => { const c = B.clientes[id] || ['']; return window.cpnCli ? window.cpnCli({ clienteId: id, cliente: c[0], prop: c[6] || '' }) : '#' + id + ' · ' + c[0]; };

  dash.draw('bonDia', (e) => {
    e.replaceChildren(); const B = datos();
    if (!B || !B.dias || !B.dias.length) { e.append(el('p', 'note', 'Aparece después de la corrida de la noche (se calcula de los tickets de Power Sales).')); return; }
    const mesTxt = MES[Number(B.mes.slice(5, 7)) - 1] + ' ' + B.mes.slice(0, 4);
    // filtros
    const fl = el('div', 'filtros');
    const lr = el('label'); lr.append(el('span', null, 'Ruta')); const sr = el('select'); sr.append(new Option('Todas', ''));
    [...new Set(Object.values(B.clientes).map((c) => c[1]).filter(Boolean))].sort((a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10)).forEach((r) => sr.append(new Option(r, r)));
    sr.value = st.ruta; sr.addEventListener('change', () => { st.ruta = sr.value; st.todos = false; dash.draw('bonDia'); }); lr.append(sr);
    const lq = el('label'); lq.append(el('span', null, 'Cliente')); const iq = el('input'); iq.id = 'bd-q'; iq.placeholder = 'Número, negocio o dueño'; iq.value = st.q;
    let tmr; iq.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = iq.value; st.todos = false; dash.draw('bonDia'); const n = document.getElementById('bd-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }); lq.append(iq);
    fl.append(lr, lq); e.append(fl);

    const q = st.q.trim().toLowerCase();
    const okCli = (id) => { const c = B.clientes[id] || ['', '']; if (st.ruta && c[1] !== st.ruta) return false; if (q && !(id.includes(q) || (c[0] + ' ' + (c[6] || '')).toLowerCase().includes(q))) return false; return true; };
    const filtra = !!(st.ruta || q);
    // por día (con filtro de ruta/cliente si hay)
    const porDia = B.dias.map((d) => ({ f: d[0], b: filtra ? 0 : d[1], p: filtra ? 0 : d[2], v: filtra ? 0 : d[3] }));
    if (filtra) B.filas.forEach((r) => { if (okCli(r[1])) { const x = porDia[r[0]]; x.b += r[2]; x.p += r[3]; x.v += r[4]; } });
    const T = porDia.reduce((a, x) => ({ b: a.b + x.b, p: a.p + x.p, v: a.v + x.v }), { b: 0, p: 0, v: 0 });
    const conVenta = porDia.filter((x) => x.v > 0).length || 1;
    const kv = el('div', 'kv');
    [['Bonificación del mes', $(T.b)], ['Promoción del mes', $(T.p)], ['Total dado', $(T.b + T.p)], ['De la venta', pct(T.v ? (T.b + T.p) / T.v : null)], ['Promedio por día', $((T.b + T.p) / conVenta)]]
      .forEach(([k, v]) => { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); kv.append(d); });
    e.append(kv);

    // barras por día
    const max = Math.max(1, ...porDia.map((x) => x.b + x.p));
    const bars = el('div', 'bd-bars');
    porDia.forEach((x, i) => {
      const c = el('button', 'bd-col' + (st.dia === i ? ' on' : '')); c.type = 'button'; c.title = x.f + ' · bonificación ' + $(x.b) + ' · promoción ' + $(x.p);
      const pila = el('div', 'bd-pila'); const pb = el('i', 'bd-b'); pb.style.height = (x.b / max * 100) + '%'; const pp_ = el('i', 'bd-p'); pp_.style.height = (x.p / max * 100) + '%';
      pila.append(pp_, pb); c.append(el('small', 'bd-v', x.b + x.p >= 1000 ? Math.round((x.b + x.p) / 1000) + 'k' : ''), pila, el('small', null, dCorto(x.f)));
      c.addEventListener('click', () => { st.dia = st.dia === i ? -1 : i; dash.draw('bonDia'); }); bars.append(c);
    });
    e.append(bars);
    const ley = el('p', 'note'); ley.innerHTML = '<i class="bd-sw bd-b"></i> Bonificación &nbsp; <i class="bd-sw bd-p"></i> Promoción &nbsp;·&nbsp; pícale a un día para ver sus clientes';
    e.append(ley);

    // clientes (del mes o del día elegido)
    const M = {};
    if (st.dia >= 0) B.filas.forEach((r) => { if (r[0] === st.dia && okCli(r[1])) { const x = M[r[1]] || (M[r[1]] = { b: 0, p: 0, v: 0 }); x.b += r[2]; x.p += r[3]; x.v += r[4]; } });
    else Object.entries(B.clientes).forEach(([id, c]) => { if (okCli(id) && (c[2] || c[3])) M[id] = { b: c[2], p: c[3], v: c[4] }; });
    const L = Object.entries(M).map(([id, x]) => Object.assign({ id }, x));
    const key = { b: (x) => x.b, p: (x) => x.p, total: (x) => x.b + x.p, pct: (x) => (x.v ? (x.b + x.p) / x.v : 0) }[st.orden];
    L.sort((a, b) => key(b) - key(a));
    e.append(el('h4', 'bd-h', (st.dia >= 0 ? 'Clientes del ' + dCorto(porDia[st.dia].f) : 'Clientes en ' + mesTxt) + ' · ' + F.int(L.length)));
    const w = el('div', 'tabla-scroll'); const t = el('table', 'cpn-t'); const hr = el('tr');
    [['Cliente', null], ['Ruta', null], ['Bonificación', 'b'], ['Promoción', 'p'], ['Total', 'total'], ['De su venta', 'pct']].forEach(([h, k], i) => {
      const th = el('th', i >= 2 ? 'num' : null, h + (k && st.orden === k ? ' ▼' : ''));
      if (k) { th.style.cursor = 'pointer'; th.addEventListener('click', () => { st.orden = k; dash.draw('bonDia'); }); } hr.append(th);
    });
    t.append(el('thead')); t.tHead.append(hr); const tb = el('tbody');
    const n = st.todos ? L.length : 30;
    L.slice(0, n).forEach((x) => {
      const c = B.clientes[x.id] || ['', ''];
      const tr = el('tr'); const tdr = el('td'); const sp = el('span', 'pill', c[1] || '—'); sp.style.borderColor = color(c[1]); tdr.append(sp);
      const tn = el('td'); const a = el('a', null, nombre(B, x.id)); a.href = '#'; a.addEventListener('click', (ev) => { ev.preventDefault(); if (window.CPN_CLIDET) window.CPN_CLIDET.abrir(x.id); }); tn.append(a);
      tr.append(tn, tdr, el('td', 'num', $(x.b)), el('td', 'num', $(x.p)), el('td', 'num', $(x.b + x.p)), el('td', 'num', pct(x.v ? (x.b + x.p) / x.v : null)));
      tb.append(tr);
    });
    t.append(tb); w.append(t); e.append(w);
    if (L.length > n) { const b = el('button', 'hal-mas', 'Ver los ' + F.int(L.length)); b.type = 'button'; b.addEventListener('click', () => { st.todos = true; dash.draw('bonDia'); }); e.append(b); }
    e.append(el('p', 'note', 'Al ' + dCorto(B.actualizado) + '. ' + B.nota));
  });
})();
