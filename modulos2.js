/* Empresa, gráficas de pastel, selector de bono y navegación empresarial. */
(function () {
  const F = window.CPN.fmt;
  const D = (id) => dash.data(id);
  const rows = (id) => (D(id).status === 'ok' ? D(id).data : []);
  const one = (id, ruta) => rows(id).find((r) => r.ruta === ruta);
  const RUTAS7 = ['Ruta 1', 'Ruta 2', 'Ruta 3', 'Ruta 4', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const tile = (parent, k, v, s, cls) => { const d = el('div', 'ht'); d.append(el('span', null, k), el('b', cls || null, v)); if (s) d.append(el('small', null, s)); parent.append(d); };
  const pct = (v) => F.pct(v);
  const sign = (v) => (v >= 0 ? '+' : '') + F.pct(v);
  const p1 = (v) => (v * 100).toFixed(1) + '%';   // (1-dic) Empresa con un decimal, igual que el Excel de METAS REALES
  const sign1 = (v) => (v >= 0 ? '+' : '') + p1(v);
  const rc = (r) => window.CPN.routeColor[r] || '#6B7280';
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  /* ---------- Gráfica de pastel (dona) ---------- */
  window.CPN.donut = (host, items, centro, sub) => {
    host.replaceChildren();
    const tot = items.reduce((a, x) => a + x.value, 0); if (!tot) { host.append(el('p', 'note', 'Sin datos.')); return; }
    const wrap = el('div', 'donut'); host.append(wrap);
    const S = 200, R = 92, r = 58;
    const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${S} ${S}`).attr('class', 'donut-svg');   // (29-nov) tamaño por CSS: en las páginas del equipo la regla de íconos lo dejaba en 20 px
    const g = svg.append('g').attr('transform', `translate(${S / 2},${S / 2})`);
    const arcs = d3.pie().sort(null).value((d) => d.value)(items);
    const arc = d3.arc().innerRadius(r).outerRadius(R).padAngle(0.012).cornerRadius(2);
    const tip = d3.select(wrap).append('div').attr('class', 'tip').style('opacity', 0);
    g.selectAll('path').data(arcs).join('path').attr('d', arc).attr('fill', (d) => d.data.color).attr('stroke', 'var(--color-panel)').attr('stroke-width', 1.5)
      .on('mousemove', (ev, d) => { const [x, y] = d3.pointer(ev, wrap); tip.style('opacity', 1).style('left', Math.min(x + 10, 150) + 'px').style('top', (y - 28) + 'px').text(d.data.label + ' · ' + pct(d.data.value / tot)); })
      .on('mouseleave', () => tip.style('opacity', 0));
    g.append('text').attr('text-anchor', 'middle').attr('dy', '-0.1em').attr('font-size', 22).attr('font-family', 'var(--font-anthropic-serif)').attr('fill', 'var(--color-fg)').text(centro);
    g.append('text').attr('text-anchor', 'middle').attr('dy', '1.4em').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text(sub || '');
    const lg = el('ul', 'dlegend'); wrap.append(lg);
    items.slice().sort((a, b) => b.value - a.value).forEach((x) => { const li = el('li'); const i = el('i'); i.style.background = x.color; li.append(i, el('span', null, x.label), el('b', null, pct(x.value / tot))); lg.append(li); });
  };

  /* ---------- EMPRESA ---------- */
  window.CPN.empTipo = window.CPN.empTipo || 'Real';
  const emp = () => rows('empresa').filter((r) => r.tipo === window.CPN.empTipo);
  const novEnCurso = () => { const m = one('mesRuta', 'TOTAL'); return m ? m.proyeccion : null; };
  const mesEnCurso = () => {
    const m = one('mesRuta', 'TOTAL'); const fs = rows('diario').map((r) => r.fecha).sort(); if (!m || !fs.length) return null;
    const u = fs[fs.length - 1]; const d = new Date(u + 'T12:00');
    return { mes: d.getMonth() + 1, hl: m.hlMes, esperado: m.esperado, dias: m.diasTrans, proy: m.proyeccion, corte: d.getDate() + ' ' + MES[d.getMonth()] };
  };
  const esReal = () => window.CPN.empTipo === 'Real';   // (Willy, 10-dic-2026) venta real: siempre contra el año pasado, nunca contra meta
  const TXT = { t1: ['Mes con mes contra el año pasado', 'Mes con mes contra la meta'], n1: ['Hectolitros de toda la empresa. Barras: 2026 (verde si pasó al mismo mes de 2025, rojo si quedó abajo). Línea gris: 2025.', 'Hectolitros de toda la empresa. Barras: 2026. Línea dorada: meta. Línea gris: 2025. Sale del Programa de Franquicias.'],
    t2: ['Crecimiento por mes', 'Cumplimiento por mes'], n2: ['Cuánto creció o cayó cada mes contra el mismo mes del año pasado.', 'Qué porcentaje de la meta se logró cada mes.'] };
  const titulos = () => document.querySelectorAll('[data-emph]').forEach((h) => { const t = TXT[h.dataset.emph]; if (t) h.textContent = t[esReal() ? 0 : 1]; });
  function resumenEmp() {
    const e = emp(); if (!e.length) return null;
    const con = e.filter((r) => r.real != null && r.meta && !r.parcial);
    const real = con.reduce((a, r) => a + r.real, 0), meta = con.reduce((a, r) => a + r.meta, 0);
    const c25 = con.filter((r) => r.y2025);   // (1-dic) contra 2025 con los mismos meses del texto (cerrados), sin el mes en curso a medias
    const r25 = c25.reduce((a, r) => a + r.y2025, 0), rr = c25.reduce((a, r) => a + r.real, 0);
    const metaAnual = e.reduce((a, r) => a + (r.meta || 0), 0);
    const ult = con[con.length - 1];
    const conR = e.filter((r) => r.real != null && !r.parcial && r.y2025);
    const rr2 = conR.reduce((a, r) => a + r.real, 0), r252 = conR.reduce((a, r) => a + r.y2025, 0), tot25 = e.reduce((a, r) => a + (r.y2025 || 0), 0);
    // (24-dic-2026, Willy: "esa parte debe ir al día") se suma el mes en curso a la fecha de corte:
    // real = Power Sales acumulado (mesRuta TOTAL); híbrida = embarcado del Programa; 2025 y meta al mismo avance del mes
    const mc = mesEnCurso(); const fila = mc && e.find((x) => x.mes === mc.mes && (x.real == null || x.parcial));
    let alDia = null, realD = real, metaD = meta, rrD = rr, r25D = r25, rRealD = rr2, r25RD = r252;
    if (mc && fila && mc.esperado) {
      const esp = mc.esperado; alDia = { mes: mc.mes, corte: mc.corte, esp };
      if (fila.y2025) { rRealD += mc.hl; r25RD += fila.y2025 * esp; }
      if (fila.parcial && fila.real != null) { realD += fila.real; if (fila.meta) metaD += fila.meta * esp; if (fila.y2025) { rrD += fila.real; r25D += fila.y2025 * esp; } }
    }
    return { real: realD, meta: metaD, cump: metaD ? realD / metaD : 0, vs25: r25D ? rrD / r25D - 1 : 0, metaAnual, meses: con.length, ult, alDia,
      rReal: rRealD, r25: r25RD, rVs: r25RD ? rRealD / r25RD - 1 : 0, rMeses: conR.length, rUlt: conR[conR.length - 1], tot25 };
  }
  dash.draw('empTitulo', (x) => { titulos(); const r = resumenEmp(); x.textContent = !r ? '—' : esReal() ? 'Venta real: ' + sign1(r.rVs) + ' contra el año pasado' : 'Venta híbrida: ' + p1(r.cump) + ' de la meta en el año'; });
  dash.draw('empTake', (x) => {
    const r = resumenEmp(); if (!r) { x.textContent = '—'; return; }
    const hasta = r.alDia ? 'al ' + r.alDia.corte : null;
    if (esReal()) { const u = r.rUlt; x.textContent = 'De enero ' + (hasta || 'a ' + MES[u.mes - 1]) + ' llevamos ' + F.int(r.rReal) + ' Hl contra ' + F.int(r.r25) + ' Hl del mismo periodo de 2025 (' + sign1(r.rVs) + '). ' + MES[u.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' cerró en ' + sign1(u.real / u.y2025 - 1) + ' contra ' + MES[u.mes - 1] + ' de 2025.'; return; }
    x.textContent = 'De enero ' + (hasta || 'a ' + MES[r.ult.mes - 1]) + ' llevamos ' + F.int(r.real) + ' Hl contra ' + F.int(r.meta) + ' de meta' + (hasta ? ' a esta fecha' : '') + ' (' + sign1(r.cump - 1) + ') y ' + sign1(r.vs25) + ' contra el mismo periodo de 2025. ' + (r.ult ? MES[r.ult.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' cerró en ' + p1(r.ult.real / r.ult.meta) + ' de su meta.' : '');
  });
  dash.draw('empTiles', (x) => {
    x.replaceChildren(); const r = resumenEmp(); if (!r) return;
    if (esReal()) {
      tile(x, 'Acumulado 2026', F.int(r.rReal) + ' Hl', r.alDia ? 'enero al ' + r.alDia.corte : r.rMeses + ' meses cerrados');
      tile(x, 'Mismo periodo 2025', F.int(r.r25) + ' Hl', r.alDia ? 'enero al ' + r.alDia.corte + ' de 2025' : 'enero a ' + MES[r.rUlt.mes - 1]);
      tile(x, 'Contra el año pasado', sign1(r.rVs), (r.rReal - r.r25 >= 0 ? '+' : '−') + F.int(Math.abs(r.rReal - r.r25)) + ' Hl');
      tile(x, 'Año 2025 completo', F.int(r.tot25) + ' Hl', 'para igualarlo faltan ' + F.int(Math.max(0, r.tot25 - r.rReal)) + ' Hl');
      const mc = mesEnCurso(); const fila = mc && emp().find((e) => e.mes === mc.mes);
      if (mc && fila && !(fila.real != null && !fila.parcial)) { const b = fila.y2025 && mc.esperado ? fila.y2025 * mc.esperado : null;
        tile(x, MES[mc.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' al ' + mc.corte, F.int(mc.hl) + ' Hl', b ? sign1(mc.hl / b - 1) + ' contra 2025 al mismo avance' : 'acumulado');
        tile(x, 'Cierre proyectado', F.int(mc.proy) + ' Hl', fila.y2025 ? sign1(mc.proy / fila.y2025 - 1) + ' contra ' + MES[mc.mes - 1] + ' 2025 (' + F.int(fila.y2025) + ')' : '8 rutas'); }
      return;
    }
    tile(x, 'Acumulado 2026', F.int(r.real) + ' Hl', r.alDia ? 'enero al ' + r.alDia.corte : r.meses + ' meses cerrados');
    tile(x, 'Cumplimiento', p1(r.cump), 'de ' + F.int(r.meta) + ' Hl de meta' + (r.alDia ? ' a esta fecha' : ''));
    tile(x, 'Contra 2025', sign1(r.vs25), 'mismo periodo');
    tile(x, 'Meta anual', F.int(r.metaAnual) + ' Hl', 'faltan ' + F.int(Math.max(0, r.metaAnual - r.real)));
    if (window.CPN.empTipo === 'Real') { const nv = novEnCurso(); const mc = mesEnCurso(); if (mc && !emp().some((e) => e.mes === mc.mes && e.real != null && !e.parcial)) {   // (1-dic) si el mes ya cerró en METAS REALES no se repite con Power Sales
 tile(x, MES[mc.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' al ' + mc.corte, F.int(mc.hl) + ' Hl', 'acumulado · ' + pct(mc.hl / (one('mesRuta', 'TOTAL').metaHl || 1)) + ' de la meta'); tile(x, 'Cierre proyectado', F.int(nv) + ' Hl', '8 rutas, con la Ruta 5'); } }
  });
  dash.draw('empChart', (host) => {
    host.replaceChildren(); const e = emp(); if (!e.length) return;
    const W = Math.max(300, host.clientWidth || 640), H = 260, m = { t: 18, r: 10, b: 26, l: 44 };
    const svg = d3.select(host).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`);
    const x = d3.scaleBand(e.map((r) => r.mes), [m.l, W - m.r]).padding(0.28);
    const RL = esReal(); const mcE = RL ? mesEnCurso() : null;
    const ymax = d3.max(e, (r) => Math.max(r.real || 0, RL ? 0 : (r.meta || 0), r.y2025 || 0, (mcE && r.mes === mcE.mes ? mcE.proy : 0) || 0)) * 1.12;
    const y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y).attr('stroke', 'var(--cds-chart-grid)');
    svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', m.l - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text((v) => F.int(v));
    const tip = d3.select(host).append('div').attr('class', 'tip').style('opacity', 0);
    const nv = RL && mcE ? mcE.proy : null; const mEn = mcE ? mcE.mes : null;
    const bars = e.map((r) => { const enC = mEn === r.mes && (r.real == null || r.parcial) && nv; return { ...r, val: enC ? nv : r.real, proy: !!enC }; });
    const ref = (r) => (RL ? r.y2025 : r.meta);
    svg.append('g').selectAll('rect').data(bars.filter((r) => r.val != null)).join('rect')
      .attr('x', (r) => x(r.mes)).attr('width', x.bandwidth()).attr('y', (r) => y(r.val)).attr('height', (r) => y(0) - y(r.val)).attr('rx', 3)
      .attr('fill', (r) => r.proy ? 'color-mix(in srgb, var(--g) 35%, transparent)' : (ref(r) && r.val >= ref(r) ? 'var(--g)' : 'color-mix(in srgb, var(--color-bad) 75%, var(--color-panel))'))
      .attr('stroke', (r) => r.proy ? 'var(--g)' : 'none').attr('stroke-dasharray', '3 2')
      .on('mousemove', (ev, r) => { const [px, py] = d3.pointer(ev, host); tip.style('opacity', 1).style('left', Math.min(px + 10, W - 170) + 'px').style('top', (py - 30) + 'px').text(MES[r.mes - 1] + ': ' + F.int(r.val) + ' Hl' + (RL ? (r.y2025 ? ' · 2025: ' + F.int(r.y2025) + ' (' + sign1(r.val / r.y2025 - 1) + ')' : '') : (r.meta ? ' · meta ' + F.int(r.meta) + ' (' + pct(r.val / r.meta) + ')' : '')) + (r.proy ? ' · proyección' : '')); })
      .on('mouseleave', () => tip.style('opacity', 0));
    const line = d3.line().defined((r) => r.v != null).x((r) => x(r.mes) + x.bandwidth() / 2).y((r) => y(r.v));
    if (!RL) svg.append('path').attr('d', line(e.map((r) => ({ mes: r.mes, v: r.meta })))).attr('fill', 'none').attr('stroke', 'var(--gold)').attr('stroke-width', 2.5);
    svg.append('g').selectAll('circle').data(RL ? [] : e.filter((r) => r.meta)).join('circle').attr('cx', (r) => x(r.mes) + x.bandwidth() / 2).attr('cy', (r) => y(r.meta)).attr('r', 3).attr('fill', 'var(--gold)');
    svg.append('path').attr('d', line(e.map((r) => ({ mes: r.mes, v: r.y2025 })))).attr('fill', 'none').attr('stroke', 'var(--cds-chart-muted)').attr('stroke-width', 2).attr('stroke-dasharray', '4 4');
    svg.append('g').selectAll('text').data(e).join('text').attr('x', (r) => x(r.mes) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text((r) => MES[r.mes - 1]);
    const lg = d3.select(host).append('div').attr('class', 'legend');
    (RL ? [['2026 arriba de 2025', 'var(--g)'], ['2026 abajo de 2025', 'color-mix(in srgb, var(--color-bad) 75%, var(--color-panel))'], ['2025', 'var(--cds-chart-muted)']]
      : [['2026 llegó a la meta', 'var(--g)'], ['2026 abajo de la meta', 'color-mix(in srgb, var(--color-bad) 75%, var(--color-panel))'], ['Meta 2026', 'var(--gold)'], ['2025', 'var(--cds-chart-muted)']]).concat(nv ? [[MES[mEn - 1].replace(/^./, (c) => c.toUpperCase()) + ' en curso (proyección)', 'color-mix(in srgb, var(--g) 35%, transparent)']] : []).forEach(([t, c]) => { const s = lg.append('span'); s.append('i').style('background', c); s.append('span').text(t); });
  });
  dash.draw('empCump', (host) => {
    host.replaceChildren();
    if (esReal()) {
      const e2 = emp().filter((r) => r.real != null && !r.parcial && r.y2025); if (!e2.length) return;
      const mx = Math.max(0.15, ...e2.map((r) => Math.abs(r.real / r.y2025 - 1)));
      e2.forEach((r) => { const v = r.real / r.y2025 - 1; const row = el('div', 'cumrow'); row.append(el('span', null, MES[r.mes - 1]));
        const bar = el('div', 'cumbar'); const f = el('i'); const w = Math.abs(v) / mx * 50; f.style.width = w + '%'; f.style.left = (v >= 0 ? 50 : 50 - w) + '%'; f.style.background = v >= 0 ? 'var(--color-ok)' : 'var(--color-bad)';
        const mk = el('em'); mk.style.left = '50%'; bar.append(f, mk); row.append(bar, el('b', v >= 0 ? 'ok' : 'bad', sign1(v))); host.append(row); });
      host.append(el('p', 'note', 'La raya del centro es igual que el año pasado. Verde a la derecha: creció; rojo a la izquierda: cayó.'));
      return;
    }
    const e = emp().filter((r) => r.real != null && r.meta); if (!e.length) return;
    e.forEach((r) => {
      const v = r.real / r.meta; const row = el('div', 'cumrow');
      row.append(el('span', null, MES[r.mes - 1]));
      const bar = el('div', 'cumbar'); const f = el('i'); f.style.width = Math.min(100, v / 1.3 * 100) + '%'; f.style.background = v >= 1 ? 'var(--color-ok)' : v >= 0.9 ? 'var(--color-warn)' : 'var(--color-bad)';
      const mk = el('em'); mk.style.left = (1 / 1.3 * 100) + '%'; bar.append(f, mk);
      row.append(bar, el('b', v >= 1 ? 'ok' : v >= 0.9 ? 'warn' : 'bad', pct(v))); host.append(row);
    });
    host.append(el('p', 'note', 'La raya es el 100% de la meta. Verde: la pasó; amarillo: 90-99%; rojo: menos de 90%.'));
  });
  dash.draw('empTabla', (host) => {
    host.replaceChildren(); const e = emp(); if (!e.length) return;
    const t = el('table', 'cpn-t'); const hr = el('tr');
    const cols = window.CPN.empTipo === 'Real' ? ['Mes', '2025', 'Real 2026', 'vs año pasado', 'Diferencia', '2024', '2023'] : ['Mes', 'Meta', 'Híbrida 2026', '% meta', '2025', 'vs 2025'];
    cols.forEach((c, i) => hr.append(el('th', i ? 'num' : null, c))); t.append(el('thead')); t.tHead.append(hr);
    const tb = el('tbody');
    const enc = window.CPN.empTipo === 'Real' ? mesEnCurso() : null;
    e.forEach((r) => {
      const tr = el('tr'); const f = (v) => (v == null ? '—' : F.int(v));
      // Mes en curso (Willy, 18-nov-2026): acumulado al día contra la meta y contra 2025 al mismo avance del mes
      if (esReal()) {
        const enC = enc && r.mes === enc.mes && (r.real == null || r.parcial);
        const real = enC ? enc.hl : r.real; const base = enC ? (r.y2025 && enc.esperado ? r.y2025 * enc.esperado : null) : r.y2025;
        const v = real != null && base ? real / base - 1 : null;
        const c = (txt, sub, cls) => { const td = el('td', 'num' + (cls ? ' ' + cls : ''), txt); if (sub) td.append(el('br'), el('small', null, sub)); return td; };
        const m = el('td', null, MES[r.mes - 1]); if (enC) m.append(el('br'), el('small', null, 'al ' + enc.corte));
        tr.append(m, c(f(r.y2025), enC && base ? f(base) + ' a esta fecha' : null), c(f(real), enC ? 'acumulado' : null), c(v == null ? '—' : sign1(v), enC ? 'mismo avance' : null, v == null ? '' : v >= 0 ? 'ok' : 'bad'),
          c(v == null ? '—' : (real - base >= 0 ? '+' : '−') + F.int(Math.abs(real - base))), el('td', 'num', f(r.y2024)), el('td', 'num', f(r.y2023)));
        if (enC) tr.style.background = 'color-mix(in srgb, var(--gold) 8%, transparent)';
        tb.append(tr); return;
      }
      if (enc && r.mes === enc.mes && (r.real == null || r.parcial)) {
        const pm = r.meta ? enc.hl / r.meta : null, rel = pm != null && enc.esperado ? pm / enc.esperado : null;
        const base25 = r.y2025 ? r.y2025 * enc.esperado : null, v = base25 ? enc.hl / base25 - 1 : null;
        const c = (txt, sub, cls) => { const td = el('td', 'num' + (cls ? ' ' + cls : ''), txt); if (sub) { td.append(el('br'), el('small', null, sub)); } return td; };
        tr.append(c(MES[r.mes - 1], 'al ' + enc.corte, null), c(f(r.meta)), c(f(enc.hl), 'acumulado', null));
        tr.firstChild.className = '';
        tr.append(c(pm == null ? '—' : pct(pm), 'esperado ' + pct(enc.esperado), rel == null ? '' : rel >= 1 ? 'ok' : rel >= 0.9 ? 'warn' : 'bad'));
        tr.append(c(f(r.y2025), base25 ? f(base25) + ' a esta fecha' : null));
        tr.append(c(v == null ? '—' : sign(v), 'mismo avance', v == null ? '' : v >= 0 ? 'ok' : 'bad'));
        tr.style.background = 'color-mix(in srgb, var(--gold) 8%, transparent)';
        if (window.CPN.empTipo === 'Real') tr.append(el('td', 'num', f(r.y2024)), el('td', 'num', f(r.y2023)));
        tb.append(tr); return;
      }
      tr.append(el('td', null, MES[r.mes - 1]), el('td', 'num', f(r.meta)), el('td', 'num', f(r.real)));
      const pm = r.real != null && r.meta ? r.real / r.meta : null; tr.append(el('td', 'num ' + (pm == null ? '' : pm >= 1 ? 'ok' : pm >= 0.9 ? 'warn' : 'bad'), pm == null ? '—' : pct(pm)));
      tr.append(el('td', 'num', f(r.y2025)));
      const v = r.real != null && r.y2025 ? r.real / r.y2025 - 1 : null; tr.append(el('td', 'num ' + (v == null ? '' : v >= 0 ? 'ok' : 'bad'), v == null ? '—' : sign(v)));
      if (window.CPN.empTipo === 'Real') tr.append(el('td', 'num', f(r.y2024)), el('td', 'num', f(r.y2023)));
      tb.append(tr);
    });
    t.append(tb); host.append(t);
    if (enc) host.append(el('p', 'note', MES[enc.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' va en curso: ' + F.int(enc.hl) + ' Hl acumulados al ' + enc.corte + ' (7 rutas de Power Sales + Ruta 5 de la megabase), ' + F.int(enc.dias) + ' días hábiles. Contra 2025 se compara con lo que se llevaba al mismo avance del mes; a este ritmo cerraríamos en ' + F.int(enc.proy) + ' Hl. Se actualiza cada noche.'));
  });
  dash.draw('empRutas', (host) => {
    host.replaceChildren(); const RL = esReal(); const er = rows('empresa_ruta').filter((r) => r.real != null && (RL ? r.real2025 : r.meta)); if (!er.length) return;
    const meses = [...new Set(er.map((r) => r.mes))].sort((a, b) => a - b); const rutas = ['Ruta 1', 'Ruta 2', 'Ruta 3', 'Ruta 4', 'Ruta 5', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
    const t = el('table', 'cpn-t heat'); const hr = el('tr'); hr.append(el('th', null, 'Ruta')); meses.forEach((m) => hr.append(el('th', 'num', MES[m - 1]))); hr.append(el('th', 'num', 'Año')); t.append(el('thead')); t.tHead.append(hr);
    const tb = el('tbody');
    rutas.forEach((ru) => {
      const tr = el('tr'); const n = el('td', null, ru); n.style.fontWeight = '600'; n.style.color = rc(ru); tr.append(n);
      let sr = 0, sm = 0;
      meses.forEach((m) => {
        const r = er.find((x) => x.ruta === ru && x.mes === m); const den = r ? (RL ? r.real2025 : r.meta) : 0; const v = r ? r.real / den : null; if (r) { sr += r.real; sm += den; }
        const td = el('td', 'num', v == null ? '—' : RL ? sign1(v - 1) : pct(v)); if (v != null) { td.style.background = v >= 1 ? 'color-mix(in srgb, var(--color-ok) ' + Math.min(60, 15 + (v - 1) * 120) + '%, transparent)' : 'color-mix(in srgb, var(--color-bad) ' + Math.min(60, 10 + (1 - v) * 120) + '%, transparent)'; }
        tr.append(td);
      });
      const v = sm ? sr / sm : null; const td = el('td', 'num', v == null ? '—' : RL ? sign1(v - 1) : pct(v)); td.style.fontWeight = '700'; tr.append(td);
      tb.append(tr);
    });
    t.append(tb); host.append(t);
  });
  document.querySelectorAll('[data-emp]').forEach((b) => b.addEventListener('click', () => {
    window.CPN.empTipo = b.getAttribute('data-emp');
    document.querySelectorAll('[data-emp]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    ['empTitulo', 'empTake', 'empTiles', 'empChart', 'empCump', 'empTabla', 'empRutas'].forEach((n) => dash.draw(n));
  }));

  /* ---------- PRODUCTOS: cartera (pastel) ---------- */
  window.CPN.carteraRuta = window.CPN.carteraRuta || '';
  window.CPN.carteraFuente = window.CPN.carteraFuente || 'mes';
  dash.draw('carteraPie', (host) => {
    const ru = window.CPN.carteraRuta, src = window.CPN.carteraFuente; const by = {};
    if (src === 'mes') rows('marcas').filter((r) => (!ru || r.ruta === ru) && (RUTAS7.includes(r.ruta) || r.ruta === 'Ruta 5')).forEach((r) => { by[r.marca] = (by[r.marca] || 0) + r.hl; });
    else rows('productos').filter((r) => (!ru || r.ruta === ru) && (RUTAS7.includes(r.ruta) || r.ruta === 'Ruta 5')).forEach((r) => { by[r.marca] = (by[r.marca] || 0) + r.hlMes3; });
    let items = Object.entries(by).filter(([, v]) => v > 0).map(([k, v]) => ({ label: k, value: v, color: window.CPN.brandColor[k] || '#9AA0A6' })).sort((a, b) => b.value - a.value);
    if (items.length > 8) { const o = items.slice(8).reduce((a, x) => a + x.value, 0); items = items.slice(0, 8).concat([{ label: 'Otras', value: o, color: '#9AA0A6' }]); }
    const tot = items.reduce((a, x) => a + x.value, 0);
    window.CPN.donut(host, items, F.hl(tot), src === 'mes' ? 'Hl en el mes' : 'Hl al mes');
  });
  const bindSel = (attr, key, draw) => document.querySelectorAll('[' + attr + ']').forEach((b) => b.addEventListener('click', () => {
    window.CPN[key] = b.getAttribute(attr);
    document.querySelectorAll('[' + attr + ']').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw.forEach((n) => dash.draw(n));
  }));
  bindSel('data-cartera', 'carteraRuta', ['carteraPie']);
  bindSel('data-cfuente', 'carteraFuente', ['carteraPie']);

  /* ---------- CLIENTES y CANALES: pasteles ---------- */
  dash.draw('cliPie', (host) => {
    const ru = (document.getElementById('cli-ruta') || {}).value || '';
    const cl = rows('clientes').filter((c) => (!ru || c.ruta === ru) && c.estado !== 'Inactivo');
    const col = { Creciendo: 'var(--color-ok)', Estable: '#7FA88E', Nuevo: '#2C6FB3', 'En riesgo': 'var(--color-warn)', Perdido: 'var(--color-bad)' };
    const items = Object.keys(col).map((k) => ({ label: k, value: cl.filter((c) => c.estado === k).length, color: col[k] })).filter((x) => x.value);
    window.CPN.donut(host, items, F.int(cl.length), 'clientes');
  });
  dash.draw('cliRiesgoRuta', (host) => {
    host.replaceChildren(); const cl = rows('clientes').filter((c) => ['En riesgo', 'Perdido'].includes(c.estado) && RUTAS7.includes(c.ruta)); if (!cl.length) return;
    const rr = RUTAS7.map((r) => ({ ruta: r, v: cl.filter((c) => c.ruta === r).reduce((a, c) => a + (c.ventaPerdidaMes || 0), 0), n: cl.filter((c) => c.ruta === r).length })).sort((a, b) => b.v - a.v);
    window.CPN.bars(host, rr, 'ruta', 'v', { fmt: (v) => '$' + F.int(v / 1000) + 'k', label: (r) => r.ruta.replace('Ruta ', 'R'), color: 'var(--color-bad)' });
  });
  ['cli-ruta'].forEach((id) => { const x = document.getElementById(id); if (x) x.addEventListener('change', () => dash.draw('cliPie')); });
  dash.draw('canPie', (host) => {
    const can = rows('canales').filter((c) => c.hlMes3 > 0);
    const pal = ['#0E5A33', '#C98A0B', '#2C6FB3', '#B3262D', '#7C5CDB', '#6B7280'];
    window.CPN.donut(host, can.map((c, i) => ({ label: c.canal, value: c.hlMes3, color: pal[i % pal.length] })), F.int(can.reduce((a, c) => a + c.hlMes3, 0)), 'Hl al mes');
  });
  dash.draw('canMargenPie', (host) => {
    const can = rows('canales').filter((c) => c.utilMes > 0);
    const pal = ['#0E5A33', '#C98A0B', '#2C6FB3', '#B3262D', '#7C5CDB', '#6B7280'];
    window.CPN.donut(host, can.map((c, i) => ({ label: c.canal, value: c.utilMes, color: pal[i % pal.length] })), '$' + F.int(can.reduce((a, c) => a + c.utilMes, 0) / 1000) + 'k', 'margen al mes');
  });

  /* ---------- HOY: gráfica de días ---------- */
  dash.draw('hoyDias', (host) => {
    const g = rows('porDia'); if (!g.length) { host.replaceChildren(); return; }
    window.CPN.bars(host, g, 'fecha', 'hl', { fmt: F.hl, label: (r) => F.dia(r.fecha).split(' ').slice(0, 2).join(' '), ref: (one('mesRuta', 'TOTAL') || {}).metaDia });
  });
  dash.draw('hoyRutasPie', (host) => {
    const t = rows('resumenDia').filter((r) => r.ruta !== 'TOTAL');
    window.CPN.donut(host, t.map((r) => ({ label: r.ruta, value: r.hl, color: rc(r.ruta) })), F.hl(t.reduce((a, r) => a + r.hl, 0)), 'Hl ayer');
  });

  /* ---------- BONO: selector de producto ---------- */
  bindSel('data-bono', 'bonoSel', ['bonoProd', 'bonoTitulo', 'bonoTake', 'bonoTiles', 'bonoCarrera']);

  /* ---------- Navegación ---------- */
  const TIT = { supervision: ['Supervisión', 'Censo de mercado: avance diario del Supervisor'], conciliacion: ['Conciliación', 'Lo que debes, lo que te deben y lo que entró al banco'], inventarios: ['Inventario', 'Almacenes PN y Mixtequilla y carga abordo de cada ruta'], programacion: ['Pronóstico y programación', 'Viajes de la S+2 y calendario de días de inventario'], mercado: ['Mapa de mercado', 'Dónde están y cómo van los clientes'], cierre: ['Cierre del mes', 'El mes en una hoja'], tickets: ['Tickets', 'Por ruta, cliente, día, semana y mes'], hoy: ['Hoy', 'Hoja del día'], hallazgos: ['Hallazgos', 'Análisis de la IA y liquidación día por día'], empresa: ['Empresa', 'Cómo vamos mes con mes'], global: ['Rutas', 'Último día y avance del mes'], ruta: ['Ruta por ruta', 'Detalle de cada vendedor'], semana: ['Ventas', 'La semana, ventas por cliente y tickets'], temporada: ['Temporada', '2026 contra 2025'], clientes: ['Clientes', 'En riesgo, perdidos y qué ofrecer'], foco: ['Productos', 'Cartera, penetración y foco'], canales: ['Canales', 'Dónde se vende y cuánto deja'], utilidad: ['Margen', 'Cuánto deja cada ruta y marca'], bono: ['Bono', 'Carrera del mes'], mapa: ['Mapa', 'Visitas con GPS'], flotilla: ['Flotilla', 'Motum'] };
  const side = document.getElementById('side'); const veil = document.getElementById('veil');
  const cerrar = () => { if (side) side.classList.remove('open'); if (veil) veil.hidden = true; };
  document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => {
    // (Willy, 12-dic-2026) Tickets va dentro de Ventas; Almacén e Inventario de Operación van en Almacén › Inventario; Envase eliminado
    const ALIAS = { tickets: 'semana', abasto: 'inventarios', inventario: 'inventarios', envase: 'hoy' };
    const v = ALIAS[b.getAttribute('data-vista')] || b.getAttribute('data-vista'); const t = TIT[v] || [v, ''];
    window.CPN.vista = v;
    document.querySelectorAll('[data-vista-sec]').forEach((s) => { s.hidden = s.getAttribute('data-vista-sec') !== v; });
    document.querySelectorAll('[data-vista]').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-vista') === v)));
    const a = document.getElementById('top-tit'), s = document.getElementById('top-sub'); if (a) a.textContent = t[0]; if (s) s.textContent = t[1];
    cerrar(); window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }));
  const mb = document.getElementById('btn-menu'); if (mb) mb.addEventListener('click', () => { side.classList.add('open'); veil.hidden = false; });
  const mas = document.getElementById('btn-mas'); if (mas) mas.addEventListener('click', () => { side.classList.add('open'); veil.hidden = false; });
  if (veil) veil.addEventListener('click', cerrar);
})();

