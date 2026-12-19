/* CONCILIACIÓN › GASTO VARIABLE (Willy, 18-dic-2026)
   Mes por mes: corte de Monse → cálculo de Angélica (anticipo y complemento) → facturas CPN → viajes × margen comercial → Power Sales.
   Regla de Heineken: pago = promociones + máx(0, bonificaciones − margen comercial).
   Datos: dataset "gvconc" (03 Scripts/gv_conciliacion.py, cada noche). Solo admin. */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const $0 = (x) => (x == null ? '—' : (x < 0 ? '−$' : '$') + Math.abs(Math.round(x)).toLocaleString('es-MX'));
  const sg = (x) => (x == null ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + '$' + Math.abs(Math.round(x)).toLocaleString('es-MX'));
  const n0 = (x) => (x == null ? '—' : Math.round(x).toLocaleString('es-MX'));
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fc = (f) => { if (!f) return 'pendiente'; const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); return d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const EST = { verde: ['Cuadra', 'cn-v'], naranja: ['Falta un paso', 'cn-n'], rojo: ['Diferencia', 'cn-r'], gris: ['Sin datos', 'gv-g'] };
  const st = { mes: null, vista: 'mes', filtro: null, psRuta: '', ps3b: true, verViajes: false, correo: null };

  if (!document.getElementById('gv-css')) {
    const s = el('style'); s.id = 'gv-css';
    s.textContent = `
.gv-meses{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}.gv-meses::-webkit-scrollbar{display:none}
.gv-meses button{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:58px;padding:7px 8px;border:1px solid var(--color-border-line);border-radius:10px;background:transparent;color:var(--color-fg);font:inherit;font-size:13px;cursor:pointer}
.gv-meses button[aria-pressed="true"]{background:var(--color-fg);color:var(--color-panel);border-color:var(--color-fg)}
.gv-meses button i{width:8px;height:8px;border-radius:50%}
.gv-meses .anio{font-weight:600}
.gv-g{background:var(--color-fg-muted);opacity:.45}
i.cn-v{background:var(--color-ok)}i.cn-n{background:var(--color-warn)}i.cn-r{background:var(--color-bad)}
.gv-tit{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:6px 0 0}.gv-tit h3{margin:0;font-size:22px}
.gv-badge{font-size:12px;padding:3px 9px;border-radius:999px;border:1px solid var(--color-border-line);color:var(--color-fg-muted)}
.gv-k{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:4px 12px;padding:12px 0;border-bottom:1px solid var(--color-border-line);align-items:start}
.gv-k>i{width:12px;height:12px;border-radius:50%;margin-top:4px}.gv-k b{font-weight:600}.gv-k p{grid-column:2;margin:0;font-size:13.5px;color:var(--color-fg-muted);line-height:1.45}
.gv-k .gv-m{text-align:right;font-weight:600;white-space:nowrap}.gv-k.r .gv-m{color:var(--color-bad)}.gv-k.n .gv-m{color:var(--color-warn)}
.gv-cas{display:grid;gap:7px;margin:10px 0 4px}.gv-cas>div{display:grid;grid-template-columns:minmax(120px,190px) minmax(0,1fr) 110px;gap:10px;align-items:center;font-size:13.5px}
.gv-cas .bar{height:16px;border-radius:4px;background:color-mix(in srgb,var(--color-fg) 7%,transparent);position:relative;overflow:hidden}
.gv-cas .bar i{position:absolute;top:0;bottom:0;border-radius:4px}.gv-cas .v{text-align:right;font-variant-numeric:tabular-nums}
.gv-cas .tot{font-weight:600}
.gv-lin{display:flex;flex-wrap:wrap;gap:0;margin:8px 0}.gv-lin div{flex:1 1 130px;min-width:120px;padding:10px 12px 10px 0;border-top:3px solid var(--color-ok);margin-right:6px}
.gv-lin div.no{border-top-color:var(--color-border-line);color:var(--color-fg-muted)}.gv-lin div.mal{border-top-color:var(--color-bad)}
.gv-lin b{display:block;font-size:13px}.gv-lin small{font-size:12px;color:var(--color-fg-muted)}
.gv-corr{white-space:pre-wrap;font:13px/1.5 ui-monospace,Menlo,monospace;background:color-mix(in srgb,var(--color-fg) 5%,transparent);padding:12px;border-radius:8px;margin:8px 0;max-width:80ch}
.gv-fil{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.gv-mut{color:var(--color-fg-muted)}
@media (max-width:760px){.gv-cas>div{grid-template-columns:110px minmax(0,1fr) 92px;font-size:12.5px}.gv-k{grid-template-columns:16px minmax(0,1fr)}.gv-k .gv-m{grid-column:2;text-align:left}}`;
    document.head.append(s);
  }

  function datos() { const d = window.dash && window.dash.data('gvconc'); if (!d || d.status !== 'ok') return null; return Array.isArray(d.data) ? d.data[0] : d.data; }
  function kpis(host, L) {
    const g = el('dl', 'cn-kpi');
    L.filter(Boolean).forEach(([t, v, sm, tono]) => { const d = el('div', tono ? 'k-' + tono : null); d.append(el('dt', null, t), el('dd', null, v), el('p', null, sm || '')); g.append(d); });
    host.append(g);
  }
  function tabla(cab, filas) {
    const t = el('table', 'cn-tab'); const th = el('thead'); const tr = el('tr');
    cab.forEach(([c, cls]) => tr.append(el('th', cls || null, c))); th.append(tr); t.append(th);
    const tb = el('tbody');
    filas.forEach((f) => { const r = el('tr', f.cls || null); f.celdas.forEach((c, i) => { const td = el('td', (cab[i] || [])[1] || null); if (c instanceof Node) td.append(c); else td.textContent = c; r.append(td); }); tb.append(r); });
    t.append(tb); const w = el('div', 'cn-wrap'); w.append(t); return w;
  }
  const btn = (t, f, cls) => { const b = el('button', 'pg-btn ' + (cls || 'sec'), t); b.type = 'button'; b.addEventListener('click', f); return b; };
  const dot = (e) => el('i', (EST[e] || EST.gris)[1]);

  function selectorMes(host, G, rep) {
    const w = el('div', 'gv-meses');
    const a = el('button', 'anio'); a.type = 'button'; a.setAttribute('aria-pressed', String(st.vista === 'anio')); a.append(el('span', null, 'Año')); a.append(el('small', null, String(new Date().getFullYear())));
    a.addEventListener('click', () => { st.vista = 'anio'; rep(); }); w.append(a);
    G.meses.forEach((m) => {
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(st.vista === 'mes' && st.mes === m.mes)); b.title = m.nombre + ' · ' + m.estado;
      b.append(el('span', null, MES[Number(m.mes.slice(5, 7)) - 1]), dot(m.semaforo));
      b.addEventListener('click', () => { st.vista = 'mes'; st.mes = m.mes; st.filtro = null; st.correo = null; rep(); }); w.append(b);
    });
    host.append(w);
  }

  function cascada(host, K) {
    const neta = Math.max(0, K.bonif - K.mcHei);
    const mx = Math.max(1, K.bonif, K.promo + neta, K.facturado, K.mcHei);
    const fila = (t, v, color, cls, left) => { const d = el('div', cls || null); const bar = el('div', 'bar'); const i = el('i'); i.style.background = color; i.style.left = ((left || 0) / mx * 100) + '%'; i.style.width = (Math.abs(v) / mx * 100) + '%'; bar.append(i); d.append(el('span', null, t), bar, el('span', 'v', $0(v))); return d; };
    const w = el('div', 'gv-cas');
    w.append(fila('Bonificaciones', K.bonif, '#3b78c9'));
    w.append(fila('− Margen comercial', -K.mcHei, '#C0392B'));
    w.append(fila('= Bonificación que paga', neta, '#3b78c9', 'tot'));
    w.append(fila('+ Promociones', K.promo, '#1F9D57', null, neta));
    w.append(fila('= Debió pagar', K.debido || 0, 'var(--color-fg)', 'tot'));
    w.append(fila('Se facturó', K.facturado, Math.abs((K.dif || 0)) <= 5 ? '#1F9D57' : (K.dif || 0) < 0 ? '#C0392B' : '#E08A1E', 'tot'));
    host.append(w);
  }

  function vistaMes(host, G, M) {
    const K = M.kpi;
    const t = el('div', 'gv-tit'); t.append(el('h3', null, M.nombre), el('span', 'gv-badge', M.estado)); host.append(t);
    const difTono = K.dif == null ? null : Math.abs(K.dif) <= 5 ? null : K.dif < 0 ? 'bad' : 'warn';
    const mcRecl = (M.reclamos || []).filter((r) => /^Pago: margen/.test(r.concepto)).reduce((a, r) => a + r.monto, 0);
    const difKpi = (M.estado === 'cerrado' && mcRecl > 5)
      ? ['Por reclamar a Heineken', sg((K.dif || 0) - mcRecl), Math.abs(K.dif || 0) <= 5 ? 'con sus números el pago cuadra, pero descontó ' + $0(mcRecl) + ' de margen de más' : 'pagó de menos ' + $0(-(K.dif || 0)) + ' + margen de más ' + $0(mcRecl), 'bad']
      : null;
    kpis(host, [
      difKpi ? difKpi : M.estado !== 'cerrado' ? ['Diferencia (facturado − debido)', 'En proceso', M.proyeccion ? 'complemento esperado ' + sg(M.proyeccion.complemento) : 'se revisa con el complemento', 'warn'] : ['Diferencia (facturado − debido)', K.dif == null ? 'Pendiente' : Math.abs(K.dif) <= 5 ? 'Cuadra' : sg(K.dif), K.dif == null ? 'falta el cálculo de Angélica' : Math.abs(K.dif) <= 5 ? 'se cobró lo que tocaba' : K.dif < 0 ? 'Heineken pagó de menos' : 'Heineken pagó de más', difTono],
      ['Debió pagar Heineken', K.debido == null ? (M.proyeccion ? '≈ ' + $0(M.proyeccion.debido) : '—') : $0(K.debido), K.debido == null ? 'estimado con el cierre de Monse' : 'promociones + bonificación arriba del margen'],
      ['Se facturó', $0(K.facturado), 'anticipo + complemento'],
      ['Gasto del corte de Monse', $0(K.gastoMonse), 'Heineken reconoce ' + $0(K.gastoHei)],
    ]);
    kpis(host, [
      ['Margen comercial que descontó', $0(K.mcHei), 'viajes del cierre × nota de precios: ' + $0(K.mcViajes), mcRecl > 5 ? 'bad' : null],
      ['Bonificaciones', $0(K.bonif), 'corte de Monse: ' + $0(K.bonifMonse)],
      ['Promociones', $0(K.promo), 'corte de Monse: ' + $0(K.promoMonse)],
      ['Pidió facturar Angélica', $0(K.pidio), ''],
    ]);
    if (K.debido != null) { host.append(el('h4', 'cn-h', 'Cómo se llega al pago')); cascada(host, K); }
    else if (M.proyeccion) { const P = M.proyeccion; host.append(el('h4', 'cn-h', 'Cómo se llegaría al pago (estimado)')); cascada(host, { bonif: P.bonif, mcHei: P.mc, promo: P.promo, debido: P.debido, facturado: P.facturado, dif: P.facturado - P.debido }); }
    if (M.proyeccion) {
      const P = M.proyeccion;
      host.append(el('h4', 'cn-h', 'Lo que viene en el complemento'));
      host.append(el('p', 'note', 'Con el cierre de Monse (bonificaciones ' + $0(P.bonif) + ', promociones ' + $0(P.promo) + ') y ' + $0(P.mc) + ' de margen comercial' + (P.viajesCompletos ? '' : ' (faltan viajes del mes: cada viaje que falte lo sube)') + ', el mes completo daría ' + $0(P.debido) + '. Ya se facturaron ' + $0(P.facturado) + ' → complemento esperado ' + sg(P.complemento) + '.'));
    }

    // candados
    const C = M.candados; const cnt = { rojo: 0, naranja: 0, verde: 0 }; C.forEach((k) => { if (cnt[k.estado] != null) cnt[k.estado]++; });
    host.append(el('h4', 'cn-h', 'Candados del mes'));
    const sem = el('div', 'cn-sem');
    ['rojo', 'naranja', 'verde'].forEach((k) => { const b = el('button', 'cn-t ' + EST[k][1]); b.type = 'button'; b.setAttribute('aria-pressed', String(st.filtro === k)); const c = el('span'); c.append(el('span', 'cn-dot ' + EST[k][1], ''), document.createTextNode(EST[k][0])); b.append(c, el('b', null, String(cnt[k]))); b.addEventListener('click', () => { st.filtro = st.filtro === k ? null : k; rep(); }); sem.append(b); });
    host.append(sem);
    const lst = el('div');
    C.filter((k) => !st.filtro || k.estado === st.filtro).forEach((k) => {
      const r = el('div', 'gv-k ' + (k.estado === 'rojo' ? 'r' : k.estado === 'naranja' ? 'n' : ''));
      r.append(dot(k.estado), el('b', null, k.id + '. ' + k.titulo), el('span', 'gv-m', k.monto == null ? '' : sg(k.monto)), el('p', null, k.detalle));
      lst.append(r);
    });
    host.append(lst);

    // línea de tiempo
    host.append(el('h4', 'cn-h', 'Cómo va el mes'));
    const ln = el('div', 'gv-lin');
    M.linea.forEach((p) => { const d = el('div', p.fecha ? (p.ok ? '' : 'mal') : 'no'); d.append(el('b', null, p.paso), el('small', null, fc(p.fecha) + (p.monto != null ? ' · ' + $0(p.monto) : '') + (p.nota ? ' · ' + p.nota : ''))); ln.append(d); });
    host.append(ln);

    // reclamos
    if (M.reclamos.length) {
      host.append(el('h4', 'cn-h', 'Para reclamar a Heineken'));
      M.reclamos.forEach((r) => {
        const d = el('div', 'gv-k r'); d.append(dot('rojo'), el('b', null, r.concepto), el('span', 'gv-m', $0(r.monto)), el('p', null, 'Estado: ' + r.estado + (r.nota ? ' · ' + r.nota : '')));
        const acc = el('p'); acc.append(btn(st.correo === r.key ? 'Ocultar correo' : 'Ver correo para Angélica', () => { st.correo = st.correo === r.key ? null : r.key; rep(); }));
        d.append(acc); host.append(d);
        if (st.correo === r.key && r.correo) {
          const pre = el('div', 'gv-corr', r.correo); host.append(pre);
          host.append(btn('Copiar correo', async (ev) => { try { await navigator.clipboard.writeText(r.correo); ev.target.textContent = 'Copiado ✓'; } catch (e) { ev.target.textContent = 'No se pudo copiar'; } }, 'out'));
          host.append(el('p', 'note', 'Revísalo y mándalo tú desde el correo de la empresa. Cuando lo mandes, avísale a Claude para marcarlo como enviado.'));
        }
      });
    }

    // cálculos de Angélica
    host.append(el('h4', 'cn-h', 'Lo que calculó Angélica'));
    if (M.heineken.length) host.append(tabla([['Qué'], ['Fecha'], ['Bonificaciones', 'num'], ['Promociones', 'num'], ['Margen comercial', 'num'], ['Pidió facturar', 'num'], ['Nota']], M.heineken.map((c) => ({ celdas: [c.tipo, fc(c.fecha), $0(c.bonif), $0(c.promo), $0(c.mc), $0(c.pidio), c.nota || ''] }))));
    else host.append(el('p', 'note', 'Todavía no llega el correo de facturación de este mes.'));
    // facturas
    host.append(el('h4', 'cn-h', 'Facturas CPN a Heineken'));
    if (M.facturas.length) host.append(tabla([['Folio'], ['Fecha'], ['Concepto'], ['Subtotal', 'num'], ['Total con IVA', 'num'], ['Cuenta']], M.facturas.map((x) => ({ cls: x.cuenta || x.tipo === 'Ayuda' ? null : 'cn-fr', celdas: [x.folio, fc(x.fecha), x.concepto, $0(x.subtotal), $0(x.total), x.tipo === 'Ayuda' ? 'Ayuda (aparte)' : x.cuenta ? 'Sí' : 'No · ' + x.nota] }))));
    else host.append(el('p', 'note', 'Sin facturas de este mes.'));

    // Power Sales
    host.append(el('h4', 'cn-h', 'Power Sales contra el corte de Monse'));
    if (M.ps) {
      const P = M.ps;
      kpis(host, [['Descuento que no está en el corte', $0(P.dif), 'esto no te lo paga Heineken', P.dif > 0 ? 'bad' : null], ['Según Power Sales', $0(P.ps), 'lista − lo cobrado, con impuestos'], ['En el corte de Monse', $0(P.gv), 'con impuestos'], ['De ello Tiendas 3B', $0(P.tresB), 'se cobra aparte (centralizado)']]);
      const f = el('div', 'gv-fil');
      const rutas = [...new Set(M.clientesPS.map((x) => x.ruta).filter(Boolean))].sort();
      const sel = el('select', 'cn-sel'); [['', 'Todas las rutas']].concat(rutas.map((r) => [r, r])).forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (st.psRuta === v) o.selected = true; sel.append(o); });
      sel.addEventListener('change', () => { st.psRuta = sel.value; rep(); });
      const ch = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = st.ps3b; cb.addEventListener('change', () => { st.ps3b = cb.checked; rep(); }); ch.append(cb, document.createTextNode(' Incluir Tiendas 3B'));
      f.append(sel, ch); host.append(f);
      const F = M.clientesPS.filter((x) => (!st.psRuta || x.ruta === st.psRuta) && (st.ps3b || !x.tresB));
      host.append(el('p', 'note', F.length + ' clientes con diferencia (los de más arriba son los más grandes). Positivo = diste más descuento del que registró Monse: que lo revise antes de mandar el corte.'));
      host.append(tabla([['Cliente'], ['Ruta'], ['Vendedor'], ['Venta', 'num'], ['Descuento Power Sales', 'num'], ['En el corte', 'num'], ['Diferencia', 'num']], F.slice(0, 80).map((x) => ({ cls: x.dif > 0 ? 'cn-fr' : null, celdas: [x.cliente, x.ruta, x.vendedor, $0(x.venta), $0(x.ps), $0(x.gv), sg(x.dif)] }))));
    } else host.append(el('p', 'note', (M.candados.find((k) => k.id === 9) || {}).detalle || 'Sin Power Sales.'));

    // viajes
    host.append(el('h4', 'cn-h', 'Viajes y margen comercial'));
    const V = M.viajes;
    host.append(el('p', 'note', V.pedidos ? V.pedidos + ' pedidos, ' + n0(V.cajas) + ' cajas, del ' + fc(V.desde) + ' al ' + fc(V.hasta) + (V.completos ? '' : ' · faltan días en el Programa guardado') + '. Margen comercial: ' + $0(M.kpi.mcViajes) + '.' : 'No hay viajes guardados de este mes.'));
    if (V.lista.length) {
      host.append(btn(st.verViajes ? 'Ocultar el detalle' : 'Ver los ' + V.lista.length + ' renglones', () => { st.verViajes = !st.verViajes; rep(); }, 'out'));
      if (st.verViajes) host.append(tabla([['Embarque'], ['Pedido'], ['Producto'], ['Cajas', 'num'], ['Margen com. $/caja', 'num'], ['Margen comercial', 'num']], V.lista.map((v) => ({ celdas: [fc(v.fecha), String(v.pedido), v.desc, n0(v.cajas), v.mcCaja.toFixed(2), $0(v.mc)] }))));
    }
  }

  function vistaAnio(host, G) {
    const A = G.anio;
    const tt = el('div', 'gv-tit'); tt.append(el('h3', null, 'Año ' + new Date().getFullYear())); host.append(tt);
    kpis(host, [
      ['Neto del año (facturado − debido)', sg(A.dif), Math.abs(A.dif) <= 5 ? 'cuadra' : A.dif > 0 ? 'a favor de CPN, meses cerrados' : 'en contra de CPN', A.dif < 0 ? 'bad' : null],
      ['Por reclamar', $0(A.porReclamar), 'meses donde Heineken pagó de menos', A.porReclamar > 0 ? 'bad' : null],
      ['Pagado de más (riesgo)', $0(A.aFavor), 'lo pueden descontar después', A.aFavor > 0 ? 'warn' : null],
      ['Ayudas y P4P facturadas', $0(A.ayudas), 'aparte del gasto variable'],
    ]);
    host.append(el('p', 'note', G.regla));
    host.append(tabla([[''], ['Mes'], ['Estado'], ['Gasto Heineken', 'num'], ['Margen comercial', 'num'], ['Debió pagar', 'num'], ['Facturado', 'num'], ['Diferencia', 'num'], ['Candados']],
      G.meses.map((m) => ({ cls: m.semaforo === 'rojo' ? 'cn-fr' : null, celdas: [dot(m.semaforo), m.nombre, m.estado, $0(m.kpi.gastoHei), $0(m.kpi.mcHei), $0(m.kpi.debido), $0(m.kpi.facturado), m.kpi.dif == null ? '—' : Math.abs(m.kpi.dif) <= 5 ? 'Cuadra' : sg(m.kpi.dif), (m.conteo.rojo || 0) + ' rojo · ' + (m.conteo.naranja || 0) + ' naranja · ' + (m.conteo.verde || 0) + ' verde'] }))));
    host.lastChild.querySelectorAll('tbody tr').forEach((tr, i) => { tr.tabIndex = 0; tr.style.cursor = 'pointer'; tr.addEventListener('click', () => { st.vista = 'mes'; st.mes = G.meses[i].mes; rep(); }); });
    host.append(el('h4', 'cn-h', 'Reclamos y riesgos'));
    if (G.reclamos.length) host.append(tabla([['Mes'], ['Concepto'], ['Monto', 'num'], ['Estado']], G.reclamos.map((r) => ({ cls: r.estado === 'abierto' ? 'cn-fr' : null, celdas: [r.mes, r.concepto, $0(r.monto), r.estado] }))));
    else host.append(el('p', 'note', 'Sin reclamos.'));
  }

  let rep = () => {};
  window.CPN_GV = function (host, repintar) {
    rep = repintar;
    const G = datos();
    if (!G) { host.append(el('p', 'note', 'La conciliación del gasto variable aparece después de la corrida de la noche.')); return; }
    if (!st.mes) { const ab = G.meses.filter((m) => m.estado !== 'sin datos de Heineken'); st.mes = (ab[ab.length - 1] || G.meses[G.meses.length - 1]).mes; }
    host.append(el('p', 'note', 'Corte de Monse, cálculo de Angélica, facturas, viajes y Power Sales, revisados cada noche. Datos del ' + fc(G.generado) + '.'));
    selectorMes(host, G, rep);
    if (st.vista === 'anio') vistaAnio(host, G); else vistaMes(host, G, G.meses.find((m) => m.mes === st.mes) || G.meses[0]);
    if ((G.avisos || []).length) { const ul = el('ul', 'cn-avisos'); G.avisos.forEach((a) => ul.append(el('li', null, a))); host.append(el('h4', 'cn-h', 'Avisos'), ul); }
  };
})();
