/* Admin › Bonificación: bonificación y promoción por mes y por cliente (Willy, 17-dic-2026).
   Datos: bonifmes (bonif_mensual.py) = {meses, clientes: {id: [negocio, propietario, ruta]}, filas: [[iMes, id, bonif, promo, hl, ingreso]]}. */
(function () {
  const F = window.CPN.fmt;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const mc = (m) => MES[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(2, 4);
  const ml = (m) => MESL[Number(m.slice(5, 7)) - 1] + ' ' + m.slice(0, 4);
  const $ = (v) => F.money(v || 0);
  const corto = (v) => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? '$' + Math.round(v / 1e3) + 'k' : '$' + Math.round(v));
  const color = (r) => (window.CPN.routeColor && window.CPN.routeColor[r]) || '#6B7280';
  const st = { mes: 'todos', ruta: '', q: '', todos: false, abierto: null, orden: 'total' };
  const datos = () => { const d = dash.data('bonifmes'); const x = d && d.status === 'ok' ? d.data : null; return Array.isArray(x) ? x[0] : x; };
  const nombre = (B, id) => { const c = B.clientes[id] || ['', '', '']; return window.cpnCli ? window.cpnCli({ clienteId: id, cliente: c[0], prop: c[1] }) : '#' + id + ' · ' + c[0]; };

  function filtrar(B) {
    const im = st.mes === 'todos' ? -1 : B.meses.indexOf(st.mes);
    const q = st.q.trim().toLowerCase();
    return B.filas.filter((f) => {
      if (im >= 0 && f[0] !== im) return false;
      const c = B.clientes[f[1]] || ['', '', ''];
      if (st.ruta && c[2] !== st.ruta) return false;
      if (q && !(f[1].includes(q) || (c[0] + ' ' + c[1]).toLowerCase().includes(q))) return false;
      return true;
    });
  }

  function csv(B, porCli) {
    const filas = [['Cliente', 'Negocio', 'Propietario', 'Ruta', 'Bonificación', 'Promoción', 'Total', 'Hl', 'Por Hl']];
    porCli.forEach((x) => { const c = B.clientes[x.id] || ['', '', '']; filas.push([x.id, c[0], c[1], c[2], x.b.toFixed(2), x.p.toFixed(2), (x.b + x.p).toFixed(2), x.h ? x.h.toFixed(2) : '', x.h ? (x.gh / x.h).toFixed(2) : '']); });
    const txt = '\ufeff' + filas.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Bonificacion y promocion ' + (st.mes === 'todos' ? B.meses[0] + ' a ' + B.meses[B.meses.length - 1] : st.mes) + (st.ruta ? ' ' + st.ruta : '') + '.csv';
    document.body.append(a); a.click(); a.remove();
  }

  dash.draw('bonMes', (e) => {
    e.replaceChildren(); const B = datos();
    if (!B || !B.filas) { e.append(el('p', 'note', 'Aparece después de la corrida de la noche (lee los cierres de Gasto variable).')); return; }

    // filtros
    const fil = el('div', 'filtros');
    const lm = el('label', null, 'Mes'); const sm = el('select', 'sel');
    sm.append(new Option('Todos los meses (' + mc(B.meses[0]) + ' a ' + mc(B.meses[B.meses.length - 1]) + ')', 'todos'));
    B.meses.slice().reverse().forEach((m) => sm.append(new Option(ml(m), m))); sm.value = st.mes;
    sm.addEventListener('change', () => { st.mes = sm.value; st.todos = false; st.abierto = null; dash.draw('bonMes'); }); lm.append(sm);
    const lr = el('label', null, 'Ruta'); const sr = el('select', 'sel'); sr.append(new Option('Todas', ''));
    [...new Set(Object.values(B.clientes).map((c) => c[2]))].sort((a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10)).forEach((r) => sr.append(new Option(r, r))); sr.value = st.ruta;
    sr.addEventListener('change', () => { st.ruta = sr.value; st.todos = false; st.abierto = null; dash.draw('bonMes'); }); lr.append(sr);
    const lq = el('label', 'buscar', 'Cliente'); const iq = el('input', 'sel'); iq.type = 'search'; iq.placeholder = 'Nombre o número'; iq.value = st.q;
    let tmr; iq.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = iq.value; st.todos = false; st.abierto = null; dash.draw('bonMes'); const n = document.querySelector('#bm-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
    iq.id = 'bm-q'; lq.append(iq);
    fil.append(lm, lr, lq); e.append(fil);

    const L = filtrar(B);
    const tb = L.reduce((a, f) => a + (f[2] || 0), 0), tp = L.reduce((a, f) => a + (f[3] || 0), 0);
    const conH = L.filter((f) => f[4] != null); const th = conH.reduce((a, f) => a + f[4], 0), tgH = conH.reduce((a, f) => a + (f[2] || 0) + (f[3] || 0), 0);
    const nCli = new Set(L.map((f) => f[1])).size;

    // totales
    const kv = el('div', 'kv bm-kv');
    [['Bonificación', $(tb), 'bm-b'], ['Promoción', $(tp), 'bm-p'], ['Total', $(tb + tp), null], ['Clientes', F.int(nCli), null], ['Por Hl', th ? $(tgH / th) : '—', null]].forEach(([k, v, c]) => { const d = el('div'); d.append(el('span', c, k), el('b', null, v)); kv.append(d); });
    e.append(kv);
    if (th && conH.length < L.length) e.append(el('p', 'note', 'Por Hl solo con los meses que traen volumen (mar a oct 2026).'));

    // barras por mes (con los filtros de ruta y cliente; un clic elige el mes)
    const st0 = st.mes; st.mes = 'todos'; const LM = filtrar(B); st.mes = st0;
    const pm = B.meses.map(() => [0, 0]); LM.forEach((f) => { pm[f[0]][0] += f[2] || 0; pm[f[0]][1] += f[3] || 0; });
    const mx = Math.max(1, ...pm.map((x) => x[0] + x[1]));
    const gr = el('div', 'bm-graf'); gr.setAttribute('role', 'list');
    B.meses.forEach((m, i) => {
      const b = el('button', 'bm-col' + (st.mes === m ? ' sel' : '')); b.type = 'button'; b.setAttribute('role', 'listitem');
      b.title = ml(m) + ': bonificación ' + $(pm[i][0]) + ' · promoción ' + $(pm[i][1]) + ' · total ' + $(pm[i][0] + pm[i][1]);
      const bar = el('span', 'bm-bar'); const p = el('i', 'bm-ip'); p.style.height = (pm[i][1] / mx * 100) + '%'; const bb = el('i', 'bm-ib'); bb.style.height = (pm[i][0] / mx * 100) + '%'; bar.append(p, bb);
      b.append(el('small', 'bm-v', corto(pm[i][0] + pm[i][1])), bar, el('small', null, mc(m)));
      b.addEventListener('click', () => { st.mes = st.mes === m ? 'todos' : m; st.todos = false; st.abierto = null; dash.draw('bonMes'); });
      gr.append(b);
    });
    const ley = el('p', 'note bm-ley'); ley.append(el('i', 'bm-sq bm-b'), document.createTextNode(' Bonificación  '), el('i', 'bm-sq bm-p'), document.createTextNode(' Promoción · pícale a un mes para verlo solo'));
    e.append(gr, ley);

    // por cliente
    const g = {}; L.forEach((f) => { const x = g[f[1]] || (g[f[1]] = { id: f[1], b: 0, p: 0, h: 0, gh: 0, n: 0 }); x.b += f[2] || 0; x.p += f[3] || 0; if (f[4] != null) { x.h += f[4]; x.gh += (f[2] || 0) + (f[3] || 0); } x.n += 1; });
    const C = Object.values(g); const key = { total: (x) => x.b + x.p, b: (x) => x.b, p: (x) => x.p, hl: (x) => (x.h ? x.gh / x.h : -1) }[st.orden];
    C.sort((a, b) => key(b) - key(a));
    const cab = el('div', 'bm-cab'); cab.append(el('h4', null, (st.mes === 'todos' ? 'Por cliente, ' + mc(B.meses[0]) + ' a ' + mc(B.meses[B.meses.length - 1]) : 'Por cliente, ' + ml(st.mes)) + ' · ' + F.int(C.length)));
    const dl = el('button', 'pg-btn sec', 'Descargar Excel (CSV)'); dl.type = 'button'; dl.addEventListener('click', () => csv(B, C)); cab.append(dl); e.append(cab);
    const w = el('div', 'tabla-scroll'); const t = el('table', 'cpn-t bm-t'); const hr = el('tr');
    [['Cliente', null], ['Ruta', null], ['Bonificación', 'b'], ['Promoción', 'p'], ['Total', 'total'], ['Hl', null], ['Por Hl', 'hl']].forEach(([h, k], i) => {
      const th_ = el('th', i >= 2 ? 'num' : null);
      if (k) { const bt = el('button', 'bm-ord' + (st.orden === k ? ' on' : ''), h + (st.orden === k ? ' ↓' : '')); bt.type = 'button'; bt.addEventListener('click', () => { st.orden = k; dash.draw('bonMes'); }); th_.append(bt); } else th_.textContent = h;
      hr.append(th_);
    });
    t.append(el('thead')); t.tHead.append(hr); const tbd = el('tbody');
    const n = st.todos ? C.length : Math.min(25, C.length);
    C.slice(0, n).forEach((x) => {
      const c = B.clientes[x.id] || ['', '', '']; const tr = el('tr', 'bm-fila' + (st.abierto === x.id ? ' on' : '')); tr.tabIndex = 0;
      const tdr = el('td', null, c[2]); tdr.style.color = color(c[2]); tdr.style.fontWeight = '600';
      tr.append(el('td', null, nombre(B, x.id)), tdr, el('td', 'num', $(x.b)), el('td', 'num', $(x.p)), el('td', 'num bm-tot', $(x.b + x.p)), el('td', 'num', x.h ? F.hl(x.h) : '—'), el('td', 'num', x.h ? $(x.gh / x.h) : '—'));
      const abre = () => { st.abierto = st.abierto === x.id ? null : x.id; dash.draw('bonMes'); };
      tr.addEventListener('click', abre); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') abre(); });
      tbd.append(tr);
      if (st.abierto === x.id) {
        const tr2 = el('tr', 'bm-det'); const td = el('td'); td.colSpan = 7;
        const st0b = st.mes; st.mes = 'todos'; const fm = B.filas.filter((f) => f[1] === x.id).sort((a, b) => b[0] - a[0]); st.mes = st0b;
        const t2 = el('table', 'cpn-t'); const h2 = el('tr'); ['Mes', 'Bonificación', 'Promoción', 'Total', 'Hl', 'Por Hl'].forEach((h, i) => h2.append(el('th', i ? 'num' : null, h))); t2.append(el('thead')); t2.tHead.append(h2);
        const b2 = el('tbody'); fm.forEach((f) => { const tt = (f[2] || 0) + (f[3] || 0); const r = el('tr', B.meses[f[0]] === st.mes ? 'bm-mes-on' : null); r.append(el('td', null, ml(B.meses[f[0]])), el('td', 'num', $(f[2])), el('td', 'num', $(f[3])), el('td', 'num', $(tt)), el('td', 'num', f[4] != null ? F.hl(f[4]) : '—'), el('td', 'num', f[4] ? $(tt / f[4]) : '—')); b2.append(r); });
        const sb = fm.reduce((a, f) => a + (f[2] || 0), 0), sp = fm.reduce((a, f) => a + (f[3] || 0), 0);
        const rt = el('tr', 'bm-sum'); rt.append(el('td', null, 'Total ' + fm.length + (fm.length === 1 ? ' mes' : ' meses')), el('td', 'num', $(sb)), el('td', 'num', $(sp)), el('td', 'num', $(sb + sp)), el('td'), el('td')); b2.append(rt);
        t2.append(b2); td.append(t2); tr2.append(td); tbd.append(tr2);
      }
    });
    if (!C.length) { const tr = el('tr'); const td = el('td', null, 'Ningún cliente con esos filtros.'); td.colSpan = 7; tr.append(td); tbd.append(tr); }
    t.append(tbd); w.append(t); e.append(w);
    if (C.length > n) { const b = el('button', 'hal-mas', 'Ver los ' + F.int(C.length)); b.type = 'button'; b.addEventListener('click', () => { st.todos = true; dash.draw('bonMes'); }); e.append(b); }
    e.append(el('p', 'note', 'Pícale a un cliente para ver su bonificación y promoción mes por mes. ' + (B.nota || '')));
  });
})();