/* Gasto variable: por ruta y mes con mes */
(function () {
  const F = window.CPN.fmt;
  const rows = (id) => (dash.data(id).status === 'ok' ? dash.data(id).data : []);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const R7 = ['Ruta 1', 'Ruta 2', 'Ruta 3', 'Ruta 4', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  dash.draw('gvCorte', (e) => { const g = rows('gastovar')[0]; e.textContent = g ? g.corte.split('-').reverse().join('/') : '—'; });
  dash.draw('gvRutas', (host) => {
    host.replaceChildren(); const g = rows('gastovar').filter((r) => R7.concat(['Ruta 5']).includes(r.ruta)); const u = {}; rows('utilruta').forEach((r) => { u[r.ruta] = r.utilHl; }); if (!g.length) return;
    const max = d3.max(g, (r) => Math.max(r.gastoHl, u[r.ruta] || 0));
    g.sort((a, b) => b.gastoHl - a.gastoHl).forEach((r) => {
      const row = el('div', 'gvrow'); const n = el('span', 'chip'); const sw = el('i'); sw.style.background = window.CPN.routeColor[r.ruta] || '#6B7280'; n.append(sw, el('span', null, r.ruta));
      const bars = el('div', 'gvbars');
      const b1 = el('div', 'bar'); const f1 = el('i'); f1.style.width = (r.bonifHl / max * 100) + '%'; f1.style.background = '#C98A0B'; const f2 = el('i'); f2.style.width = (r.promoHl / max * 100) + '%'; f2.style.background = '#E2B04A'; b1.append(f1, f2);
      const b2 = el('div', 'bar thin'); const f3 = el('i'); f3.style.width = ((u[r.ruta] || 0) / max * 100) + '%'; f3.style.background = 'var(--g)'; b2.append(f3);
      bars.append(b1, b2);
      const v = el('span', 'gvv'); v.append(el('b', null, F.money(r.gastoHl)), el('small', null, 'margen ' + F.money(u[r.ruta] || 0)));
      row.append(n, bars, v); host.append(row);
    });
    const lg = el('div', 'legend'); [['Bonificación', '#C98A0B'], ['Promoción', '#E2B04A'], ['Margen por Hl', 'var(--g)']].forEach(([t, c]) => { const s = el('span'); const i = el('i'); i.style.background = c; s.append(i, el('span', null, t)); lg.append(s); }); host.append(lg);
  });
  dash.draw('gvMeses', (host) => {
    host.replaceChildren(); const m = rows('gastovar_mes').filter((r) => r.anio === 2026); if (!m.length) return;
    const p25 = {}; rows('gastovar_mes').filter((r) => r.anio === 2025).forEach((r) => { p25[r.mes] = r; });
    const W = Math.max(300, host.clientWidth || 560), H = 240, mg = { t: 16, r: 40, b: 26, l: 44 };
    const svg = d3.select(host).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`);
    const x = d3.scaleBand(m.map((r) => r.mes), [mg.l, W - mg.r]).padding(0.25);
    const y = d3.scaleLinear([0, d3.max(m, (r) => r.gasto) * 1.15], [H - mg.b, mg.t]);
    const y2 = d3.scaleLinear([0, d3.max(m, (r) => r.gastoHl) * 1.3], [H - mg.b, mg.t]);
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y).attr('y2', y).attr('stroke', 'var(--cds-chart-grid)');
    svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', mg.l - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 10).attr('fill', 'var(--color-fg-muted)').text((v) => '$' + F.int(v / 1e6 * 10) / 10 + 'M');
    const tip = d3.select(host).append('div').attr('class', 'tip').style('opacity', 0);
    const g = svg.append('g').selectAll('g').data(m).join('g');
    g.append('rect').attr('x', (r) => x(r.mes)).attr('width', x.bandwidth()).attr('y', (r) => y(r.bonificacion)).attr('height', (r) => y(0) - y(r.bonificacion)).attr('fill', '#C98A0B');
    g.append('rect').attr('x', (r) => x(r.mes)).attr('width', x.bandwidth()).attr('y', (r) => y(r.gasto)).attr('height', (r) => y(r.bonificacion) - y(r.gasto)).attr('fill', '#E2B04A').attr('rx', 2);
    g.on('mousemove', (ev, r) => { const [px, py] = d3.pointer(ev, host); tip.style('opacity', 1).style('left', Math.min(px + 10, W - 200) + 'px').style('top', (py - 30) + 'px').text(MES[r.mes - 1] + ': ' + F.money(r.gasto) + ' (' + F.money(r.gastoHl) + '/Hl, ' + F.pct(r.pctIngreso) + ' del ingreso)' + (p25[r.mes] ? ' · 2025: ' + F.money(p25[r.mes].gasto) : '')); }).on('mouseleave', () => tip.style('opacity', 0));
    const line = d3.line().x((r) => x(r.mes) + x.bandwidth() / 2).y((r) => y2(r.gastoHl));
    svg.append('path').attr('d', line(m)).attr('fill', 'none').attr('stroke', 'var(--color-bad)').attr('stroke-width', 2);
    svg.append('g').selectAll('circle').data(m).join('circle').attr('cx', (r) => x(r.mes) + x.bandwidth() / 2).attr('cy', (r) => y2(r.gastoHl)).attr('r', 3).attr('fill', 'var(--color-bad)');
    svg.append('g').selectAll('text').data(m).join('text').attr('x', (r) => x(r.mes) + x.bandwidth() / 2).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text((r) => MES[r.mes - 1]);
    const lg = d3.select(host).append('div').attr('class', 'legend');
    [['Bonificación', '#C98A0B'], ['Promoción', '#E2B04A'], ['Gasto por Hl', 'var(--color-bad)']].forEach(([t, c]) => { const s = lg.append('span'); s.append('i').style('background', c); s.append('span').text(t); });
    const ult = m[m.length - 1]; if (ult && (ult.parcial != null ? ult.parcial : ult.hl < 2000)) host.append(el('p', 'note', MES[ult.mes - 1].replace(/^./, (c) => c.toUpperCase()) + ' todavía no está completo en el archivo de Heineken.'));
  });
})();
