/* Admin › Contable › Bonificación › "Precios por cliente" (Willy, 17-dic-2026).
   Precio de cada producto para cada cliente con la lista de precios y las listas de descuento de Power Sales
   (bonificación = descuento 1, promoción = descuento 2), su último precio pagado y filtros por lista y por % de bonificación.
   Datos: precios_clientes (precios_clientes.py). Precio con impuestos = lista × (1 − bonif) × (1 − promo) × 1.4674. */
(function () {
  const F = window.CPN.fmt;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const $ = (v) => F.money(v || 0);
  const pct = (v) => (v ? (Math.round(v * 100) / 100).toString().replace(/\.0+$/, '') + '%' : '—');
  const color = (r) => (window.CPN.routeColor && window.CPN.routeColor[r]) || '#6B7280';
  const fc = (s) => { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', ''); };
  const st = { q: '', lista: '', bon: '', ruta: '', cli: null, soloCompra: true, todos: false };
  const datos = () => { const d = dash.data('precios_clientes'); const x = d && d.status === 'ok' ? d.data : null; return Array.isArray(x) ? x[0] : x; };
  const nomLista = (P, id) => (id && id !== '0' && P.listasDesc[id] ? P.listasDesc[id].nombre.replace(/^BASE (DE )?BONI?FICACION /i, '').replace(/\s+/g, ' ').trim() : 'Sin lista de descuento');
  // grupo de bonificación por el nombre de la lista: "PV 11.5 Y 9.5" → [11.5, 9.5], "CUARTO 17" → [17]
  const tiers = (P, id) => { if (!id || id === '0' || !P.listasDesc[id] || !P.listasDesc[id].vigente) return []; const m = (P.listasDesc[id].nombre.match(/\d+(\.\d+)?/g) || []).map(Number).filter((n) => n >= 5 && n <= 30); return m.length ? m : (P.listasDesc[id].canal === 'Centro de consumo' ? [9.5] : []); };
  const nombreCli = (P, id) => { const c = P.clientes[id] || ['']; return window.cpnCli ? window.cpnCli({ clienteId: id, cliente: c[0], prop: c[5] || '' }) : '#' + id + ' · ' + c[0] + (c[5] ? ' · ' + c[5] : ''); };

  function precioDe(P, cid, sku, cajas) {
    const c = P.clientes[cid]; if (!c) return null;
    const lp = (P.listasPrecio[c[2]] || P.listasPrecio['1'] || { items: {} }).items[sku]; if (!lp) return null;
    const L = P.listasDesc[c[3]] && P.listasDesc[c[3]].vigente ? P.listasDesc[c[3]] : null;
    const b = L ? (L.bonif[sku] || 0) : 0;
    const promos = L ? (L.promo[sku] || []) : [];
    const q = cajas || 1;
    const pr = promos.find((p) => q >= p[1] && q <= p[2]) || null;
    const pAny = promos[0] || null;
    const p = pr ? pr[0] : 0;
    const f = P.factorImp || 1.4674;
    return { nombre: lp[0], lista: lp[1] * f, b, p, pAny, final: lp[1] * (1 - b / 100) * (1 - p / 100) * f, sinPromo: lp[1] * (1 - b / 100) * f };
  }

  dash.draw('precioCli', (e) => {
    e.replaceChildren(); const P = datos();
    if (!P || !P.clientes) { e.append(el('p', 'note', 'Aparece después de la corrida de la noche (lee las listas de Power Sales).')); return; }
    const ids = Object.keys(P.clientes);

    // ---------- filtros ----------
    const fil = el('div', 'filtros');
    const lq = el('label', 'buscar', 'Cliente'); const iq = el('input', 'sel'); iq.type = 'search'; iq.placeholder = 'Número, negocio o dueño (p. ej. 1030)'; iq.value = st.q; iq.id = 'pc-q';
    let tmr; iq.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = iq.value; const exacto = P.clientes[iq.value.trim()] ? iq.value.trim() : null; st.cli = exacto; st.todos = false; dash.draw('precioCli'); const n = document.getElementById('pc-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
    lq.append(iq);
    const ll = el('label', null, 'Lista de descuento'); const sl = el('select', 'sel'); sl.append(new Option('Todas', ''));
    const cnt = {}; ids.forEach((id) => { const k = P.clientes[id][3] || '0'; cnt[k] = (cnt[k] || 0) + 1; });
    Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).forEach((k) => sl.append(new Option(nomLista(P, k) + (k !== '0' && P.listasDesc[k] && !P.listasDesc[k].vigente ? ' (vencida)' : '') + ' · ' + cnt[k], k)));
    sl.value = st.lista; sl.addEventListener('change', () => { st.lista = sl.value; st.cli = null; st.todos = false; dash.draw('precioCli'); }); ll.append(sl);
    const lr = el('label', null, 'Ruta'); const sr = el('select', 'sel'); sr.append(new Option('Todas', ''));
    [...new Set(ids.map((id) => P.clientes[id][1]).filter(Boolean))].sort((a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10)).forEach((r) => sr.append(new Option(r, r)));
    sr.value = st.ruta; sr.addEventListener('change', () => { st.ruta = sr.value; st.cli = null; st.todos = false; dash.draw('precioCli'); }); lr.append(sr);
    fil.append(lq, ll, lr); e.append(fil);

    // chips de bonificación
    const allT = {}; ids.forEach((id) => tiers(P, P.clientes[id][3]).forEach((t) => { allT[t] = (allT[t] || 0) + 1; }));
    const chips = el('div', 'pc-chips'); chips.append(el('span', 'pc-chl', 'Grupo de bonificación:'));
    [['', 'Todos']].concat(Object.keys(allT).map(Number).sort((a, b) => b - a).map((t) => [String(t), t + '% · ' + allT[t]])).concat([['0', 'Sin lista · ' + (cnt['0'] || 0)]]).forEach(([k, t]) => {
      const b = el('button', 'pc-chip' + (st.bon === k ? ' on' : ''), t); b.type = 'button'; b.addEventListener('click', () => { st.bon = st.bon === k ? '' : k; st.cli = null; st.todos = false; dash.draw('precioCli'); }); chips.append(b);
    });
    e.append(chips);

    const q = st.q.trim().toLowerCase();
    const L = ids.filter((id) => {
      const c = P.clientes[id];
      if (st.lista && (c[3] || '0') !== st.lista) return false;
      if (st.ruta && c[1] !== st.ruta) return false;
      if (st.bon === '0' && c[3] && c[3] !== '0' && P.listasDesc[c[3]] && P.listasDesc[c[3]].vigente) return false;
      if (st.bon && st.bon !== '0' && !tiers(P, c[3]).includes(Number(st.bon))) return false;
      if (q && !(id.includes(q) || c[0].toLowerCase().includes(q) || String(c[5] || '').toLowerCase().includes(q))) return false;
      return true;
    });

    // ---------- ficha de un cliente ----------
    if (st.cli && P.clientes[st.cli]) { ficha(e, P, st.cli); return; }

    // ---------- lista de clientes ----------
    const vis = L.sort((a, b) => Object.keys((P.ultimo || {})[b] || {}).length - Object.keys((P.ultimo || {})[a] || {}).length);
    e.append(el('p', 'note', F.int(vis.length) + ' clientes. Pícale a uno para ver sus precios producto por producto. Configuración de Power Sales al ' + fc(P.fecha) + '.'));
    if (st.lista && st.lista !== '0' && P.listasDesc[st.lista]) condiciones(e, P, st.lista);
    const w = el('div', 'tabla-scroll'); const t = el('table', 'cpn-t pc-t'); const hr = el('tr');
    ['Cliente', 'Ruta', 'Lista de precios', 'Lista de descuento', 'Bonificación', 'Productos que compra'].forEach((h, i) => hr.append(el('th', i === 5 ? 'num' : null, h)));
    t.append(el('thead')); t.tHead.append(hr); const tb = el('tbody');
    const n = st.todos ? vis.length : Math.min(40, vis.length);
    vis.slice(0, n).forEach((id) => {
      const c = P.clientes[id]; const tr = el('tr', 'pc-fila'); tr.tabIndex = 0;
      const tdr = el('td', null, c[1] || '—'); tdr.style.color = color(c[1]); tdr.style.fontWeight = '600';
      tr.append(el('td', null, nombreCli(P, id)), tdr, el('td', null, (P.listasPrecio[c[2]] || {}).nombre || '—'), el('td', null, nomLista(P, c[3])), el('td', null, tiers(P, c[3]).map((x) => x + '%').join(' / ') || '—'), el('td', 'num', F.int(Object.keys((P.ultimo || {})[id] || {}).length)));
      const abre = () => { st.cli = id; dash.draw('precioCli'); e.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
      tr.addEventListener('click', abre); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') abre(); });
      tb.append(tr);
    });
    if (!vis.length) { const tr = el('tr'); const td = el('td', null, 'Ningún cliente con esos filtros.'); td.colSpan = 6; tr.append(td); tb.append(tr); }
    t.append(tb); w.append(t); e.append(w);
    if (vis.length > n) { const b = el('button', 'hal-mas', 'Ver los ' + F.int(vis.length)); b.type = 'button'; b.addEventListener('click', () => { st.todos = true; dash.draw('precioCli'); }); e.append(b); }
  });

  // condiciones de una lista de descuento (bonificación y promoción por producto)
  function condiciones(e, P, lid) {
    const Ld = P.listasDesc[lid]; const lp = (P.listasPrecio['1'] || { items: {} }).items;
    const det = el('details', 'pc-cond'); det.append(el('summary', null, 'Condiciones de la lista "' + nomLista(P, lid) + '": bonificación y promoción por producto'));
    const w = el('div', 'tabla-scroll'); const t = el('table', 'cpn-t'); const hr = el('tr');
    ['Producto', 'Bonificación', 'Promoción', 'Desde', 'Vigencia', 'Precio lista (general)', 'Precio final'].forEach((h, i) => hr.append(el('th', i >= 1 && i !== 4 ? 'num' : null, h)));
    t.append(el('thead')); t.tHead.append(hr); const tb = el('tbody'); const f = P.factorImp || 1.4674;
    Object.keys(Object.assign({}, Ld.bonif, Ld.promo)).filter((s) => lp[s]).sort((a, b) => lp[a][0].localeCompare(lp[b][0])).forEach((s) => {
      const b = Ld.bonif[s] || 0; const pr = (Ld.promo[s] || [])[0]; const p = pr ? pr[0] : 0;
      const tr = el('tr'); tr.append(el('td', null, lp[s][0]), el('td', 'num', pct(b)), el('td', 'num', pr ? (pr[6] === '%' ? pct(p) : 'ver en Power Sales') : '—'), el('td', 'num', pr && pr[1] > 1 ? pr[1] + ' cajas' : '—'), el('td', null, pr ? 'hasta ' + fc(pr[4]) : ''), el('td', 'num', $(lp[s][1] * f)), el('td', 'num pc-fin', $(lp[s][1] * (1 - b / 100) * (1 - p / 100) * f)));
      tb.append(tr);
    });
    t.append(tb); w.append(t); det.append(w); e.append(det);
  }

  function ficha(e, P, cid, embed) {
    const c = P.clientes[cid]; const U = (P.ultimo || {})[cid] || {};
    if (!embed) { const top = el('div', 'pc-top');
      const back = el('button', 'pg-btn sec', '← Todos los clientes'); back.type = 'button'; back.addEventListener('click', () => { st.cli = null; st.q = ''; dash.draw('precioCli'); });
      top.append(back, el('h4', null, nombreCli(P, cid)));
      e.append(top); }
    const redraw = embed ? () => { e.replaceChildren(); ficha(e, P, cid, true); } : () => dash.draw('precioCli');
    const L = P.listasDesc[c[3]];
    const kv = el('div', 'kv');
    [['Ruta', c[1] || '—'], ['Lista de precios', (P.listasPrecio[c[2]] || {}).nombre || '—'], ['Lista de descuento', nomLista(P, c[3]) + (L && !L.vigente ? ' (vencida)' : '')], ['Bonificación', tiers(P, c[3]).map((x) => x + '%').join(' / ') || 'sin bonificación'], ['Promociones activas', String(L && L.vigente ? Object.keys(L.promo).length : 0)]].forEach(([k, v]) => { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); kv.append(d); });
    e.append(kv);
    const tg = el('label', 'pc-tg'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = st.soloCompra; cb.addEventListener('change', () => { st.soloCompra = cb.checked; redraw(); }); tg.append(cb, document.createTextNode(' Solo lo que ha comprado (' + Object.keys(U).length + ')'));
    e.append(tg);
    const lp = (P.listasPrecio[c[2]] || P.listasPrecio['1'] || { items: {} }).items;
    let skus = Object.keys(lp); if (st.soloCompra && Object.keys(U).length) skus = skus.filter((s) => U[s]).concat(Object.keys(U).filter((s) => !lp[s]));
    skus.sort((a, b) => ((U[b] || [])[2] || 0) - ((U[a] || [])[2] || 0) || String((lp[a] || [''])[0]).localeCompare((lp[b] || [''])[0]));
    const w = el('div', 'tabla-scroll'); const t = el('table', 'cpn-t pc-t'); const hr = el('tr');
    ['Producto', 'Precio lista', 'Bonificación', 'Promoción', 'Precio final por caja', 'Su última compra'].forEach((h, i) => hr.append(el('th', i >= 1 ? 'num' : null, h)));
    t.append(el('thead')); t.tHead.append(hr); const tb = el('tbody'); let nDif = 0;
    skus.forEach((s) => {
      const u = U[s]; const x = precioDe(P, cid, s, u ? u[2] : 1);
      const tr = el('tr');
      if (!x) { tr.append(el('td', null, s + ' (no está en su lista de precios)'), el('td'), el('td'), el('td'), el('td'), el('td', 'num', u ? $(u[1]) + ' · ' + fc(u[0]) : '')); tb.append(tr); return; }
      const promoTxt = x.pAny ? (x.p ? pct(x.p) : pct(x.pAny[0]) + (x.pAny[1] > 1 ? ' desde ' + x.pAny[1] + ' cajas' : '')) + (x.pAny[4] ? ' · hasta ' + fc(x.pAny[4]) : '') : '—';
      let flag = '';
      const reciente = u && u[0] >= new Date(new Date(P.fecha + 'T12:00:00').getTime() - 10 * 864e5).toISOString().slice(0, 10);
      if (u && reciente) { const d = u[1] - x.final; if (Math.abs(d) > Math.max(1, x.final * 0.01)) { flag = d > 0 ? 'pagó más' : 'pagó menos'; nDif++; } }
      const tdf = el('td', 'num pc-fin', $(x.final)); if (x.p) tdf.title = 'Sin promoción: ' + $(x.sinPromo);
      tr.append(el('td', null, x.nombre), el('td', 'num', $(x.lista)), el('td', 'num', pct(x.b)), el('td', 'num', promoTxt), tdf,
        (() => { const td = el('td', 'num', u ? $(u[1]) + ' · ' + fc(u[0]) + ' (' + (Math.round(u[2] * 100) / 100) + ' cj)' : '—'); if (flag) td.append(el('div', 'pc-flag', flag)); return td; })());
      tb.append(tr);
    });
    t.append(tb); w.append(t); e.append(w);
    e.append(el('p', 'note', 'Precios por caja con IEPS e IVA, como los cobra Power Sales: lista × (1 − bonificación) × (1 − promoción) × 1.4674. La promoción aplica si la compra cae en el rango de cajas que configuró Monse. "Su última compra" = precio por caja del ticket más reciente (mes en curso y el anterior); solo se marca diferencia si la compra es de los últimos 10 días, porque las compras más viejas pudieron llevar promos que ya terminaron.' + (nDif ? ' ' + nDif + ' productos con diferencia en una compra de los últimos 10 días: revisar con Monse si falta o sobra una promo en Power Sales.' : '')));
    if (L && L.vigente && !embed) condiciones(e, P, c[3]);
  }
  // (24-dic-2026, Willy) los precios del cliente van en su ficha (CPN_CLIDET)
  window.CPN_PRECIOCLI = { enFicha: (cont, cid) => { const P = datos(); if (!P || !P.clientes || !P.clientes[String(cid)]) return false; ficha(cont, P, String(cid), true); return true; } };
})();
