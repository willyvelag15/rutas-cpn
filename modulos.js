/* Módulos de decisión: Hoy, Clientes, Productos, Canales, Utilidad, Bono, Temporada, mapa del mes y costo de flotilla. */
(function () {
  const F = window.CPN.fmt;
  const D = (id) => dash.data(id);
  const ok = (id) => D(id).status === 'ok';
  const rows = (id) => (ok(id) ? D(id).data : []);
  const one = (id, ruta) => rows(id).find((r) => r.ruta === ruta);
  const RUTAS7 = ['Ruta 1', 'Ruta 2', 'Ruta 3', 'Ruta 4', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const kv = (parent, items) => items.forEach(([k, v, cls]) => { const d = el('div'); d.append(el('span', null, k)); const b = el('b', cls || null, v); d.append(b); parent.append(d); });
  const tile = (parent, k, v, s) => { const d = el('div', 'ht'); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); parent.append(d); };
  const money = (v) => F.money(v);
  const pct = (v) => F.pct(v);
  const hl = (v) => F.hl(v);
  const sign = (v) => (v >= 0 ? '+' : '') + F.pct(v);
  const rutaColor = (r) => window.CPN.routeColor[r] || '#6B7280';

  /* ---------- cálculos compartidos ---------- */
  dash.calc('bonoRuta', {
    inputs: ['diario', 'bono', 'metas'],
    fn: (diario, bono, metas) => {
      const n = new Set(diario.map((r) => r.fecha)).size;
      const all = [];
      bono.forEach((b) => {
        const out = RUTAS7.map((ru) => {
          const cajas = diario.filter((r) => r.ruta === ru).reduce((a, r) => a + (r[b.campo] || 0), 0);
          const proy = n ? cajas / n * 25 : 0;
          const m = metas.find((x) => x.ruta === ru) || {};
          return { id: b.id, ruta: ru, vendedor: m.vendedor || '', cajas, proyeccion: proy, minimo: b.minimo, normal: b.normal[ru] || 0, falta: Math.max(0, b.minimo - cajas), llega: proy >= b.minimo };
        }).sort((a, b2) => b2.cajas - a.cajas || b2.normal - a.normal);
        out.forEach((r, i) => { r.lugar = i + 1; });
        all.push(...out);
      });
      return all;
    },
  });

  dash.calc('margenMes', {
    inputs: ['diario', 'utilruta'],
    fn: (diario, utilruta) => {
      const u = {}; utilruta.forEach((r) => { u[r.ruta] = r.utilHl; });
      return diario.map((r) => ({ fecha: r.fecha, ruta: r.ruta, hl: r.hl, margen: r.hl * (u[r.ruta] || 800) }));
    },
  });

  dash.calc('gvDia', {
    inputs: ['diario', 'gastovar'],
    fn: (diario, gastovar) => {
      const g = {}; gastovar.forEach((r) => { g[r.ruta] = r; });
      const prom = gastovar.length ? gastovar.reduce((a, r) => a + r.gasto, 0) / gastovar.reduce((a, r) => a + r.hl, 0) : 0;
      return diario.map((r) => { const x = g[r.ruta]; const b = x ? x.bonifHl : prom / 2, p = x ? x.promoHl : prom / 2; return { fecha: r.fecha, ruta: r.ruta, hl: r.hl, bonificacion: r.hl * b, promocion: r.hl * p, gasto: r.hl * (b + p) }; });
    },
  });

  /* ---------- HOY ---------- */
  function datosHoy() {
    const t = one('resumenDia', 'TOTAL'), m = one('mesRuta', 'TOTAL');
    if (!t || !m) return null;
    const dia = rows('resumenDia').filter((r) => r.ruta !== 'TOTAL');
    const margenAyer = rows('margenMes').filter((r) => r.fecha === t.fecha).reduce((a, r) => a + r.margen, 0);
    const gvAyer = rows('gvDia').filter((r) => r.fecha === t.fecha).reduce((a, r) => a + r.gasto, 0);
    return { t, m, dia, margenAyer, gvAyer };
  }

  dash.draw('hoyFecha', (e) => { const x = datosHoy(); e.textContent = x ? 'venta del ' + F.largo(x.t.fecha) : '—'; });
  // (24-dic-2026, Willy: "el número grande no me dice nada") HOY rediseñado: dónde va el mes contra la meta y el calendario,
  // cómo nos fue ayer y qué falta, sin frases de adorno
  const MESN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const estadoMes = (m) => { const r = m.esperado ? m.avance / m.esperado : 1; return r >= 1 ? ['ok', 'Al ritmo de la meta'] : r >= 0.9 ? ['warn', 'Un poco abajo del ritmo'] : ['bad', 'Abajo del ritmo de la meta']; };
  dash.draw('hoyTitulo', (e) => {
    const x = datosHoy(); e.replaceChildren(); if (!x) { e.textContent = '—'; return; }
    const mes = MESN[new Date(x.t.fecha + 'T12:00').getMonth()];
    const [cls, txt] = estadoMes(x.m);
    e.append(document.createTextNode(mes.replace(/^./, (c) => c.toUpperCase()) + ' va en ' + F.int(x.m.hlMes) + ' de ' + F.int(x.m.metaHl) + ' Hl'), el('span', 'hoy-chip ' + cls, txt));
  });
  dash.draw('hoyTake', (e) => {
    const x = datosHoy(); e.replaceChildren(); if (!x) { e.textContent = '—'; return; }
    const m = x.m; const cap = (v) => Math.max(0, Math.min(100, v * 100));
    const bar = el('div', 'hoy-bar'); const fill = el('i', 'hoy-fill'); fill.style.width = cap(m.avance) + '%';
    const proy = el('i', 'hoy-proy'); proy.style.width = cap(m.proyeccion / m.metaHl) + '%';
    const cal = el('em', 'hoy-cal'); cal.style.left = cap(m.esperado) + '%'; cal.title = 'Donde deberíamos ir según el calendario';
    bar.append(proy, fill, cal);
    const ley = el('div', 'hoy-ley');
    [['hoy-sw-fill', 'Llevamos ' + pct(m.avance)], ['hoy-sw-cal', 'Deberíamos ir en ' + pct(m.esperado)], ['hoy-sw-proy', 'A este ritmo cerramos en ' + F.int(m.proyeccion) + ' Hl (' + pct(m.proyeccion / m.metaHl) + ')']]
      .forEach(([c, t]) => { const sp = el('span'); sp.append(el('i', c), document.createTextNode(t)); ley.append(sp); });
    e.append(bar, ley);
  });
  dash.draw('hoyTiles', (e) => {
    const x = datosHoy(); e.replaceChildren(); if (!x) return;
    const m = x.m; const mesI = new Date(x.t.fecha + 'T12:00').getMonth();
    const E25 = rows('empresa').find((r) => r.tipo === 'Real' && r.mes === mesI + 1);
    const base25 = E25 && E25.y2025 && m.esperado ? E25.y2025 * m.esperado : null;
    const quedan = Math.max(0, 25 - (m.diasTrans || 0));
    const bloque = (tit, filas) => { const b = el('div', 'hoy-blk'); b.append(el('h4', null, tit)); filas.filter(Boolean).forEach(([k, v, c]) => { const r = el('div', 'hoy-row'); r.append(el('span', null, k), el('b', c || null, v)); b.append(r); }); e.append(b); };
    const BD = (rows('bonifdia') || [])[0]; const bd = BD && (BD.dias || []).find((d) => d[0] === x.t.fecha);   // (24-dic) lo que de verdad se dio ayer, de los tickets
    bloque('Ayer · ' + F.dia(x.t.fecha), [['Venta', money(x.t.venta)], ['Hectolitros', hl(x.t.hl) + ' Hl', m.faltaPorDia && x.t.hl >= m.faltaPorDia ? 'ok' : ''], ['Margen', money(x.margenAyer)], ['Bonificación y promoción', money(bd ? bd[1] + bd[2] : x.gvAyer)]]);
    bloque('El mes', [['Acumulado', F.int(m.hlMes) + ' Hl'], base25 ? ['Contra el año pasado', (m.hlMes / base25 - 1 >= 0 ? '+' : '') + Math.round((m.hlMes / base25 - 1) * 100) + '% · ' + F.int(base25) + ' Hl', m.hlMes >= base25 ? 'ok' : 'bad'] : null, ['Cierre proyectado', F.int(m.proyeccion) + ' Hl'], E25 && E25.y2025 ? [MESN[mesI].replace(/^./, (c) => c.toUpperCase()) + ' 2025 completo', F.int(E25.y2025) + ' Hl'] : null]);
    bloque('Para llegar a la meta', [['Faltan', F.int(Math.max(0, m.metaHl - m.hlMes)) + ' Hl'], ['Días de venta que quedan', String(quedan)], ['Hay que vender por día', hl(m.faltaPorDia) + ' Hl', m.faltaPorDia > x.t.hl * 1.5 ? 'bad' : ''], ['Ayer vendimos', hl(x.t.hl) + ' Hl']]);
  });

  // (Willy, 29-nov-2026) "Qué hacer hoy" = qué resolver hoy de los hallazgos (nada general de efectividad, meta o atraso)
  dash.draw('hoyAcciones', (ol) => {
    ol.replaceChildren();
    const acc = [];
    const vend = {}; rows('diario').forEach((r) => { vend[r.ruta] = r.vendedor; });
    const H = window.CPN_HAL ? window.CPN_HAL.deAdmin((n) => rows(n)) : [];
    const fuera = (x) => /cintur/i.test(x.tipo) || (x.ruta === 5 && /dos tickets|duplicad/i.test(x.tipo)) || x.cat === 'clientes' || /^cerca$|dispositivo|no subió/i.test(x.tipo);
    const fechas = H.map((x) => String(x.fecha || '').slice(0, 10)).filter(Boolean).sort();
    const ult = fechas[fechas.length - 1];
    const desde = ult ? new Date(new Date(ult + 'T12:00').getTime() - 86400000).toISOString().slice(0, 10) : '';
    H.filter((x) => !fuera(x) && (x.grav === 'alta' || x.grav === 'media') && String(x.fecha || '').slice(0, 10) >= desde).forEach((x) => {
      const que = x.accion ? x.accion.replace(/^(URGENTE|Revisar):\s*/i, '') : '';
      acc.push({ p: (x.grav === 'alta' ? 100 : 60) + Math.min(30, (x.monto || 0) / 1000), tag: x.ruta ? 'Ruta ' + x.ruta : (x.cat === 'envase' ? 'Envase' : 'Bodega'),
        k: x.clienteId ? x.ruta + '|' + x.clienteId + '|' + String(x.fecha).slice(0, 10) : null, cab: x.cliente ? x.cliente + ' — ' : '', tipos: [x.tipo],
        cola: (x.fecha ? ' (' + F.dia(String(x.fecha).slice(0, 10)) + (x.hora && !x.clienteId ? ' ' + x.hora : '') + ')' : '') + (x.monto ? ' · ' + money(x.monto) : '') + '.',
        que: que || (x.detalle || '') });
    });
    // Recorridos del último día: visitas registradas sin ir y clientes que le tocaban y el camión ni pasó
    const R = rows('recorridos_dia'); const uR = R.map((o) => o.fecha).sort().slice(-1)[0];
    R.filter((o) => o.fecha === uR).forEach((o) => {
      const malas = (o.v || []).filter((x) => x.est === 'lote' || x.est === 'no');
      const rojas = (o.faltan || []).filter((f) => f.est === 'nopar' || f.est === 'nopaso');
      const ru = 'Ruta ' + o.ruta, ve = vend[ru] || '';
      if (malas.length) acc.push({ p: 95 + malas.length, tag: ru, txt: malas.length + ' visita' + (malas.length > 1 ? 's' : '') + ' registrada' + (malas.length > 1 ? 's' : '') + ' sin que el camión fuera (' + F.dia(uR) + '): ' + malas.slice(0, 4).map((x) => x.cli).join(', ') + (malas.length > 4 ? '…' : '') + '.',
        que: 'Preguntar a ' + (ve || 'el vendedor') + ' y llamar a esos clientes para confirmar si los visitó. Detalle en Operación › Recorridos.' });
      if (rojas.length) acc.push({ p: 75, tag: ru, txt: rojas.length + ' cliente' + (rojas.length > 1 ? 's' : '') + ' que le tocaba' + (rojas.length > 1 ? 'n' : '') + ' y el camión ni se bajó: ' + rojas.slice(0, 4).map((f) => f.cli).join(', ') + (rojas.length > 4 ? '…' : '') + '.',
        que: 'Que ' + (ve || 'el vendedor') + ' los visite hoy.' });
    });
    // un renglón por cliente y día aunque tenga varios hallazgos
    const uno = new Map();
    acc.forEach((a) => { const k = a.k || Math.random(); const u = uno.get(k); if (!u) { uno.set(k, a); return; }
      u.p = Math.max(u.p, a.p); u.tipos.push(...a.tipos); u.monto = Math.max(u.monto || 0, a.monto || 0); });
    const lista = [...uno.values()].map((a) => (a.tipos ? Object.assign(a, { txt: a.cab + [...new Set(a.tipos)].join(' + ') + a.cola }) : a));
    lista.sort((a, b) => b.p - a.p).slice(0, 12).forEach((a) => {
      const li = el('li'); const p = el('span', 'pill ' + (a.p >= 90 ? 'bad' : 'warn'), a.tag); if (a.tag.startsWith('Ruta')) { p.style.color = rutaColor(a.tag); }
      const t = el('span'); t.append(document.createTextNode(a.txt)); if (a.que) { t.append(el('br')); const q = el('b', null, 'Qué hacer: '); t.append(q, document.createTextNode(a.que)); }
      li.append(p, t); ol.append(li);
    });
    if (!ol.children.length) ol.append(el('li', null, 'Nada urgente que resolver hoy de los hallazgos.'));
  });

  dash.draw('hoySemana', (ul) => {
    ul.replaceChildren();
    const s = rows('semana'); if (!s.length) return;
    const t = s.find((r) => r.ruta === 'TOTAL'); const rr = s.filter((r) => r.ruta !== 'TOTAL');
    const add = (txt) => ul.append(el('li', null, txt));
    add('Semana del ' + F.dia(t.inicio) + ': ' + hl(t.hl) + ' Hl de ' + hl(t.metaSemana) + ' de meta (' + pct(t.avance) + ') con ' + t.dias + ' de 6 días.');
    add('Mejor ruta: ' + rr[0].ruta + ' (' + rr[0].vendedor + ') con ' + pct(rr[0].avance) + ' de su meta semanal.');
    const u = rr[rr.length - 1]; add('Más atrasada: ' + u.ruta + ' (' + u.vendedor + ') con ' + pct(u.avance) + '. Revisar con él su programación.');
    const cl = rows('clientes').filter((c) => RUTAS7.includes(c.ruta));
    const ries = cl.filter((c) => c.estado === 'En riesgo'); const per = cl.filter((c) => c.estado === 'Perdido');
    if (cl.length) add(ries.length + ' clientes en riesgo y ' + per.length + ' perdidos en las 7 rutas; juntos son unos ' + money(ries.concat(per).reduce((a, c) => a + c.perdidaMes, 0)) + ' de margen al mes. Repartir la lista por vendedor.');
  });

  dash.draw('hoyMes', (ul) => {
    ul.replaceChildren();
    const m = one('mesRuta', 'TOTAL'); if (!m) return;
    const add = (txt) => ul.append(el('li', null, txt));
    add('Proyección de ' + (window.CPN_MES ? window.CPN_MES() : 'el mes') + ': ' + hl(m.proyeccion) + ' Hl contra ' + F.int(m.metaHl) + ' de meta y ' + hl(m.nov25Hl) + ' de ' + (window.CPN_MES ? window.CPN_MES() : 'el mes') + ' 2025 (' + sign(m.proyeccion / m.nov25Hl - 1) + ').');
    const tp = rows('temporada').filter((r) => r.serie === 'Empresa');
    const dic = tp.find((r) => r.mes === 12), nov = tp.find((r) => r.mes === 11);
    if (dic && nov) add('Diciembre 2025 fue ' + F.int(dic.hl2025) + ' Hl, ' + sign(dic.hl2025 / nov.hl2025 - 1) + ' contra noviembre. Preparar pedido y viajes para ese salto.');
    const can = rows('canales').filter((c) => c.hlMes3 > 0 && c.activos >= 10);
    const caida = can.filter((c) => c.hlMes3_2025 > 0).sort((a, b) => a.hlMes3 / a.hlMes3_2025 - b.hlMes3 / b.hlMes3_2025)[0];
    if (caida) add('Canal con más caída: ' + caida.canal + ', ' + sign(caida.hlMes3 / caida.hlMes3_2025 - 1) + ' contra el mismo periodo de 2025 (' + caida.perdidos + ' clientes perdidos).');
    const pr = rows('productos'); const fam = {};
    pr.filter((p) => RUTAS7.includes(p.ruta)).forEach((p) => { const f = fam[p.marca] || (fam[p.marca] = { hl: 0, u: 0 }); f.hl += p.hlMes3; f.u += p.utilMes; });
    const top = Object.entries(fam).filter(([, v]) => v.hl > 5).map(([k, v]) => [k, v.u / v.hl]).sort((a, b) => b[1] - a[1])[0];
    if (top) add('La marca que más deja por hectolitro es ' + top[0] + ' (' + money(top[1]) + '/Hl). Es la mejor para promociones y para el bono.');
  });

  /* ---------- CLIENTES ---------- */
  const filtrosCli = () => ({ ruta: (document.getElementById('cli-ruta') || {}).value || '', estado: (document.getElementById('cli-estado') || {}).value || 'riesgo', q: ((document.getElementById('cli-buscar') || {}).value || '').trim().toLowerCase() });
  dash.draw('cliNota', (e) => { const mm = rows('megameta')[0]; e.textContent = mm ? 'Megabase al ' + mm.corte.split('-').reverse().join('/') + '. Compara el promedio de ' + mm.mesesUlt3.join('-') + ' contra ' + mm.mesesAntes[0] + '-' + mm.mesesAntes[mm.mesesAntes.length - 1] + '. En riesgo: no compró el último mes o bajó más de 40%. Perdido: dejó de comprar los últimos 2 meses.' : '—'; });
  dash.draw('cliKpis', (e) => {
    e.replaceChildren(); const f = filtrosCli();
    const cl = rows('clientes').filter((c) => !f.ruta || c.ruta === f.ruta); if (!cl.length) return;
    const n = (s) => cl.filter((c) => c.estado === s).length;
    kv(e, [['Activos', F.int(cl.filter((c) => !['Inactivo', 'Perdido'].includes(c.estado)).length)], ['Creciendo', F.int(n('Creciendo')), 'ok'], ['En riesgo', F.int(n('En riesgo')), 'warn'], ['Perdidos', F.int(n('Perdido')), 'bad'], ['Nuevos', F.int(n('Nuevo'))],
      ['Margen en riesgo al mes', money(cl.filter((c) => ['En riesgo', 'Perdido'].includes(c.estado)).reduce((a, c) => a + c.perdidaMes, 0)), 'bad']]);
  });
  dash.draw('cliLista', (e) => {
    e.replaceChildren(); const f = filtrosCli();
    let cl = rows('clientes').filter((c) => (!f.ruta || c.ruta === f.ruta));
    if (f.estado === 'riesgo') cl = cl.filter((c) => ['En riesgo', 'Perdido'].includes(c.estado)).sort((a, b) => b.perdidaMes - a.perdidaMes);
    else if (f.estado === 'top') cl = cl.filter((c) => c.estado !== 'Inactivo').sort((a, b) => b.utilMes - a.utilMes);
    else if (f.estado) cl = cl.filter((c) => c.estado === f.estado).sort((a, b) => b.hlMes3 - a.hlMes3);
    else cl = cl.slice().sort((a, b) => b.hlMes3 - a.hlMes3);
    if (f.q) cl = cl.filter((c) => (c.negocio + ' ' + c.id).toLowerCase().includes(f.q));
    e.append(el('p', 'note', cl.length + ' clientes' + (cl.length > 60 ? ' · se muestran los primeros 60' : '')));
    const cls = { 'En riesgo': 'warn', Perdido: 'bad', Creciendo: 'ok', Nuevo: 'ok', Estable: '', Inactivo: '' };
    cl.slice(0, 60).forEach((c) => {
      const card = el('button', 'cli cli-click'); card.type = 'button'; card.title = 'Ver el detalle del cliente';
      card.addEventListener('click', () => { if (window.CPN_CLIDET) window.CPN_CLIDET.abrir(c.id); });
      const top = el('div', 'cli-top');
      const nom = el('div'); nom.append(el('b', null, c.negocio), el('small', null, c.ruta + ' · #' + c.id + ' · ' + c.giro + (c.colonia ? ' · ' + c.colonia : '')));
      top.append(nom, el('span', 'pill ' + (cls[c.estado] || ''), c.estado));
      const nums = el('div', 'cli-nums');
      [['Antes', hl(c.hlMesAntes) + ' Hl/mes'], ['Ahora', hl(c.hlMes3) + ' Hl/mes'], ['Margen', money(c.utilMes) + '/mes'], ['Última compra', c.ultimaCompra ? c.ultimaCompra.split('-').reverse().join('/') : '—']].forEach(([k, v]) => { const d = el('div'); d.append(el('span', null, k), el('b', null, v)); nums.append(d); });
      card.append(top, nums);
      const ofrecer = [...new Set([...(c.huecosFoco || []), ...(c.huecos || [])])].filter((h) => !(h === 'Miller' && (c.huecosFoco || []).includes('Miller 4x6')) && !(h === 'Amstel Ultra' && (c.huecosFoco || []).some((x) => x.startsWith('Amstel'))));
      if (ofrecer.length && c.estado !== 'Inactivo') card.append(el('p', 'cli-of', 'Ofrecer: ' + ofrecer.join(', ')));
      if (c.perdidaMes > 0 && ['En riesgo', 'Perdido'].includes(c.estado)) card.append(el('p', 'cli-pe', 'Se dejan de vender unos ' + money(c.ventaPerdidaMes || 0) + ' al mes · margen que se pierde: ' + money(c.perdidaMes)));
      e.append(card);
    });
  });
  ['cli-ruta', 'cli-estado', 'cli-buscar'].forEach((id) => { const x = document.getElementById(id); if (x) x.addEventListener(id === 'cli-buscar' ? 'input' : 'change', () => { dash.draw('cliKpis'); dash.draw('cliLista'); }); });

  /* ---------- PRODUCTOS ---------- */
  dash.draw('penTabla', (e) => {
    e.replaceChildren(); const pr = rows('productos').filter((p) => RUTAS7.includes(p.ruta)); if (!pr.length) return;
    const fam = {}; pr.forEach((p) => { fam[p.marca] = (fam[p.marca] || 0) + p.hlMes3; });
    const marcas = Object.entries(fam).filter(([k, v]) => v > 1 && k !== 'Otras').sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    const t = el('table', 'cpn-t pen'); const th = el('tr'); th.append(el('th', null, 'Marca')); RUTAS7.forEach((r) => th.append(el('th', 'num', r.replace('Ruta ', 'R')))); t.append(el('thead')); t.tHead.append(th);
    const tb = el('tbody');
    marcas.forEach((mk) => {
      const tr = el('tr'); const n = el('td', null, mk); n.style.fontWeight = '600'; tr.append(n);
      RUTAS7.forEach((ru) => { const p = pr.find((x) => x.ruta === ru && x.marca === mk); const v = p ? p.penetracion : 0; const td = el('td', 'num', v ? pct(v) : '—'); td.style.background = 'color-mix(in srgb, var(--g) ' + Math.round(v * 85) + '%, transparent)'; if (v > 0.55) td.style.color = '#fff'; td.title = p ? p.clientesCompran + ' de ' + p.clientesActivos + ' clientes' : ''; tr.append(td); });
      tb.append(tr);
    });
    t.append(tb); e.append(t);
  });
  dash.draw('huecosTabla', (e) => {
    e.replaceChildren(); const act = rows('clientes').filter((c) => !['Inactivo', 'Perdido'].includes(c.estado) && RUTAS7.includes(c.ruta)); if (!act.length) return;
    const focos = ['Miller 4x6', 'Amstel Ultra lata 12 oz', 'Amstel Ultra 24 oz'];
    const t = el('table', 'cpn-t'); const hr = el('tr'); ['Ruta', 'Vendedor', 'Clientes activos'].concat(focos.map((f) => 'No compran ' + f)).forEach((h, i) => hr.append(el('th', i >= 2 ? 'num' : null, h))); t.append(el('thead')); t.tHead.append(hr);
    const tb = el('tbody');
    RUTAS7.forEach((ru) => {
      const a = act.filter((c) => c.ruta === ru); const m = rows('metas').find((x) => x.ruta === ru) || {};
      const tr = el('tr'); const k = el('td', null, ru); k.style.color = rutaColor(ru); k.style.fontWeight = '600'; tr.append(k, el('td', null, m.vendedor || ''), el('td', 'num', String(a.length)));
      focos.forEach((f) => { const n = a.filter((c) => c.huecosFoco.includes(f)).length; tr.append(el('td', 'num', n + ' (' + pct(a.length ? n / a.length : 0) + ')')); });
      tb.append(tr);
    });
    t.append(tb); e.append(t);
    e.append(el('p', 'note', 'Para ver los nombres: sección Clientes, filtra por ruta y en cada cliente aparece "Ofrecer".'));
  });

  /* ---------- CANALES ---------- */
  dash.draw('canNota', (e) => { const mm = rows('megameta')[0]; e.textContent = mm ? 'Según el canal que Heineken tiene registrado en la megabase (al ' + mm.corte.split('-').reverse().join('/') + '). Hectolitros al mes = promedio de ' + mm.mesesUlt3.join('-') + '.' : '—'; });
  dash.draw('canCards', (e) => {
    e.replaceChildren();
    rows('canales').filter((c) => c.clientes > 0).forEach((c) => {
      const card = el('div', 'can'); card.append(el('h4', null, c.canal));
      const g = el('div', 'kv'); const d = c.hlMes3_2025 ? c.hlMes3 / c.hlMes3_2025 - 1 : 0;
      kv(g, [['Hl al mes', hl(c.hlMes3)], ['vs 2025', sign(d), d >= 0 ? 'ok' : 'bad'], ['Clientes activos', F.int(c.activos)], ['Hl por cliente', hl(c.hlPorCliente)], ['Margen al mes', money(c.utilMes)], ['Margen por Hl', money(c.utilHl)], ['En riesgo', F.int(c.enRiesgo), c.enRiesgo ? 'warn' : ''], ['Perdidos', F.int(c.perdidos), c.perdidos ? 'bad' : '']]);
      card.append(g); e.append(card);
    });
  });
  dash.draw('girosTabla', (e) => {
    e.replaceChildren(); const g = rows('giros').filter((x) => x.clientes >= 2).slice(0, 25); if (!g.length) return;
    const t = el('table', 'cpn-t'); const hr = el('tr'); ['Giro', 'Canal', 'Clientes', 'Hl al mes', 'Hl por cliente', 'Margen al mes'].forEach((h, i) => hr.append(el('th', i >= 2 ? 'num' : null, h))); t.append(el('thead')); t.tHead.append(hr);
    const tb = el('tbody'); g.forEach((x) => { const tr = el('tr'); tr.append(el('td', null, x.giro), el('td', null, x.canal), el('td', 'num', String(x.clientes)), el('td', 'num', hl(x.hlMes3)), el('td', 'num', hl(x.hlPorCliente)), el('td', 'num', money(x.utilMes))); tb.append(tr); });
    t.append(tb); e.append(t);
  });

  /* ---------- UTILIDAD ---------- */
  dash.draw('utKpis', (e) => {
    e.replaceChildren(); const mm = rows('margenMes'); const m = one('mesRuta', 'TOTAL'); if (!mm.length || !m) return;
    const tot = mm.reduce((a, r) => a + r.margen, 0); const n = m.diasTrans;
    kv(e, [['Margen del mes a hoy', money(tot)], ['Proyección al cierre', money(n ? tot / n * 25 : 0)], ['Margen por día', money(n ? tot / n : 0)], ['Margen por Hl', money(m.hlMes ? tot / m.hlMes : 0)]]);
  });
  dash.draw('gvKpis', (e) => {
    e.replaceChildren(); const g = rows('gvDia'); const m = one('mesRuta', 'TOTAL'); if (!g.length || !m) return;
    const s = (k) => g.reduce((a, r) => a + r[k], 0); const n = m.diasTrans; const tot = s('gasto');
    const mg = rows('margenMes').reduce((a, r) => a + r.margen, 0);
    kv(e, [['Gasto variable a hoy', money(tot), 'warn'], ['Proyección al cierre', money(n ? tot / n * 25 : 0)], ['Bonificación', money(s('bonificacion'))], ['Promoción', money(s('promocion'))], ['Gasto por Hl', money(m.hlMes ? tot / m.hlMes : 0)], ['Gasto entre margen', pct(mg ? tot / mg : 0)]]);
  });

  dash.draw('utRutas', (e) => {
    e.replaceChildren(); const u = rows('utilruta').filter((r) => RUTAS7.includes(r.ruta)).sort((a, b) => b.utilMes - a.utilMes); if (!u.length) return;
    const max = d3.max(u, (r) => r.utilMes);
    u.forEach((r) => { const row = el('div', 'brandrow'); const n = el('span', 'chip'); const sw = el('i'); sw.style.background = rutaColor(r.ruta); n.append(sw, el('span', null, r.ruta)); const bar = el('div', 'bar'); const f = el('i'); f.style.width = (r.utilMes / max * 100) + '%'; f.style.background = rutaColor(r.ruta); bar.append(f); const v = el('span', null, money(r.utilMes)); v.style.textAlign = 'right'; row.append(n, bar, v); e.append(row); const s = el('p', 'note', money(r.utilHl) + ' por Hl · ' + hl(r.hlMes3) + ' Hl al mes'); s.style.margin = '-4px 0 6px'; e.append(s); });
  });
  dash.draw('utMarcas', (e) => {
    e.replaceChildren(); const pr = rows('productos').filter((p) => RUTAS7.includes(p.ruta)); if (!pr.length) return;
    const fam = {}; pr.forEach((p) => { const f = fam[p.marca] || (fam[p.marca] = { hl: 0, u: 0 }); f.hl += p.hlMes3; f.u += p.utilMes; });
    const rr = Object.entries(fam).filter(([k, v]) => v.hl > 1 && k !== 'Otras').map(([k, v]) => ({ marca: k, uhl: v.u / v.hl, hl: v.hl, u: v.u })).sort((a, b) => b.uhl - a.uhl);
    const max = d3.max(rr, (r) => r.uhl);
    rr.forEach((r) => { const row = el('div', 'brandrow'); const n = el('span', 'chip'); const sw = el('i'); sw.style.background = window.CPN.brandColor[r.marca] || '#888'; n.append(sw, el('span', null, r.marca)); const bar = el('div', 'bar'); const f = el('i'); f.style.width = (r.uhl / max * 100) + '%'; f.style.background = window.CPN.brandColor[r.marca] || '#888'; bar.append(f); const v = el('span', null, money(r.uhl)); v.style.textAlign = 'right'; row.append(n, bar, v); e.append(row); });
    e.append(el('p', 'note', 'Pesos de margen por hectolitro. Ojo: una marca puede dejar mucho por Hl pero venderse poco.'));
  });

  /* ---------- BONO ---------- */
  window.CPN.bonoSel = window.CPN.bonoSel || 'miller';
  const bcfg = () => rows('bono').find((b) => b.id === window.CPN.bonoSel) || rows('bono')[0];
  const bonoRows = () => { const b = bcfg(); return b ? rows('bonoRuta').filter((r) => r.id === b.id) : []; };
  dash.draw('bonoProd', (e) => { const b = bcfg(); e.textContent = b ? b.producto + ' · mínimo ' + b.minimo + ' cajas por ruta' + (b.minimoFuente === 'sugerido' ? ' (sugerido)' : '') : '—'; });
  dash.draw('bonoTitulo', (e) => { const r = bonoRows(); e.textContent = !r.length ? '—' : r[0].cajas > 0 ? 'Va ganando ' + r[0].ruta + ': ' + r[0].vendedor : 'Nadie lo ha vendido este mes'; });
  dash.draw('bonoTake', (e) => {
    const r = bonoRows(), b = bcfg(); if (!r.length || !b) { e.textContent = '—'; return; }
    const tot = r.reduce((a, x) => a + x.proyeccion, 0), normal = r.reduce((a, x) => a + x.normal, 0);
    const bolsa = Math.max(0, tot - normal) * b.utilCaja * b.pctBolsa;
    if (b.premio) { e.textContent = 'Premio de ' + money(b.premio) + ' al 1er lugar que pase el mínimo de ' + b.minimo + ' cajas (sin OXXO, 3B ni cadenas). A este ritmo las 7 rutas venderían ' + F.hl(tot) + ' cajas; ' + r.filter((x) => x.llega).length + ' de 7 llegarían al mínimo.'; return; }
    e.textContent = 'Si siguen a este ritmo, las 7 rutas venderían ' + F.hl(tot) + ' cajas contra ' + F.hl(normal) + ' de venta normal. La bolsa del 1er lugar sería de unos ' + money(bolsa) + ' (' + pct(b.pctBolsa) + ' del margen extra). ' + r.filter((x) => x.llega).length + ' de 7 rutas llegarían al mínimo.';
  });
  dash.draw('bonoTiles', (e) => {
    e.replaceChildren(); const r = bonoRows(), b = bcfg(); if (!r.length || !b) return;
    const tot = r.reduce((a, x) => a + x.cajas, 0);
    tile(e, 'Cajas vendidas', F.hl(tot), 'las 7 rutas en el mes'); tile(e, 'Líder', F.hl(r[0].cajas) + ' cajas', r[0].ruta); tile(e, 'Ya pasaron el mínimo', r.filter((x) => x.cajas >= b.minimo).length + ' de 7', b.minimo + ' cajas'); tile(e, 'Margen por caja', money(b.utilCaja), 'lo que deja cada caja');
  });
  // Bono de productividad por escalones (Willy, 3-dic-2026): productividad.json (03 Scripts/productividad.py)
  dash.draw('prodTabla', (e) => {
    e.replaceChildren(); const P0 = rows('productividad'); const P = Array.isArray(P0) ? (P0[0] && P0[0].rutas ? P0[0] : null) : P0;
    if (!P || !P.rutas) { e.append(el('p', 'note', 'Se calcula cada noche con los recorridos.')); return; }
    const t = el('table', 'cpn-t'); const th = el('tr');
    ['Ruta', 'Visitas reales', 'Efectividad', 'Volumen', 'Puntaje', 'Escalón', 'Pasa 85%', 'Cobra'].forEach((x) => th.append(el('th', null, x))); t.append(th);
    const pc = (v) => Math.round((v || 0) * 100) + '%';
    P.rutas.forEach((x) => { const tr = el('tr'); [x.ruta + (x.vendedor ? ' · ' + x.vendedor : ''), pc(x.visitasReales) + ' (' + x.planReal + '/' + x.plan + ')', pc(x.efectividad), pc(x.volumen) + ' (' + F.hl(x.hl) + ' Hl)', (x.puntaje * 100).toFixed(1) + '%', x.escalon ? money(x.escalon) : '—', x.compuerta ? 'sí' : 'no', x.pago ? money(x.pago) : '$0'].forEach((v, i) => { const td = el('td', null, v); if (i === 7 && x.pago) td.style.fontWeight = '700'; tr.append(td); }); t.append(tr); });
    e.append(t);
    e.append(el('p', 'note', (P.final ? 'Mes cerrado. ' : 'Al ' + P.corte + ' (' + P.diasTranscurridos + ' de ' + P.diasHabiles + ' días): el volumen se mide contra la meta a la fecha. ') + 'Total a pagar si cerrara hoy: ' + money(P.rutas.reduce((a, x) => a + x.pago, 0)) + '.'));
  });
  dash.draw('bonoCarrera', (e) => {
    e.replaceChildren(); const r = bonoRows(), b = bcfg(); if (!r.length || !b) return;
    const max = Math.max(b.minimo * 1.5, d3.max(r, (x) => x.cajas) * 1.1);
    r.forEach((x) => {
      const row = el('div', 'carrera');
      const n = el('div', 'car-n'); n.append(el('b', null, x.lugar + '. ' + x.ruta), el('small', null, x.vendedor + ' · normal ' + F.hl(x.normal)));
      const g = el('div', 'gauge'); const f = el('i'); f.style.width = Math.min(100, x.cajas / max * 100) + '%'; f.style.background = rutaColor(x.ruta); const m = el('em'); m.style.left = (b.minimo / max * 100) + '%'; g.append(f, m);
      const v = el('div', 'car-v'); v.append(el('b', null, F.hl(x.cajas)), el('small', x.llega ? 'ok' : 'bad', 'proy. ' + F.hl(x.proyeccion)));
      row.append(n, g, v); e.append(row);
    });
  });

  /* ---------- TEMPORADA ---------- */
  dash.draw('tempNota', (e) => { const mm = rows('megameta')[0]; e.textContent = mm ? 'Hectolitros de toda la empresa por mes (megabase de Heineken, con eventos y todas las rutas). En la megabase 2026 va ' + sign(mm.crecimientoYTD) + ' contra 2025 de enero a ' + mm.mesesUlt3[2] + ' (la venta real de METAS REALES, en Empresa, es la oficial). La línea punteada es la proyección: lo del año pasado por ese crecimiento.' : '—'; });
  dash.draw('tempChart', (e) => {
    e.replaceChildren(); const t = rows('temporada').filter((r) => r.serie === 'Empresa'); if (!t.length) return;
    const nov = one('mesRuta', 'TOTAL');
    const W = Math.max(300, e.clientWidth || 600), H = 240, mg = { t: 16, r: 14, b: 26, l: 44 };
    const svg = d3.select(e).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`);
    const x = d3.scaleLinear([1, 12], [mg.l, W - mg.r]); const y = d3.scaleLinear([0, d3.max(t, (r) => Math.max(r.hl2025, r.hl2026 || 0, r.proyeccion || 0)) * 1.12], [H - mg.b, mg.t]);
    svg.append('g').selectAll('line').data(y.ticks(4)).join('line').attr('x1', mg.l).attr('x2', W - mg.r).attr('y1', y).attr('y2', y).attr('stroke', 'var(--cds-chart-grid)');
    svg.append('g').selectAll('text').data(y.ticks(4)).join('text').attr('x', mg.l - 6).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text((v) => F.int(v));
    svg.append('g').selectAll('text').data(t).join('text').attr('x', (r) => x(r.mes)).attr('y', H - 8).attr('text-anchor', 'middle').attr('font-size', 11).attr('fill', 'var(--color-fg-muted)').text((r) => r.mesNombre);
    const line = d3.line().x((r) => x(r.mes)).y((r) => y(r.v));
    svg.append('path').attr('d', line(t.map((r) => ({ mes: r.mes, v: r.hl2025 })))).attr('fill', 'none').attr('stroke', 'var(--cds-chart-muted)').attr('stroke-width', 2);
    const r26 = t.filter((r) => r.hl2026 != null).map((r) => ({ mes: r.mes, v: r.hl2026 }));
    svg.append('path').attr('d', line(r26)).attr('fill', 'none').attr('stroke', 'var(--g)').attr('stroke-width', 2.5);
    const pr = t.filter((r) => r.proyeccion != null).map((r) => ({ mes: r.mes, v: r.proyeccion }));
    if (r26.length && pr.length) svg.append('path').attr('d', line([r26[r26.length - 1]].concat(pr))).attr('fill', 'none').attr('stroke', 'var(--gold)').attr('stroke-width', 2).attr('stroke-dasharray', '5 4');
    if (nov) svg.append('circle').attr('cx', x(11)).attr('cy', y(nov.proyeccion)).attr('r', 5).attr('fill', 'var(--gold)').attr('stroke', 'var(--g)').attr('stroke-width', 2);
    const lg = d3.select(e).append('div').attr('class', 'legend');
    [['2025', 'var(--cds-chart-muted)'], ['2026', 'var(--g)'], ['Proyección', 'var(--gold)'], [(window.CPN_MES ? window.CPN_MES(true) : 'El mes') + ' al ritmo de Power Sales (8 rutas)', 'var(--gold)']].forEach(([a, c]) => { const s = lg.append('span'); s.append('i').style('background', c); s.append('span').text(a); });
  });
  dash.draw('tempTabla', (e) => {
    e.replaceChildren(); const t = rows('temporada').filter((r) => r.serie === 'Empresa' && r.proyeccion != null); if (!t.length) return;
    const all = rows('temporada').filter((r) => r.serie === 'Empresa');
    const tb = el('table', 'cpn-t'); const hr = el('tr'); ['Mes', 'Hl 2025', 'Proyección 2026', 'vs mes anterior 2025'].forEach((h, i) => hr.append(el('th', i ? 'num' : null, h))); tb.append(el('thead')); tb.tHead.append(hr);
    const body = el('tbody');
    t.concat(all.filter((r) => r.mes <= 2).map((r) => Object.assign({}, r, { sig: true }))).forEach((r) => {
      const prev = all.find((x) => x.mes === (r.mes === 1 ? 12 : r.mes - 1));
      const tr = el('tr'); tr.append(el('td', null, r.mesNombre + (r.sig ? ' 2027' : '')), el('td', 'num', F.int(r.hl2025)), el('td', 'num', r.proyeccion != null ? F.int(r.proyeccion) : '—'), el('td', 'num', prev ? sign(r.hl2025 / prev.hl2025 - 1) : '—'));
      body.append(tr);
    });
    tb.append(body); e.append(tb);
    e.append(el('p', 'note', 'Incluye todas las rutas de la megabase (también la 5, eventos y la 12).'));
  });

  /* ---------- FLOTILLA: costo por caja ---------- */
  dash.draw('fCosto', (e) => {
    const f = rows('flotilla')[0]; const d = rows('diario'); if (!f || !d.length) { e.textContent = '—'; return; }
    const ini = f.inicio; const fin = new Date(new Date(ini + 'T12:00:00').getTime() + 6 * 864e5).toISOString().slice(0, 10);
    const gps = ['Ruta 1', 'Ruta 3', 'Ruta 6', 'Ruta 7', 'Ruta 13'];
    const cajas = d.filter((r) => r.fecha >= ini && r.fecha <= fin && gps.includes(r.ruta)).reduce((a, r) => a + r.cajas, 0);
    e.textContent = cajas ? money(f.costoDiesel / cajas) + ' por caja' : 'sin cajas de esa semana';
  });
})();
