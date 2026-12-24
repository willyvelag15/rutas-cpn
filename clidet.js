/* Detalle del cliente en el admin (Willy, 24-nov-2026): al picarle a un cliente se abre su ficha.
   Datos del cliente (megabase), Power Sales contra megabase en el mes (conciliado), mes a mes 2025 contra 2026,
   lo que compra en el año por producto y, si ya está en Power Sales, el detalle del mes (venta, margen, cómo reparte
   su producto y sus compras día por día). window.CPN_CLIDET.abrir(id) */
(function () {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let SRC = null;   // páginas de Monse y Berenice: los datos vienen en su panel
  const rows = (id) => { if (SRC) return SRC[id] || []; if (!window.dash) return []; const d = dash.data(id); return d && d.status === 'ok' ? d.data : []; };
  const n1 = (v) => (Math.round((v || 0) * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fec = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const tit = (s) => String(s || '').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());

  function barras(m25, m26, hasta) {
    const NS = 'http://www.w3.org/2000/svg'; const W = 1000, H = 150, pad = 26;
    const max = Math.max(1, ...m25, ...m26.slice(0, hasta + 1));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H + 30}`); svg.setAttribute('class', 'cd-barras'); svg.setAttribute('role', 'img');
    const gw = (W - pad) / 12;
    for (let i = 0; i < 12; i++) {
      [[m25[i], 'cd-b25', 0], [i <= hasta ? m26[i] : 0, 'cd-b26', 1]].forEach(([v, cls, k]) => {
        const h = (v / max) * (H - 20); const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', pad + i * gw + 6 + k * (gw / 2 - 4)); r.setAttribute('y', H - h); r.setAttribute('width', gw / 2 - 8); r.setAttribute('height', Math.max(0, h)); r.setAttribute('class', cls); r.setAttribute('rx', 2);
        if (k && i === hasta) r.setAttribute('opacity', '0.6'); const t = document.createElementNS(NS, 'title'); t.textContent = MES[i] + ' ' + (k ? '2026' + (i === hasta ? ' (en curso, al día)' : '') : '2025') + ': ' + n1(v) + ' Hl'; r.append(t); svg.append(r);
      });
      const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', pad + i * gw + gw / 2); tx.setAttribute('y', H + 18); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('class', 'cd-eje'); tx.textContent = MES[i]; svg.append(tx);
    }
    return svg;
  }

  function abrir(id, src) {
    SRC = src || null; id = String(id);
    const C = rows('clientes').find((c) => String(c.id) === id) || {};
    const CR = (rows('crecimiento') || [])[0] || {};
    const info = (CR.info || {})[id] || {};
    const PS = rows('clientes_mes').find((c) => String(c.id) === id);
    const conc = CR.concil;
    // (24-dic-2026, Willy: "todos los datos reales, al día") el mes en curso entra con lo que lleva a la fecha:
    // Power Sales del mes (clientes_mes, se baja cada noche) o, si no está en Power Sales (Ruta 5), la megabase.
    const AL = (() => {
      const fs = rows('diario').map((r) => r.fecha).filter(Boolean).sort();
      const corte = (fs.length && fs[fs.length - 1]) || CR.cortePS || CR.corte || new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      const d = new Date(corte + 'T12:00:00'); const cur = d.getMonth();
      const hab = (dd) => dd.getDay() !== 0 && !['12-25', '01-01', '05-01', '09-16'].includes(String(dd.getMonth() + 1).padStart(2, '0') + '-' + String(dd.getDate()).padStart(2, '0'));
      let tot = 0, van = 0; for (let x = new Date(d.getFullYear(), cur, 1, 12); x.getMonth() === cur; x.setDate(x.getDate() + 1)) { if (hab(x)) { tot++; if (x <= d) van++; } }
      if (!info.m26) return { corte, cur, frac: tot ? van / tot : 1 };
      const m26 = info.m26.slice(); if (PS && PS.hl != null) m26[cur] = PS.hl;
      const a26 = m26.slice(0, cur + 1).reduce((x, y) => x + y, 0);
      const a25 = info.m25.slice(0, cur).reduce((x, y) => x + y, 0) + (info.m25[cur] || 0) * (tot ? van / tot : 1);
      return { corte, cur, frac: tot ? van / tot : 1, m26, a26, a25, txt: 'al ' + d.getDate() + ' ' + MES[cur] };
    })();
    const fondo = el('div', 'cd-fondo'); const caja = el('div', 'cd-caja'); caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true');
    const cerrar = () => { fondo.remove(); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', esc); fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });

    // ---- encabezado limpio (Willy, 24-dic-2026: "que se conozca al cliente de primera vista") ----
    const sm = !!(window.CPN && window.CPN.sinMargen) || !!(SRC && SRC.sinMargen);
    const B = rows('bonifcli').find((b) => String(b.clienteId) === id);
    const pc = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + Math.round(v * 100) + '%');
    const pp = (v) => (v == null || !isFinite(v) ? '—' : (Math.round(v * 1000) / 10) + '%');
    const mon = (v) => '$' + Math.round(v || 0).toLocaleString('es-MX');
    const ton = (v) => (v == null || !isFinite(v) ? '' : v <= -0.1 ? 'bad' : v < 0 ? 'warn' : 'ok');
    const DIAS = { lunes: 'lun', martes: 'mar', 'miércoles': 'mié', miercoles: 'mié', jueves: 'jue', viernes: 'vie', 'sábado': 'sáb', sabado: 'sáb' };

    const cab = el('div', 'cd-cab cd-cab2'); const t = el('div');
    const neg = tit(C.negocio || (PS && PS.cliente) || id); const prop = info.prop && tit(info.prop) !== neg ? tit(info.prop) : '';
    t.append(el('h3', null, neg), el('small', null, ['#' + id, prop, (PS && PS.ruta) || C.ruta, PS && tit(PS.vendedor)].filter(Boolean).join(' · ')));
    const der = el('div', 'cd-der');
    if (C.estado) der.append(el('span', 'pill ' + (/perd|inact|ca[ií]da|riesgo/i.test(C.estado) ? 'bad' : /crec/i.test(C.estado) ? 'ok' : ''), tit(C.estado)));
    const x = el('button', 'pill', 'Cerrar'); x.type = 'button'; x.addEventListener('click', cerrar); der.append(x); cab.append(t, der); caja.append(cab);

    // etiquetas: qué tipo de negocio es, de un vistazo
    const alta = info.alta ? String(info.alta).slice(0, 4) : '';
    const tags = el('div', 'cd-tags');
    [tit(info.giro || C.giro), [C.segmento, PS && PS.nivel].filter((v) => v && v !== 'No Aplica').filter((v, k, a) => a.indexOf(v) === k).map(tit).join(' · '), tit(info.pob || C.poblacion), tit(info.cond), alta ? 'Cliente desde ' + alta : '']
      .filter((v) => v && v !== '—').forEach((v) => tags.append(el('span', null, v)));
    caja.append(tags);

    // 4 números que dicen quién es
    const hl3 = C.hlMes3, v25 = C.hlMes3 != null && C.hlMes3_2025 ? (C.hlMes3 - C.hlMes3_2025) / C.hlMes3_2025 : null;
    const kpi = el('div', 'cd-kpis'); const k = (lab, val, sub, cls) => { const d = el('div', 'cd-kpi'); d.append(el('span', null, lab), el('b', null, val)); if (sub) d.append(el('small', cls || null, sub)); kpi.append(d); };
    // (24-dic) acumulado del año AL DÍA contra el mismo periodo del año pasado (el mes en curso de 2025 al mismo avance)
    if (AL.m26) { const va = AL.a25 ? (AL.a26 - AL.a25) / AL.a25 : null;
      k('En el año (' + AL.txt + ')', n1(AL.a26) + ' Hl', va != null ? pc(va) + ' contra ' + n1(AL.a25) + ' Hl del año pasado a la misma fecha' : 'sin compras el año pasado', ton(va)); }
    // (24-dic, Willy) promedio mensual del año (en lugar de "compra al mes" de 3 meses)
    if (AL.m26 && AL.cur >= 1) { const mi = AL.cur;
      const p26 = info.m26.slice(0, mi).reduce((x, y) => x + y, 0) / mi, p25 = info.m25.slice(0, mi).reduce((x, y) => x + y, 0) / mi;
      k('Promedio mensual', n1(p26) + ' Hl', (p25 > 0 ? 'año pasado ' + n1(p25) + ' Hl' : 'no compraba el año pasado') + ' · ene a ' + MES[mi - 1]); }
    else if (hl3 != null) k('Promedio mensual', n1(hl3) + ' Hl', 'últimos 3 meses');
    if (PS && PS.proyHl != null) k('Este mes, al cierre', n1(PS.proyHl) + ' Hl', 'lleva ' + n1(PS.hl) + ' Hl ' + AL.txt + (PS.ritmo != null ? ' · ' + pc(PS.ritmo) + ' contra sus últimos 3 meses' : ''), ton(PS.ritmo));
    if (PS && !sm && PS.margen != null) k('Nos deja este mes', mon(PS.neto != null ? PS.neto : PS.margen), PS.ganamos === false ? 'perdemos con este cliente' : 'margen ' + pp(PS.margenPct), PS.ganamos === false ? 'bad' : '');
    else if (PS && PS.venta != null) k('Venta del mes', mon(PS.venta), '');
    if (PS && PS.visitas) { const dl = (PS.diasVisita || []).map((d) => DIAS[String(d).toLowerCase()] || d); const dv = dl.length >= 6 ? 'lun a sáb' : dl.length > 1 ? dl.slice(0, -1).join(', ') + ' y ' + dl[dl.length - 1] : dl.join('');
      k('Compra cuando lo visitan', (PS.compras || 0) + ' de ' + PS.visitas, (dv ? 'visita ' + dv + ' · ' : '') + 'última ' + fec(C.ultimaCompra || PS.ultimaCompra), PS.compras / PS.visitas < 0.5 ? 'warn' : ''); }
    else if (C.ultimaCompra) k('Última compra', fec(C.ultimaCompra), C.mesesConCompra != null ? 'compró ' + C.mesesConCompra + ' de 12 meses' : '');
    if (kpi.children.length) caja.append(kpi);

    // resumen del cliente (Willy, 24-dic-2026: en lugar de "qué hacer": su venta, productos y desempeño en pocas líneas)
    { const R = []; const mi = AL.cur;
      const nom = neg;
      if (AL.m26 && mi >= 1) { const a26 = AL.a26, a25 = AL.a25;
        const mejor = info.m26.slice(0, mi).reduce((bb, v, k2) => (v > info.m26[bb] ? k2 : bb), 0);
        R.push(nom + ' compra en promedio ' + n1(info.m26.slice(0, mi).reduce((x, y) => x + y, 0) / mi) + ' Hl al mes. En el año lleva ' + n1(a26) + ' Hl ' + AL.txt + (a25 > 0 ? ', ' + Math.abs(Math.round((a26 - a25) / a25 * 100)) + '% ' + (a26 >= a25 ? 'más' : 'menos') + ' que el año pasado a la misma fecha (' + n1(a25) + ' Hl)' : '; el año pasado no compraba') + '. Su mejor mes fue ' + MES[mejor] + ' (' + n1(info.m26[mejor]) + ' Hl).'); }
      if (CR.filas) { const ci = (CR.clientes || []).findIndex((c) => String(c[0]) === id);
        const per = CR.periodos.find((q) => q.id === (CR.default != null ? CR.default : 0)) || CR.periodos[0]; const ia = 2 + per.id * 2;
        const L = CR.filas.filter((f) => f[0] === ci).map((f) => ({ p: tit(CR.productos[f[1]][1]).replace(/\bXx\b/g, 'XX').replace(/(\d)Ml\b/gi, '$1 ml').replace(/ Ml\b/g, ' ml'), a: f[ia], b: f[ia + 1] })).filter((q) => q.a > 0.001 || q.b > 0.001).sort((a, b) => b.b - a.b);
        const tot = L.reduce((a, q) => a + q.b, 0);
        if (L.length && tot > 0) { const top = L.slice(0, 2).map((q) => q.p + ' (' + Math.round(q.b / tot * 100) + '%)');
          const cam = L.filter((q) => q.a > 0.5 && q.b > 0).map((q) => Object.assign(q, { d: (q.b - q.a) / q.a }));
          const sube = cam.filter((q) => q.d >= 0.1).sort((a, b) => (b.b - b.a) - (a.b - a.a))[0], baja = cam.filter((q) => q.d <= -0.1).sort((a, b) => (a.b - a.a) - (b.b - b.a))[0];
          const nuevos = L.filter((q) => q.a <= 0.001 && q.b > 0.3).map((q) => q.p);
          let t2 = 'Compra ' + L.length + ' producto' + (L.length > 1 ? 's' : '') + '; lo principal es ' + top.join(' y ') + '.';
          if (sube) t2 += ' Lo que más le crece: ' + sube.p + ' (+' + Math.round(sube.d * 100) + '%).';
          if (baja) t2 += ' Lo que más le cae: ' + baja.p + ' (' + Math.round(baja.d * 100) + '%).';
          if (nuevos.length) t2 += ' Empezó a comprar ' + nuevos.slice(0, 2).join(' y ') + '.';
          const of = [...new Set([...(C.huecosFoco || []), ...(C.huecos || [])])]; if (of.length) t2 += ' No compra ' + of.slice(0, 3).join(', ') + '.';
          R.push(t2); } }
      if (PS) { let t3 = 'Este mes va para ' + n1(PS.proyHl) + ' Hl' + (PS.ritmo != null ? ', ' + Math.abs(Math.round(PS.ritmo * 100)) + '% ' + (PS.ritmo >= 0 ? 'arriba' : 'abajo') + ' de sus últimos 3 meses' : '') + '.';
        if (PS.visitas) t3 += ' Compró en ' + (PS.compras || 0) + ' de ' + PS.visitas + ' visitas.';
        if (PS.saturacion != null) t3 += ' Satura ' + pp(PS.saturacion) + (PS.saturacion >= 0.13 ? ', arriba' : ', abajo') + ' de la meta de 13%.';
        R.push(t3); }
      if (!sm && (PS || B)) { let t4 = '';
        if (PS && PS.margen != null) t4 += 'Nos deja ' + mon(PS.neto != null ? PS.neto : PS.margen) + ' este mes (margen ' + pp(PS.margenPct) + ')' + (PS.ganamos === false ? ' y perdemos con él.' : '.');
        if (B) t4 += (t4 ? ' ' : '') + 'Recibe ' + mon(B.gastoHl) + ' de bonificación y promoción por Hl' + (B.rutaGastoHl ? ', ' + (B.gastoHl > B.rutaGastoHl * 1.1 ? 'más que' : B.gastoHl < B.rutaGastoHl * 0.9 ? 'menos que' : 'parecido a') + ' su ruta (' + mon(B.rutaGastoHl) + ')' : '') + '.';
        if (t4) R.push(t4); }
      if (PS && PS.rutaNum && C.rutaNum && Number(C.rutaNum) !== Number(PS.rutaNum)) R.push(Number(C.rutaNum) === 5 ? 'Ojo: en la megabase es de la Ruta 5; a la Ruta ' + PS.rutaNum + ' solo le cuenta lo que compra por Power Sales.' : 'Ojo: en la megabase está en Ruta ' + C.rutaNum + ' y en Power Sales en Ruta ' + PS.rutaNum + '.');
      if (R.length) { const box = el('div', 'cd-hacer cd-resumen'); box.append(el('h4', null, 'Resumen del cliente')); R.forEach((tx) => box.append(el('p', null, tx))); caja.append(box); } }

    // todo lo demás, guardado
    const det = el('details', 'cd-mas'); det.append(el('summary', null, 'Más datos del cliente'));
    const datos = el('div', 'cd-datos');
    [['Canal', tit(info.canal || C.canal)], ['Colonia', tit(info.col || C.colonia)], ['Cadena', tit(info.cadena)], ['Cliente desde', fec(info.alta)], ['Meses con compra (12)', C.mesesConCompra != null ? String(C.mesesConCompra) : ''], ['Marcas que compra', (C.marcas || []).join(', ')]]
      .filter(([, v]) => v && v !== '—').forEach(([kk, v]) => { const d = el('div'); d.append(el('span', null, kk), el('b', null, v)); datos.append(d); });
    det.append(datos);
    const g = el('div', 'pr-tiles cd-salud'); const tl = (kk, v, s2, cls) => { const d = el('div', 'ht' + (cls ? ' ' + cls : '')); d.append(el('span', null, kk), el('b', null, v)); if (s2) d.append(el('small', null, s2)); g.append(d); };
    if (C.hlMes3 != null && C.hlMesAntes) { const v = (C.hlMes3 - C.hlMesAntes) / C.hlMesAntes; tl('Últimos 3 meses vs los 3 anteriores', pc(v), n1(C.hlMes3) + ' contra ' + n1(C.hlMesAntes) + ' Hl/mes', ton(v)); }
    if (PS && PS.saturacion != null) { tl('Saturación del mes', pp(PS.saturacion), 'su ruta ' + pp(PS.rutaSat) + ' (meta 13%)', PS.saturacion < 0.13 ? 'bad' : '');
      if ((PS.satSem || []).length) tl('Saturación por semana', PS.satSem.map((y) => pp(y[1])).join(' · '), 'semanas del ' + PS.satSem.map((y) => y[0].slice(8)).join(', ')); }
    if (!sm && B) { tl('Bonificación + promoción', pp(B.gi), mon(B.bonif + B.promo) + ' de ' + mon(B.ingreso) + ' (' + B.corte + ')');
      tl('Gasto por Hl', mon(B.gastoHl), 'su ruta ' + mon(B.rutaGastoHl)); }
    if (PS) tl('Descuento del mes', pp(PS.venta ? (PS.descuento || 0) / PS.venta : 0), mon(PS.descuento) + ' de ' + mon(PS.venta) + ' de venta');
    if (!sm && PS && PS.margen != null) tl('Margen del mes', mon(PS.margen), pp(PS.margenPct));
    if (g.children.length) det.append(g);
    const bands = el('div', 'hc-btns'); [...(PS && PS.banderas || [])].forEach((b) => bands.append(el('span', 'pill ' + (/cayendo|riesgo|sin satur|perd/i.test(b) ? 'bad' : /crec/i.test(b) ? 'ok' : 'warn'), b))); if (bands.children.length) det.append(bands);
    caja.append(det);

    // ---- conciliación del mes ----
    if (conc && (PS ? PS.rutaNum === 5 : C.ruta === 'Ruta 5')) caja.append(el('p', 'cd-conc', 'La Ruta 5 no está en Power Sales: sus números salen solo de la megabase.'));
    else if (conc) {
      const mi = Number(conc.corte.slice(5, 7)) - 1; const mb = info.m26 ? info.m26[mi] : null;
      const pc = (conc.porCliente || []).find((r) => String(r[0]) === id);
      const psv = pc ? pc[5] : mb;
      const ok = !pc; const p = el('p', 'cd-conc ' + (ok ? 'ok' : 'warn'));
      p.textContent = (ok ? '✓ Cuadra: ' : '⚠ No cuadra: ') + 'megabase ' + n1(mb) + ' Hl · Power Sales ' + n1(psv) + ' Hl del 1 al ' + fec(conc.corte) + (ok ? '' : ' · diferencia ' + (psv - mb >= 0 ? '+' : '') + n1(psv - mb) + ' Hl');
      caja.append(p);
    }

    // ---- mes a mes ----
    if (info.m25 && AL.m26) {
      const sec = el('section', 'cd-sec'); sec.append(el('h4', null, 'Mes a mes (Hl)'));
      const ley = el('p', 'cd-ley'); const va = AL.a25 ? (AL.a26 - AL.a25) / AL.a25 : null;
      ley.innerHTML = '<i class="cd-b25"></i> 2025 &nbsp; <i class="cd-b26"></i> 2026 &nbsp;·&nbsp; en el año ' + AL.txt + ': ' + n1(AL.a26) + ' Hl contra ' + n1(AL.a25) + ' Hl (' + (va == null ? '—' : (va >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(va * 100)) + '%') + ') · ' + MES[AL.cur] + ' va ' + AL.txt + (PS ? ' (Power Sales)' : ' (megabase)');
      sec.append(ley, barras(info.m25, AL.m26, AL.cur)); caja.append(sec);
    }

    // ---- productos en el año ----
    if (CR.filas) {
      const ci = (CR.clientes || []).findIndex((c) => String(c[0]) === id);
      const per = CR.periodos.find((p) => p.id === (CR.default != null ? CR.default : 0)) || CR.periodos[0]; const ia = 2 + per.id * 2;
      const L = CR.filas.filter((f) => f[0] === ci).map((f) => ({ p: CR.productos[f[1]][1], a: f[ia], b: f[ia + 1] })).filter((x) => x.a > 0.001 || x.b > 0.001).sort((a, b) => b.b - a.b);
      if (L.length) {
        const sec = el('section', 'cd-sec'); sec.append(el('h4', null, 'Lo que compra · ' + per.etiqueta + ' contra el año pasado'));
        const tot = L.reduce((a, x) => a + x.b, 0);
        const g = el('div', 'cd-prods');
        L.forEach((x) => { const r = el('div', 'cd-prod'); const bar = el('i'); bar.style.width = Math.max(2, (x.b / (L[0].b || 1)) * 100) + '%';
          const pct = x.a > 0.001 ? (x.b >= x.a ? '▲ ' : '▼ ') + Math.abs(Math.round((x.b - x.a) / x.a * 100)) + '%' : 'nuevo';
          r.append(el('span', 'cd-pn', tit(x.p)), el('span', 'cd-pv', n1(x.b) + ' Hl · ' + Math.round(x.b / (tot || 1) * 100) + '%'), el('span', 'cd-pp ' + (x.b >= x.a ? 'up' : 'down'), pct + ' (antes ' + n1(x.a) + ')'), bar); g.append(r); });
        sec.append(g); caja.append(sec);
      }
    }

    // ---- precios que le quedan (Willy, 24-dic-2026: antes estaban en Bonificación) ----
    if (window.CPN_PRECIOCLI && !SRC) { const sp = el('section', 'cd-sec cd-precios'); sp.append(el('h4', null, 'Sus precios en Power Sales (por caja, con IEPS e IVA)')); const cont = el('div');
      if (window.CPN_PRECIOCLI.enFicha(cont, id)) { sp.append(cont); caja.append(sp); } }

    // ---- el mes en Power Sales ----
    const sec = el('section', 'cd-sec');
    if (PS && window.CPN_CLI && window.CPN_CLI.detalle) {
      sec.append(el('h4', null, 'Este mes en Power Sales (cómo reparte su producto y sus compras)'));
      const din = !SRC || SRC.dinero !== false; const sm = (SRC && SRC.sinMargen) || !!(window.CPN && window.CPN.sinMargen); const d = window.CPN_CLI.detalle(Object.assign({ banderas: [], oportunidades: [], riesgos: [] }, PS), rows('clientes_mes_det'), din, din && !sm, cerrar);
      const cb = d.querySelector('.rc-det-cab'); if (cb) cb.remove();
      sec.append(d);
    } else sec.append(el('p', 'note', 'No tiene compras en Power Sales este mes' + (!PS && C.ruta === 'Ruta 5' ? ' (la Ruta 5 no está en Power Sales).' : '.')));
    caja.append(sec);

    fondo.append(caja); document.body.append(fondo); x.focus();
  }

  window.CPN_CLIDET = { abrir };
})();
