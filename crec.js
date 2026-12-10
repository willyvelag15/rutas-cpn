/* ¿Qué productos crecen? Botón por botón (Willy, 24-nov-2026):
   Productos -> le picas a uno -> canales -> le picas a un canal -> clientes, contra el mismo mes del año pasado.
   Datos: crecimiento.json (megabase, Hl por cliente y producto).  window.CPN_CREC.render(cont, datos, { rutas }) */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (v) => Math.round(v || 0).toLocaleString('es-MX');
  const n1 = (v) => (Math.round((v || 0) * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pct = (a, b) => (b > 0.0001 ? (a - b) / b : (a > 0 ? null : 0));
  const pctTxt = (a, b) => { const p = pct(a, b); if (p == null) return 'nuevo'; return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(Math.round(p * 100)) + '%'; };
  const tono = (a, b) => (a - b > 0.05 ? 'up' : a - b < -0.05 ? 'down' : '');
  const canalBonito = (s) => s.charAt(0) + s.slice(1).toLowerCase();

  function render(cont, D, opts) {
    opts = opts || {};
    cont.replaceChildren();
    if (!D || !(D.filas || []).length) { cont.append(el('p', 'pp-mia', 'Todavía no hay datos de la megabase para comparar.')); return; }
    const st = cont._crec || (cont._crec = { per: D.default != null ? D.default : D.periodos[0].id, filtro: 'todos', prod: null, canal: null, ruta: null, todos: false });
    const rutasDatos = [...new Set(D.clientes.map((c) => c[1]))].sort((a, b) => a - b);
    const R = opts.rutas && opts.rutas.length ? opts.rutas : rutasDatos;
    const ia = 2 + st.per * 2, ib = ia + 1;   // a = año pasado, b = este año

    const filas = D.filas.filter((f) => { const r = D.clientes[f[0]][1]; return R.includes(r) && (!st.ruta || r === st.ruta); });
    const sumar = (lista, clave) => { const m = new Map(); lista.forEach((f) => { const k = clave(f); const x = m.get(k) || { k, a: 0, b: 0, n: 0 }; x.a += f[ia]; x.b += f[ib]; x.n++; m.set(k, x); }); return [...m.values()].filter((x) => x.a > 0.001 || x.b > 0.001); };
    const filtra = (L) => (st.filtro === 'crecen' ? L.filter((x) => x.b - x.a > 0.05) : st.filtro === 'caen' ? L.filter((x) => x.b - x.a < -0.05) : L);
    const ordena = (L) => L.sort((x, y) => (st.filtro === 'caen' ? (x.b - x.a) - (y.b - y.a) : st.filtro === 'crecen' ? (y.b - y.a) - (x.b - x.a) : y.b - x.b));
    const go = () => render(cont, D, opts);

    // ---- barra: periodo, crecen/caen, ruta ----
    const bar = el('div', 'cr-bar');
    const chips = (lista, actual, on, aria) => { const g = el('div', 'seg seg-sm cr-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', aria); lista.forEach(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(actual === v)); b.addEventListener('click', () => { on(v); go(); }); g.append(b); }); return g; };
    bar.append(chips(D.periodos.map((p) => [p.id, p.etiqueta]), st.per, (v) => { st.per = v; }, 'Periodo'),
      chips([['todos', 'Todos'], ['crecen', 'Crecen'], ['caen', 'Caen']], st.filtro, (v) => { st.filtro = v; st.todos = false; }, 'Filtro'));
    if (R.length > 1) bar.append(chips([[null, 'Todas']].concat(R.map((r) => [r, 'R' + r])), st.ruta, (v) => { st.ruta = v; }, 'Ruta'));
    cont.append(bar, el('p', 'pp-mia', (D.periodos.find((p) => p.id === st.per) || D.periodos[0]).nota + '. Hl de la megabase al ' + D.corte + '.'));

    // ---- migas: Productos › producto › canal ----
    const mig = el('div', 'cr-mig');
    const miga = (t, on) => { const b = el('button', 'cr-miga', t); b.type = 'button'; if (on) b.addEventListener('click', () => { on(); go(); }); else b.disabled = true; mig.append(b); };
    miga('Productos', (st.prod != null) ? () => { st.prod = null; st.canal = null; st.todos = false; } : null);
    if (st.prod != null) { mig.append(el('span', null, '›')); miga(D.productos[st.prod][1], st.canal != null ? () => { st.canal = null; st.todos = false; } : null); }
    if (st.canal != null) { mig.append(el('span', null, '›')); miga(canalBonito(D.canales[st.canal]), null); }
    cont.append(mig);

    const tarjeta = (titulo, sub, a, b, on, extra) => {
      const c = el(on ? 'button' : 'div', 'cr-card ' + tono(b, a)); if (on) { c.type = 'button'; c.addEventListener('click', () => { on(); go(); window.scrollTo({ top: cont.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' }); }); }
      const h = el('div', 'cr-cab'); h.append(el('b', null, titulo), el('span', 'cr-pct', pctTxt(b, a))); c.append(h);
      if (sub) c.append(el('small', 'cr-sub', sub));
      const nums = el('div', 'cr-nums'); nums.append(el('span', null, 'Este año ' + n1(b) + ' Hl'), el('span', null, 'Año pasado ' + n1(a) + ' Hl'), el('span', 'cr-dif', (b - a >= 0 ? '+' : '') + n1(b - a) + ' Hl')); c.append(nums);
      if (extra) c.append(el('small', 'cr-sub', extra));
      return c;
    };
    const grid = el('div', 'cr-grid');

    if (st.prod == null) {
      const L = ordena(filtra(sumar(filas, (f) => f[1])));
      const tot = sumar(filas, () => 0)[0] || { a: 0, b: 0 };
      const res = el('div', 'pr-tiles'); const t = (k, v, s, cls) => { const d = el('div', 'ht' + (cls ? ' ' + cls : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); res.append(d); };
      const all = sumar(filas, (f) => f[1]);
      t('Total', pctTxt(tot.b, tot.a), n1(tot.b) + ' Hl contra ' + n1(tot.a) + ' Hl', tono(tot.b, tot.a) === 'down' ? 'bad' : '');
      t('Productos que crecen', String(all.filter((x) => x.b - x.a > 0.05).length)); t('Productos que caen', String(all.filter((x) => x.b - x.a < -0.05).length), null, 'warn');
      cont.append(res, el('p', 'cr-ayuda', 'Pícale a un producto para ver en qué canal crece o cae.'));
      L.forEach((x) => grid.append(tarjeta(D.productos[x.k][1], 'Clave ' + D.productos[x.k][0], x.a, x.b, () => { st.prod = x.k; st.canal = null; st.todos = false; })));
    } else if (st.canal == null) {
      const F = filas.filter((f) => f[1] === st.prod);
      const L = ordena(filtra(sumar(F, (f) => D.clientes[f[0]][4])));
      cont.append(el('p', 'cr-ayuda', 'Pícale a un canal para ver los clientes.'));
      L.forEach((x) => { const cl = F.filter((f) => D.clientes[f[0]][4] === x.k); const caen = cl.filter((f) => f[ib] - f[ia] < -0.05).length; const dej = cl.filter((f) => f[ia] > 0.001 && f[ib] <= 0.001).length;
        grid.append(tarjeta(canalBonito(D.canales[x.k]), cl.length + ' clientes', x.a, x.b, () => { st.canal = x.k; st.todos = false; }, caen + ' bajaron' + (dej ? ' · ' + dej + ' ya no lo compran' : ''))); });
    } else {
      const lxc = D.productos[st.prod][2] || 0;
      const F = filas.filter((f) => f[1] === st.prod && D.clientes[f[0]][4] === st.canal);
      let L = filtra(sumar(F, (f) => f[0])).sort((x, y) => (st.filtro === 'crecen' ? (y.b - y.a) - (x.b - x.a) : (x.b - x.a) - (y.b - y.a)));
      const total = L.length; if (!st.todos) L = L.slice(0, 60);
      cont.append(el('p', 'cr-ayuda', total + ' clientes, primero los que más bajaron.'));
      L.forEach((x) => { const c = D.clientes[x.k]; const cajas = lxc ? ' · ≈ ' + n0(x.b * 100 / lxc) + ' cajas (antes ' + n0(x.a * 100 / lxc) + ')' : '';
        const tag = x.a > 0.001 && x.b <= 0.001 ? 'Ya no lo compra' : x.a <= 0.001 ? 'Cliente nuevo en este producto' : '';
        grid.append(tarjeta('#' + c[0] + ' · ' + (c[2] || '—') + (c[3] && c[3] !== c[2] ? ' · ' + c[3] : ''), 'Ruta ' + c[1] + cajas, x.a, x.b, null, tag)); });
      if (total > L.length) { const b = el('button', 'pr-add', 'Ver los ' + total + ' clientes'); b.type = 'button'; b.addEventListener('click', () => { st.todos = true; go(); }); cont.append(grid, b); return; }
    }
    if (!grid.children.length) grid.append(el('p', 'pp-mia', 'Nada con este filtro.'));
    cont.append(grid);
  }

  // Conciliación Power Sales contra megabase (Willy, 24-nov-2026: "todo tiene que cuadrar")
  function concil(e, D) {
    e.replaceChildren(); const C = D && D.concil;
    if (!C) { e.append(el('p', 'pp-mia', 'Por ahora no se concilia contra la megabase: desde que la Ruta 5 entró a Power Sales, todo el mes sale de Power Sales (las 8 rutas). La megabase solo se usa para la historia (meses cerrados y el año pasado).')); return; }
    const dif = C.psComun - C.mbComun; const pct = C.mbComun ? dif / C.mbComun : 0;
    const res = el('div', 'pr-tiles'); const t = (k, v, s, cls) => { const d = el('div', 'ht' + (cls ? ' ' + cls : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); res.append(d); };
    t('Megabase', n1(C.mbComun) + ' Hl', 'rutas que están en Power Sales'); t('Power Sales', n1(C.psComun) + ' Hl', 'del 1 al ' + C.corte.slice(8) + ' (hay datos hasta el ' + C.ultimoPS.slice(8) + ')');
    t('Diferencia', (dif >= 0 ? '+' : '') + n1(dif) + ' Hl', (Math.round(pct * 1000) / 10) + '%', Math.abs(pct) > 0.01 ? 'bad' : '');
    t('Total megabase', n1(C.mbTotal) + ' Hl', 'con la Ruta 5 (no está en Power Sales)');
    e.append(el('p', 'pp-mia', C.nota), res);
    const tb = el('table', 'cpn-t'); const h = el('tr'); ['Ruta', 'Megabase', 'Power Sales', 'Diferencia', ''].forEach((x, i) => h.append(el('th', i && i < 4 ? 'num' : null, x))); tb.append(el('thead')); tb.tHead.append(h);
    const b = el('tbody'); C.porRuta.forEach((r) => { const tr = el('tr'); const p = r[1] ? r[3] / r[1] : 0; const est = r[0] === 5 ? 'no está en Power Sales' : Math.abs(p) <= 0.01 ? '✓ cuadra' : '⚠ revisar'; tr.append(el('td', null, 'Ruta ' + r[0]), el('td', 'num', n1(r[1])), el('td', 'num', n1(r[2])), el('td', 'num', (r[3] >= 0 ? '+' : '') + n1(r[3])), el('td', Math.abs(p) > 0.01 && r[0] !== 5 ? 'bad' : '', est)); b.append(tr); });
    tb.append(b); const w = el('div', 'tblwrap'); w.append(tb); e.append(w);
    if ((C.porCliente || []).length) {
      const d = el('details'); d.append(el('summary', null, 'Clientes que no cuadran (' + C.porCliente.length + ')'));
      const t2 = el('table', 'cpn-t'); const h2 = el('tr'); ['Cliente', 'Ruta', 'Megabase', 'Power Sales', 'Diferencia'].forEach((x, i) => h2.append(el('th', i > 1 ? 'num' : null, x))); t2.append(el('thead')); t2.tHead.append(h2);
      const b2 = el('tbody'); C.porCliente.forEach((r) => { const tr = el('tr'); tr.append(el('td', null, '#' + r[0] + ' · ' + r[2] + (r[3] && r[3] !== r[2] ? ' · ' + r[3] : '')), el('td', null, 'R' + r[1]), el('td', 'num', n1(r[4])), el('td', 'num', n1(r[5])), el('td', 'num', (r[6] >= 0 ? '+' : '') + n1(r[6]))); b2.append(tr); });
      t2.append(b2); const w2 = el('div', 'tblwrap'); w2.append(t2); d.append(w2); e.append(d);
    }
  }

  /* Crecimiento por marca (Willy, 10-dic-2026). Agrupa los productos de crecimiento.json por marca, igual que el pastel de cartera.
     Logotipos: archivos oficiales que da Willy en logos/<archivo>; mientras no haya, sale un círculo con el color de la marca. */
  const MARCAS_RE = [[/^(XX|DOS EQUIS)/i, 'XX Lager'], [/^TECATE/i, 'Tecate'], [/^CARTA BLANCA/i, 'Carta Blanca'], [/^INDIO/i, 'Indio'], [/^SOL\b/i, 'Sol'],
    [/^HEINEKEN/i, 'Heineken'], [/^AMSTEL/i, 'Amstel Ultra'], [/^MILLER/i, 'Miller'], [/^SUPERIOR/i, 'Superior'], [/^BOHEMIA/i, 'Bohemia'],
    [/^COORS/i, 'Coors'], [/^NOCHE BUENA/i, 'Noche Buena'], [/^STRONGBOW/i, 'Strongbow'], [/^KLOSTER/i, 'Kloster'], [/^LAGUNITAS/i, 'Lagunitas']];
  const marcaDe = (p) => { if (/SIN DETALLE/i.test(p || '')) return 'Sin detalle'; const x = MARCAS_RE.find(([r]) => r.test(String(p || '').trim())); return x ? x[1] : 'Otras'; };
  // Presentación (Willy, 10-dic-2026): caguama, media y cuartito retornables, lata, y lo demás no retornable
  const PRES = { 'Caguama ret.': ['CAG', '#8A5A12'], 'Media ret.': ['MED', '#2C6FB3'], 'Cuartito ret.': ['CTO', '#C99A06'], 'Lata': ['LATA', '#6B7280'], 'Botella no retornable': ['NR', '#7C5CDB'], 'Sin detalle': ['—', '#9AA0A6'] };
  const presDe = (p) => { const n = String(p || '').toUpperCase();
    if (/SIN DETALLE/.test(n)) return 'Sin detalle';
    if (/\bLAT|LATA|LOOSE|SLEEK/.test(n)) return 'Lata';
    if (/\b(NR|BNR)\b|CAGUUAMITA|QUITAPON/.test(n)) return 'Botella no retornable';
    if (/1\.18|32 ?OZ/.test(n)) return 'Caguama ret.';
    if (/190 ?ML/.test(n)) return 'Cuartito ret.';
    if (/325 ?ML|\b20\/2\b|\b24\/2\b/.test(n)) return 'Media ret.';
    return 'Botella no retornable'; };
  const pctTxt2 = (b, a) => { if (a < 10 && a < b * 0.1) return 'nuevo'; const p = pct(b, a); if (p == null) return 'nuevo'; const v = Math.round(p * 1000) / 10; return (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + Math.abs(v).toLocaleString('es-MX') + '%'; };
  const LOGOS = window.CPN_LOGOS || {};   // { 'XX Lager': 'logos/xx-lager.png', ... }
  function logo(m, vista) {
    const d = el('div', 'mb-logo');
    if (vista === 'pres' || m === 'Sin detalle') { const P = PRES[m] || ['—', '#888']; d.textContent = P[0]; d.style.background = P[1]; d.style.fontSize = P[0].length > 3 ? '12px' : '15px'; return d; } const col = (window.CPN && window.CPN.brandColor && window.CPN.brandColor[m]) || '#888';
    if (LOGOS[m]) { const i = document.createElement('img'); i.src = LOGOS[m]; i.alt = m; i.loading = 'lazy'; i.onerror = () => { d.replaceChildren(m.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()); d.style.background = col; }; d.append(i); }
    else { d.textContent = m.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); d.style.background = col; }
    return d;
  }
  // Formato como la lámina de Cervecería (Willy, 10-dic-2026): marcas en línea, logo arriba, Vol y Vs año pasado abajo.
  const GRUPOS = [['XX Lager', 'logos/xx-lager.png'], ['Tecate', 'logos/tecate.png'], ['Superior / Carta Blanca', ['logos/superior.png', 'logos/carta-blanca.png']], ['Indio', 'logos/indio.png'],
    ['Tecate Light', 'logos/tecate-light.png'], ['Amstel Ultra', 'logos/amstel-ultra.png'], ['Heineken', 'logos/heineken.png'], ['Sol', 'logos/sol.png'], ['Miller', 'logos/miller.png'], ['Strongbow', 'logos/strongbow.png'], ['Otras', null]];
  const grupoDe = (p) => { const n = String(p || '').toUpperCase(); if (/SIN DETALLE/.test(n)) return 'Sin detalle';
    if (/^TECATE LIGHT/.test(n)) return 'Tecate Light'; if (/^(SUPERIOR|CARTA BLANCA)/.test(n)) return 'Superior / Carta Blanca';
    const m = marcaDe(p); return GRUPOS.some((g) => g[0] === m) ? m : 'Otras'; };
  const PRES_ORD = ['Cuartito ret.', 'Caguama ret.', 'Media ret.', 'Lata', 'Botella no retornable'];
  const ICON = { 'Cuartito ret.': '<svg viewBox="0 0 40 60"><path d="M17 6h6v10c4 3 5 6 5 10v28H12V26c0-4 1-7 5-10z"/></svg>',
    'Caguama ret.': '<svg viewBox="0 0 40 60"><path d="M17 2h6v12c6 4 8 8 8 13v31H9V27c0-5 2-9 8-13z"/></svg>',
    'Media ret.': '<svg viewBox="0 0 40 60"><path d="M17 4h6v11c5 3 6 7 6 11v30H11V26c0-4 1-8 6-11z"/></svg>',
    'Lata': '<svg viewBox="0 0 40 60"><path d="M12 10h16l2 4v34l-2 4H12l-2-4V14z"/></svg>',
    'Botella no retornable': '<svg viewBox="0 0 40 60"><path d="M18 5h4v12c4 3 5 6 5 10v27H13V27c0-4 1-7 5-10z"/><path d="M8 50L32 18" stroke-width="3"/></svg>' };
  function marcas(cont, D) {
    cont.replaceChildren();
    if (!D || !(D.filas || []).length) { cont.append(el('p', 'pp-mia', 'Todavía no hay datos de la megabase para comparar.')); return; }
    const st = cont._mb || (cont._mb = { per: D.default != null ? D.default : D.periodos[0].id, ruta: null, abierta: null, vista: 'marca' });
    const ia = 2 + st.per * 2, ib = ia + 1; const go = () => marcas(cont, D);
    const rutas = [...new Set(D.clientes.map((c) => c[1]))].filter((r) => r !== 12).sort((a, b) => a - b);
    const filas = D.filas.filter((f) => !st.ruta || D.clientes[f[0]][1] === st.ruta);
    const bar = el('div', 'cr-bar');
    const chips = (lista, actual, on, aria) => { const g = el('div', 'seg seg-sm cr-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', aria); lista.forEach(([v, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(actual === v)); b.addEventListener('click', () => { on(v); go(); }); g.append(b); }); return g; };
    bar.append(chips([['marca', 'Por marca'], ['pres', 'Por presentación']], st.vista, (v) => { st.vista = v; st.abierta = null; }, 'Ver por'),
      chips(D.periodos.map((p) => [p.id, p.etiqueta]), st.per, (v) => { st.per = v; st.abierta = null; }, 'Periodo'),
      chips([[null, 'Todas']].concat(rutas.map((r) => [r, 'R' + r])), st.ruta, (v) => { st.ruta = v; st.abierta = null; }, 'Ruta'));
    const per = D.periodos.find((p) => p.id === st.per) || D.periodos[0];
    cont.append(bar, el('p', 'pp-mia', per.nota + '. Meses cerrados de la megabase al ' + (D.corteMegabase || '') + (D.cortePS ? '; diciembre de Power Sales al ' + D.cortePS : '') + '.'));
    const grp = st.vista === 'pres' ? presDe : grupoDe; const M = new Map();
    filas.forEach((f) => { const m = grp(D.productos[f[1]][1]); const x = M.get(m) || { m, a: 0, b: 0, prod: new Map() }; x.a += f[ia]; x.b += f[ib];
      const p = x.prod.get(f[1]) || { k: f[1], a: 0, b: 0 }; p.a += f[ia]; p.b += f[ib]; x.prod.set(f[1], p); M.set(m, x); });
    const orden = st.vista === 'pres' ? PRES_ORD : GRUPOS.map((g) => g[0]);
    const L = orden.map((k) => M.get(k)).filter((x) => x && (x.a > 0.05 || x.b > 0.05));
    const sd = M.get('Sin detalle');
    const ta = [...M.values()].reduce((s, x) => s + x.a, 0), tb = [...M.values()].reduce((s, x) => s + x.b, 0);
    const vsTxt = 'Vs ' + (st.per === 1 ? 'nov 25' : st.per === 0 ? 'dic 25' : '2025');
    const wrap = el('div', 'mh-wrap'); const t = el('table', 'mh'); const tr1 = el('tr'), tr2 = el('tr'), tr3 = el('tr'), tr4 = el('tr');
    const celda = (x, cab) => {
      const c1 = el('th', 'mh-cab' + (st.abierta === (x && x.m) ? ' on' : '')); c1.append(cab);
      const v = (cls, txt) => el('td', cls, txt);
      const p = x ? pctTxt2(x.b, x.a) : ''; const tn = x ? (x.b - x.a > 0.05 ? 'up' : x.b - x.a < -0.05 ? 'down' : '') : '';
      tr1.append(c1); tr2.append(v('mh-vol', x ? n0(x.b) : n0(tb))); tr3.append(v('mh-pct ' + tn, p.replace('▲ ', '+').replace('▼ ', '−')));
      tr4.append(v('mh-sm', x ? (x.b - x.a >= 0 ? '+' : '−') + n0(Math.abs(x.b - x.a)) + ' Hl' : ''));
      if (x) [c1].forEach((c) => { c.tabIndex = 0; c.setAttribute('role', 'button'); c.title = 'Ver productos de ' + x.m; c.addEventListener('click', () => { st.abierta = st.abierta === x.m ? null : x.m; go(); }); });
    };
    // columna total
    tr2.replaceChildren(el('th', 'mh-lab', 'Vol (Hl)')); tr3.replaceChildren(el('th', 'mh-lab', vsTxt)); tr4.replaceChildren(el('th', 'mh-lab mh-sm', 'Diferencia'));
    const ct = el('th', 'mh-cab mh-tot'); ct.append(el('b', null, 'Total')); tr1.replaceChildren(el('th', 'mh-lab'), ct);
    const tt = tb - ta; tr2.append(el('td', 'mh-vol mh-tot', n0(tb))); tr3.append(el('td', 'mh-pct mh-tot ' + (tt > 0.05 ? 'up' : tt < -0.05 ? 'down' : ''), pctTxt2(tb, ta).replace('▲ ', '+').replace('▼ ', '−'))); tr4.append(el('td', 'mh-sm mh-tot', (tt >= 0 ? '+' : '−') + n0(Math.abs(tt)) + ' Hl'));
    L.forEach((x) => {
      const cab = el('div', 'mh-logo');
      if (st.vista === 'pres') { const P = PRES[x.m] || ['', '#888']; const i = el('span', 'mh-ico'); i.innerHTML = ICON[x.m] || ''; i.style.color = P[1]; cab.append(i, el('span', 'mh-nom', x.m)); }
      else { const g = GRUPOS.find((z) => z[0] === x.m); const src = (window.CPN_LOGOS && window.CPN_LOGOS[x.m]) || (g && g[1]);
        const txt = () => { cab.replaceChildren(); cab.classList.remove('img'); const b = el('span', 'mh-txt', x.m); b.style.color = (window.CPN && window.CPN.brandColor && window.CPN.brandColor[x.m]) || 'inherit'; cab.append(b); };
        if (src) { const L2 = [].concat(src); const box = el('div', 'mh-imgs' + (L2.length > 1 ? ' dos' : '')); L2.forEach((u) => { const im = document.createElement('img'); im.src = u + '?v=2'; im.alt = x.m; im.loading = 'lazy'; im.onerror = txt; box.append(im); }); cab.append(box); cab.classList.add('img'); }
        else txt(); }
      celda(x, cab);
    });
    t.append(tr1, tr2, tr3, tr4); wrap.append(t); cont.append(wrap);
    cont.append(el('p', 'cr-ayuda', 'Pícale a una ' + (st.vista === 'pres' ? 'presentación' : 'marca') + ' para ver sus productos.'));
    const x = st.abierta && M.get(st.abierta);
    if (x) {
      const det = el('div', 'tblwrap'); const tbl = el('table', 'cpn-t'); const h = el('tr'); [x.m + ' · producto', 'Este año', 'Año pasado', 'Diferencia', 'Var.'].forEach((c, i) => h.append(el('th', i ? 'num' : null, c))); tbl.append(el('thead')); tbl.tHead.append(h);
      const bo = el('tbody'); [...x.prod.values()].filter((p) => p.a > 0.05 || p.b > 0.05).sort((p, q) => q.b - p.b).forEach((p) => { const r = el('tr'); r.append(el('td', null, D.productos[p.k][1]), el('td', 'num', n1(p.b)), el('td', 'num', n1(p.a)), el('td', 'num ' + (p.b - p.a < -0.05 ? 'bad' : ''), (p.b - p.a >= 0 ? '+' : '') + n1(p.b - p.a)), el('td', 'num', pctTxt2(p.b, p.a))); bo.append(r); });
      tbl.append(bo); det.append(tbl); cont.append(det);
    }
    if (sd && (sd.a > 0.05 || sd.b > 0.05)) cont.append(el('p', 'pp-mia', 'Ajuste de la megabase sin producto: ' + n1(sd.b) + ' Hl este año (' + n1(sd.a) + ' el año pasado). Está en el total, pero no se puede asignar a una marca ni presentación.'));
  }

  window.CPN_CREC = { render, concil, marcas };
  // Página del admin: sección Productos
  if (window.dash && window.dash.draw) {
    window.dash.draw('concilPSMB', (e) => { const d = window.dash.data('crecimiento'); concil(e, d && d.status === 'ok' ? (Array.isArray(d.data) ? d.data[0] : d.data) : null); });
    window.dash.draw('crecMarcas', (e) => { const d = window.dash.data('crecimiento'); marcas(e, d && d.status === 'ok' ? (Array.isArray(d.data) ? d.data[0] : d.data) : null); });
    window.dash.draw('crecimiento', (e) => { const d = window.dash.data('crecimiento'); render(e, d && d.status === 'ok' ? (Array.isArray(d.data) ? d.data[0] : d.data) : null, {}); });
  }
})();
