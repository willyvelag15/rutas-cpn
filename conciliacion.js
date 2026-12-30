/* CONCILIACIÓN (Willy, 17-dic-2026): panel con semáforo para la encargada de banca (la hermana de Willy), Willy y los contadores.
   Viajes: Programa de Franquicias → lo que bajó del camión (almacén) → cargo de Heineken → pago en el banco.
   Depósitos: venta de cada ruta → liquidación → depósito en efectivo en el banco.
   Datos: dataset "conciliacion" (03 Scripts/conciliacion.py, cada noche). Solo en el admin: aquí sí hay pesos. */
(function () {
  if (!window.dash) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const n0 = (x) => (x == null ? '—' : Math.round(x).toLocaleString('es-MX'));
  const $$ = (x) => (x == null ? '—' : '$' + Number(x).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const fc = (f) => { if (!f) return '—'; const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); return DIA[d.getDay()] + ' ' + d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const COL = { verde: ['Cuadra', 'cn-v'], naranja: ['Falta un paso', 'cn-n'], rojo: ['Diferencia', 'cn-r'] };
  const st = { tab: 'pagar', mes: null, ev: null, evDato: null, filtro: { viajes: null, depositos: null }, ruta: '', abierto: {} };

  function datos() { const d = window.dash.data('conciliacion'); if (!d || d.status !== 'ok') return null; return Array.isArray(d.data) ? d.data[0] : d.data; }
  const punto = (e) => el('span', 'cn-dot ' + (COL[e] || ['', ''])[1], '');

  // cifras de arriba: una sola tira, la primera es la que manda
  function cifras(host, L) {
    const g = el('dl', 'cn-kpi');
    L.filter(Boolean).forEach(([t, v, sm, tono]) => { const d = el('div', tono ? 'k-' + tono : null); d.append(el('dt', null, t), el('dd', null, v), el('p', null, sm || '')); g.append(d); });
    host.append(g);
  }
  const SVG = { viaje: 'M2 7h11v9H2zM13 10h4l3 3v3h-7zM6.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', pagar: 'M12 19V5M6 11l6-6 6 6', cobrar: 'M12 5v14M6 13l6 6 6-6' };
  const ico = (t) => { const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', SVG[t] || ''); v.append(p); return v; };

  function semaforo(host, R, key, txt) {
    const g = el('div', 'cn-sem');
    ['rojo', 'naranja', 'verde'].forEach((k) => {
      const b = el('button', 'cn-t ' + COL[k][1]); b.type = 'button'; b.setAttribute('aria-pressed', String(st.filtro[key] === k));
      const c = el('span', null, ''); c.append(punto(k), document.createTextNode(COL[k][0])); b.append(c, el('b', null, n0(R[k] || 0)), el('small', null, txt[k]));
      b.addEventListener('click', () => { st.filtro[key] = st.filtro[key] === k ? null : k; pintar(); });
      g.append(b);
    });
    host.append(g);
  }

  function tabla(cab, filas, onRow) {
    const t = el('table', 'cn-tab'); const th = el('thead'); const tr = el('tr');
    cab.forEach(([c, cls]) => tr.append(el('th', cls || null, c))); th.append(tr); t.append(th);
    const tb = el('tbody');
    filas.forEach((f) => {
      const r = el('tr', f.cls || null); f.celdas.forEach((c, i) => { const td = el('td', (cab[i] || [])[1] || null); if (c instanceof Node) td.append(c); else td.textContent = c; r.append(td); });
      if (onRow) { r.tabIndex = 0; r.style.cursor = 'pointer'; r.addEventListener('click', () => onRow(f)); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') onRow(f); }); }
      tb.append(r);
      if (f.detalle) { const d = el('tr', 'cn-det'); const td = el('td'); td.colSpan = cab.length; td.append(f.detalle); d.append(td); tb.append(d); }
    });
    t.append(tb); const w = el('div', 'cn-wrap'); w.append(t); return w;
  }

  /* ---------- Viajes ---------- */
  function pasoChip(txt, est, sub) {
    const c = el('div', 'cn-paso ' + (est === 'ok' || est === true ? 'cn-v' : est === 'dif' || est === 'vencido' ? 'cn-r' : est === 'na' ? 'cn-na' : 'cn-n'));
    c.append(el('b', null, (est === 'ok' || est === true ? '✓ ' : est === 'dif' || est === 'vencido' ? '✗ ' : est === 'na' ? '– ' : '… ') + txt)); if (sub) c.append(el('small', null, sub)); return c;
  }
  function detalleViaje(v, vivo) {
    const w = el('div', 'cn-dv');
    const p = el('div', 'cn-pasos');
    p.append(pasoChip('Programado', true, 'pedido ' + v.pedido + (v.fechaPlan ? ' · ' + fc(v.fechaPlan) : '')));
    p.append(pasoChip('Embarcado', true, fc(v.fechaReal) + (v.entrega ? ' · entrega ' + v.entrega : '')));
    p.append(pasoChip('Recibido en almacén', v.pasos.recibido, v.recibido ? (v.recibido.almacen || '') + ' · ' + (v.recibido.por || '') + ' · ' + fc(v.recibido.en) + (v.recibido.archivo ? ' · con archivo' : '') + (v.recibido.falta ? ' · falta ' + v.recibido.falta : '') : vivo ? vivo + ' · se cruza esta noche' : v.pasos.recibido === 'na' ? 'llegó antes de que almacén capturara en la página' : 'sin capturar'));
    p.append(pasoChip('Cargo de Heineken', v.pasos.cargo, v.cargo ? 'doc ' + v.cargo.documento + ' · ' + $$(v.cargo.importe) + ' · vence ' + fc(v.cargo.vence) : v.cobradoHei ? 'ya no está en el aviso de veto' : 'no aparece todavía'));
    p.append(pasoChip('Pagado', v.pasos.pagado === 'nobanco' ? 'dif' : v.pasos.pagado, v.pasos.pagado === 'ok' ? (v.cobradoHei ? 'Heineken ya lo cobró (no está en el aviso del ' + fc(v.cobradoHei) + ')' : 'confirmado en el banco') : v.pasos.pagado === 'nobanco' ? 'marcado pagado, no aparece en el banco' : v.pasos.pagado === 'marcado' ? 'marcado pagado, falta el banco' : v.pasos.pagado === 'vencido' ? 'vencido' : 'sin marcar'));
    w.append(p);
    if (v.motivos && v.motivos.length) { const ul = el('ul', 'cn-mot'); v.motivos.forEach((m) => ul.append(el('li', null, m))); w.append(ul); }
    w.append(tabla([['Producto'], ['Programa', 'num'], ['Almacén contó', 'num'], ['Diferencia', 'num']],
      v.productos.map((x) => ({ celdas: [x.producto, n0(x.esperado), x.recibido == null ? '—' : n0(x.recibido), x.dif == null ? '—' : (x.dif > 0 ? '+' : '') + n0(x.dif)], cls: x.dif ? 'cn-fr' : null }))));
    const val = el('p', 'note'); val.textContent = 'Valor con la nota de precios: ' + $$(v.valuacion) + (v.cargo ? ' · Heineken cargó ' + $$(v.cargo.importe) + ' (' + (v.cargo.difPct * 100).toFixed(1) + '% de diferencia)' : '') + (v.sinPrecio && v.sinPrecio.length ? ' · sin precio en la nota: ' + v.sinPrecio.join(', ') : '');
    w.append(val);
    if (v.recibido && v.recibido.nota) w.append(el('p', 'note', 'Nota de almacén: ' + v.recibido.nota));
    return w;
  }
  function viajes(host, C) {
    const V = C.viajes || { filas: [], resumen: {} };
    semaforo(host, V.resumen, 'viajes', { rojo: 'cajas o importe no cuadran, o vencido', naranja: 'falta captura, cargo o pago', verde: 'recibido, cargado y pagado' });
    // (Willy, 30-dic-2026) lo que Rubí y Joselin confirman se ve aquí al momento; en la noche se cruza
    if (!st.subidos && !st.subCargando) { st.subCargando = true; rpcA('admin_archivos', { p_dias: 120 }).then((L) => { st.subidos = L || []; }).catch(() => { st.subidos = []; }).finally(() => { st.subCargando = false; pintar(); }); }
    const REG = window.CPN_VC ? window.CPN_VC.registros(st.subidos || [], []) : {};
    const vivo = (v) => { const g = REG[v.pedido]; if (!g || v.recibido) return null; return Object.keys(g).map((a) => a + ' lo confirmó el ' + fc(g[a].en) + (g[a].datos.resto === 'sigue' && Object.keys(g).length === 1 ? ' (en parte; falta ' + (a === 'Mixtequilla' ? 'Piedras Negras' : 'Mixtequilla') + ')' : '')).join(' y '); };
    const F = V.filas.filter((v) => !st.filtro.viajes || v.estado === st.filtro.viajes);
    if (st.filtro.viajes) { const q = el('p', 'note cn-filtro'); const b = el('button', 'pg-btn sec', 'Ver todos los viajes (' + V.filas.length + ')'); b.type = 'button'; b.addEventListener('click', () => { st.filtro.viajes = null; pintar(); }); q.append(document.createTextNode('Mostrando solo ' + COL[st.filtro.viajes][0].toLowerCase() + ' · ')); q.append(b); host.append(q); }
    if (!F.length) host.append(el('p', 'note', V.filas.length ? 'Ningún viaje en ese color.' : 'Todavía no hay viajes embarcados.'));
    else host.append(tabla([[''], ['Llegó'], ['Pedido'], ['Cajas', 'num'], ['Valor', 'num'], ['Cargo Heineken', 'num'], ['Qué pasa']],
      F.map((v) => ({ v, celdas: [punto(v.estado), fc(v.fechaReal), v.pedido, n0(v.cajas), $$(v.valuacion), v.cargo ? $$(v.cargo.importe) : '—', vivo(v) ? vivo(v) + ' · se cruza esta noche' : v.motivo], detalle: st.abierto['v' + v.pedido] ? detalleViaje(v, vivo(v)) : null })),
      (f) => { st.abierto['v' + f.v.pedido] = !st.abierto['v' + f.v.pedido]; pintar(); }));
    const S = V.cargosSinViaje || [];
    if (S.length) {
      host.append(el('h4', 'cn-h', 'Cargos del aviso de veto que no encontré en el Programa (' + S.length + ')'));
      host.append(tabla([['Documento'], ['Pedido de pago'], ['Embarque'], ['Vence'], ['Importe', 'num']], S.map((c) => ({ celdas: [c.documento, c.pedidoPago, fc(c.fechaEmbarque), fc(c.vence), $$(c.importe)] }))));
    }
    host.append(el('p', 'note', 'Clic en un viaje para ver sus 5 pasos y producto por producto. Último estado de cuenta de Heineken leído: ' + fc(V.ultimoAviso) + '.'));
  }

  /* ---------- Depósitos ---------- */
  function depositos(host, C) {
    const D = C.depositos || { filas: [], resumen: {} };
    semaforo(host, D.resumen, 'depositos', { rojo: 'no liquidó completo o no aparece el depósito', naranja: 'faltan movimientos del banco', verde: 'vendió, liquidó y depositó' });
    if (D.faltante) host.append(el('p', 'cn-alerta', 'Falta por identificar en el banco: ' + $$(D.faltante)));
    const rutas = [...new Set(D.filas.map((z) => z.ruta))].sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')));
    const sel = el('select', 'cn-sel'); sel.setAttribute('aria-label', 'Ruta'); [''].concat(rutas).forEach((r) => { const o = el('option', null, r || 'Todas las rutas'); o.value = r; if (r === st.ruta) o.selected = true; sel.append(o); });
    sel.addEventListener('change', () => { st.ruta = sel.value; pintar(); }); host.append(sel);
    const F = D.filas.filter((z) => (!st.filtro.depositos || z.estado === st.filtro.depositos) && (!st.ruta || z.ruta === st.ruta));
    const filaRuta = (z) => {
      const k = 'd' + z.fecha + z.ruta; let det = null;
      if (st.abierto[k]) { det = el('div', 'cn-dv'); det.append(z.depositos.length ? tabla([['Depósito del'], ['Referencia'], ['Importe', 'num']], z.depositos.map((d) => ({ celdas: [fc(d.fecha), d.ref, $$(d.importe)] }))) : el('p', 'note', 'No hay depósitos ligados a este día.')); }
      return { z, celdas: [punto(z.estado), st.ruta ? fc(z.fecha) : '', z.ruta, $$(z.venta), $$(z.liquidado), z.depositos.length ? $$(z.depositado) : '—', z.depositos.length ? $$(z.depositado - z.liquidado) : '—', z.txt], detalle: det };
    };
    const CAB = [[''], ['Día'], ['Ruta'], ['Vendió', 'num'], ['Liquidó', 'num'], ['Depositó', 'num'], ['Diferencia', 'num'], ['Qué pasa']];
    if (!F.length) host.append(el('p', 'note', 'Nada en ese filtro.'));
    else if (st.ruta) host.append(tabla(CAB, F.slice(0, 250).map(filaRuta), (f) => { const k = 'd' + f.z.fecha + f.z.ruta; st.abierto[k] = !st.abierto[k]; pintar(); }));
    else {
      // (17-dic) un renglón por día; al darle clic se abren sus rutas
      const dias = [...new Set(F.map((z) => z.fecha))];
      const filas = dias.slice(0, 60).map((f) => {
        const Z = F.filter((z) => z.fecha === f); const peor = Z.some((z) => z.estado === 'rojo') ? 'rojo' : Z.some((z) => z.estado === 'naranja') ? 'naranja' : 'verde';
        const sm = (k) => Z.reduce((a, z) => a + (z[k] || 0), 0); const dep = Z.filter((z) => z.depositos.length);
        const cuenta = ['verde', 'naranja', 'rojo'].map((k) => [k, Z.filter((z) => z.estado === k).length]).filter((x) => x[1]).map(([k, n]) => n + ' ' + COL[k][0].toLowerCase()).join(' · ');
        let det = null;
        if (st.abierto['D' + f]) { det = el('div', 'cn-dv'); det.append(tabla(CAB, Z.map(filaRuta), (r) => { const k = 'd' + r.z.fecha + r.z.ruta; st.abierto[k] = !st.abierto[k]; pintar(); })); }
        return { f, celdas: [punto(peor), fc(f), Z.length + ' rutas', $$(sm('venta')), $$(sm('liquidado')), dep.length ? $$(dep.reduce((a, z) => a + z.depositado, 0)) : '—', dep.length ? $$(dep.reduce((a, z) => a + z.depositado - z.liquidado, 0)) : '—', cuenta], detalle: det };
      });
      host.append(tabla(CAB, filas, (r) => { st.abierto['D' + r.f] = !st.abierto['D' + r.f]; pintar(); }));
      host.append(el('p', 'note', 'Clic en un día para ver ruta por ruta; clic en una ruta para ver sus depósitos.'));
    }
    const S = D.sobrantes || [];
    if (S.length) {
      host.append(el('h4', 'cn-h', 'Depósitos en efectivo que no empatan con ninguna liquidación (' + S.length + ')'));
      host.append(tabla([['Día'], ['Referencia'], ['Importe', 'num'], ['Descripción']], S.slice(0, 60).map((d) => ({ celdas: [fc(d.fecha), d.ref, $$(d.importe), d.desc] }))));
    }
    host.append(el('p', 'note', 'Se empatan los depósitos en efectivo seguidos del mismo día cuya suma da lo liquidado (±$1), hasta 2 días hábiles después. Si no sale ruta por ruta pero el total del día cuadra, queda en verde como depósito conjunto. Movimientos subidos hasta: ' + (D.cobertura ? Object.entries(D.cobertura).map(([b, f]) => b + ' ' + (f ? fc(f) : 'falta')).join(' · ') : fc(D.ultimoMovimiento)) + '.'));
  }

  /* ---------- Archivos de la contadora ---------- */
  function archivos(host, C) {
    const A = C.archivos || { calendario: [], subidos: [] };
    const cal = A.calendario.filter((x) => !x.futuro).slice(-12).reverse();
    host.append(el('p', 'note', 'La contadora sube los movimientos del banco lunes y jueves, y los estados de cuenta el día 7 de cada mes.'));
    host.append(tabla([[''], ['Tocaba'], ['Qué'], ['Subió']], cal.map((x) => ({ celdas: [punto(x.ok ? 'verde' : 'rojo'), fc(x.fecha), x.nombre, x.ok ? x.archivos.join(', ') : 'no se subió'] }))));
    if (A.subidos.length) {
      host.append(el('h4', 'cn-h', 'Últimos archivos subidos'));
      const N = { viaje_recibido: 'Viaje recibido', movimientos: 'Movimientos del banco', edo_banco: 'Estado de cuenta del banco', edo_heineken: 'Estado de cuenta Heineken', facturas: 'Facturas', pagos: 'Pagos', otro: 'Otro' };
      host.append(tabla([['Cuándo'], ['Quién'], ['Qué'], ['Archivo']], A.subidos.slice(0, 40).map((x) => ({ celdas: [fc(x.subido_en), x.subido_por || '', N[x.tipo] || x.tipo, x.nombre || ''] }))));
    }
  }

  /* ---------- Calendario: viajes del Programa (lo que manda Bryan), pagos a Heineken y cobros de cadenas ---------- */
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const corto = (x) => (x == null ? '' : '$' + (Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(2) + ' M' : Math.round(x / 1000).toLocaleString('es-MX') + ' mil'));
  const TONO = (e) => (e.estado === 'rojo' ? 'bad' : e.estado === 'verde' ? 'ok' : e.estado === 'vetado' ? 'mut' : e.estado === 'programado' ? 'info' : 'warn');
  function chip(e) {
    const b = el('span', 'ce t-' + TONO(e));
    b.append(ico(e.tipo), el('span', 'ce-t', e.heineken && e.tipo === 'pagar' ? (/envase/i.test(e.titulo) ? 'Envase' : 'Heineken') : e.titulo.replace(/^(Pagar|Pagado|Cobrar|Cobrado) /, '').replace(/^viaje/, 'Viaje')));
    if (e.tipo !== 'viaje' && e.monto) b.append(el('span', 'ce-m', corto(e.monto)));
    return b;
  }
  function detalleDia(f, L) {
    const w = el('div', 'cd'); const h = el('header'); h.append(el('b', null, fc(f)));
    const x = el('button', null, 'Cerrar'); x.type = 'button'; x.addEventListener('click', () => { st.dia = null; pintar(); }); h.append(x); w.append(h);
    L.forEach((e) => {
      const d = el('div', 'cd-r t-' + TONO(e)); const t = el('div');
      t.append(el('b', null, e.titulo), el('span', null, (e.sub || '').replace(/\d{4}-\d{2}-\d{2}/g, (x) => fc(x))), el('small', null, e.pedido ? 'Pedido ' + e.pedido + ' · sus 5 pasos están en la pestaña Viajes Heineken' : ''));
      const m = el('div', 'cd-m'); if (e.monto) m.append(el('b', null, $$(e.monto)), el('small', null, e.tipo === 'viaje' ? 'con la nota de precios' : (e.estado === 'verde' ? { pagar: 'pagado', cobrar: 'cobrado' } : { pagar: 'por pagar', cobrar: 'por cobrar' })[e.tipo]));
      d.append(ico(e.tipo), t, m); w.append(d);
    });
    return w;
  }
  function calendario(host, C) {
    const K = C.calendario || { eventos: [] }; const E = K.eventos || []; const H = C.heineken; // (17-dic, Willy) solo lo que dice el último aviso de veto
    const hoy = new Date(); hoy.setHours(12, 0, 0, 0); const hs = iso(hoy); const d14 = iso(new Date(hoy.getTime() + 13 * 864e5));
    const prox = E.filter((e) => e.fecha >= hs && e.fecha <= d14); const suma = (L) => L.reduce((a, e) => a + (e.monto || 0), 0);
    const cob = prox.filter((e) => e.tipo === 'cobrar' && e.estado !== 'verde');
    const otros = E.filter((e) => e.estado === 'rojo' && e.tipo !== 'viaje' && !e.heineken && e.fecha < hs);
    const vj = prox.filter((e) => e.tipo === 'viaje'); const vet = vj.filter((e) => e.estado === 'vetado').length;
    cifras(host, [
      ['Saldo vencido con Heineken', H ? $$(H.vencido) : '—', H ? H.nVencidos + ' cargo' + (H.nVencidos === 1 ? '' : 's') + ' · aviso de veto del ' + fc(H.fecha) : 'falta el aviso de veto', H && H.vencido > 0 ? 'bad' : 'ok'],
      ['Por cobrar a cadenas, 14 días', K.hayFacturas ? corto(suma(cob)) : '—', K.hayFacturas ? cob.length + ' facturas' : 'falta la relación de facturas'],
      ['Cobros y cuentas vencidas', otros.length ? corto(suma(otros)) : '$0', otros.length ? otros.length + ' sin resolver, sin contar Heineken' : 'nada vencido', otros.length ? 'bad' : null],
      ['Viajes, 14 días', String(vj.length), vet ? vet + ' detenido' + (vet === 1 ? '' : 's') + ' por crédito' : 'del Programa de Franquicias']]);
    const m0 = st.mes || hs.slice(0, 7); const [yy, mm] = m0.split('-').map(Number);
    const box = el('div', 'cm'); const nav = el('nav');
    const mv = (k) => { const d = new Date(yy, mm - 1 + k, 1); st.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); st.dia = null; pintar(); };
    const bt = (t, l, k) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-label', l); b.addEventListener('click', () => mv(k)); return b; };
    const ley = el('div', 'cm-ley');
    [['viaje', 'Viaje'], ['pagar', 'Hay que pagar'], ['cobrar', 'Nos pagan']].forEach(([k, t]) => { const sp = el('span'); sp.append(ico(k), document.createTextNode(t)); ley.append(sp); });
    [['bad', 'Vencido o no cuadra'], ['warn', 'Pendiente'], ['ok', 'Listo'], ['mut', 'Detenido por crédito']].forEach(([k, t]) => { const sp = el('span', 't-' + k); sp.append(el('i'), document.createTextNode(t)); ley.append(sp); });
    nav.append(bt('‹', 'Mes anterior', -1), el('h4', null, ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][mm - 1] + ' ' + yy), bt('›', 'Mes siguiente', 1), ley); box.append(nav);
    const g = el('div', 'cm-g'); ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].forEach((d) => g.append(el('div', 'cm-n', d)));
    const p1 = new Date(yy, mm - 1, 1, 12); const ini = new Date(yy, mm - 1, 1 - (p1.getDay() + 6) % 7, 12); let abre = null;
    for (let i = 0; i < 42; i++) {
      const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i, 12); if (i >= 35 && i % 7 === 0 && d.getMonth() !== mm - 1) break;
      const f = iso(d); const L = E.filter((e) => e.fecha === f);
      const c = el(L.length ? 'button' : 'div', 'cm-d' + (d.getMonth() !== mm - 1 ? ' fuera' : '') + (f === hs ? ' hoy' : ''));
      c.append(el('span', 'cm-k', String(d.getDate())));
      if (L.length) {
        c.type = 'button'; c.setAttribute('aria-expanded', String(st.dia === f)); c.setAttribute('aria-label', fc(f) + ': ' + L.map((e) => e.titulo + (e.monto ? ' ' + corto(e.monto) : '')).join(', '));
        c.addEventListener('click', () => { st.dia = st.dia === f ? null : f; pintar(); }); L.forEach((e) => c.append(chip(e)));
      }
      g.append(c); if (st.dia === f && L.length) abre = detalleDia(f, L);
      if (i % 7 === 6 && abre) { g.append(abre); abre = null; }
    }
    box.append(g); host.append(box);
    host.append(el('p', 'note', 'Toca un día para ver el detalle. Heineken: solo los cargos del último aviso de veto; los viajes que no han llegado no cuentan como deuda.'));
  }

  /* ---------- Por pagar (Willy, 17-dic-2026): la encargada de banca marca "Pagado"; la noche lo confirma con los movimientos del banco ---------- */
  const rpcA = (fn, body) => { if (!window.cpnRpc || !(window.CPN && window.CPN.sbAdmin)) return Promise.reject(new Error('Falta la conexión con las páginas (llega con la actualización de la noche).')); return window.cpnRpc(fn, Object.assign({ p_clave: window.CPN.sbAdmin }, body || {})); };
  const hoyISO = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
  const masDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  st.marcas = null; st.marcasCargando = false; st.editando = null;
  function cargaMarcas() {
    if (st.marcas || st.marcasCargando) return; st.marcasCargando = true;
    rpcA('admin_pagos_marcados').then((L) => { st.marcas = {}; (L || []).forEach((m) => { if (!st.marcas[m.pedido]) st.marcas[m.pedido] = m; }); }).catch((e) => { st.marcas = {}; st.marcasErr = e.message; }).finally(() => { st.marcasCargando = false; pintar(); });
  }
  // (Willy, 30-dic-2026) estado de cada factura: verde "Pagada/Cobrada" con el movimiento del banco, rojo "Revisar", naranja "marcada"
  function estPill(est, soloArchivo, pago, m, tipo, txt) {
    const w = el('div', 'pg-st'); const P = tipo === 'pagar' ? 'Pagada' : 'Cobrada';
    if (est === 'banco') {
      w.append(el('span', 'pg-ok', '✓ ' + P));
      if (pago) w.append(el('small', null, fc(pago.fecha) + ' · ' + pago.banco + ' · ' + $$(pago.importe) + ((pago.junto || []).filter(Boolean).length ? ' (junto con ' + pago.junto.filter(Boolean).join(', ') + ')' : '') + (pago.como === 'importe' || pago.como === 'suma' ? ' · por importe' : '')));
      else w.append(el('small', null, soloArchivo || 'Confirmada en el banco'));
    } else if (est === 'revisar') { w.append(el('span', 'pg-bad', '⚠ Revisar')); w.append(el('small', null, txt || '')); }
    else if (est === 'nobanco') { w.append(el('span', 'pg-bad', '✗ No aparece en el banco')); w.append(el('small', null, 'La marcaste ' + (tipo === 'pagar' ? 'pagada' : 'cobrada') + (m && m.fecha_pago ? ' el ' + fc(m.fecha_pago) : ''))); }
    else { w.append(el('span', 'pg-wait', 'Marcada ' + (tipo === 'pagar' ? 'pagada' : 'cobrada'))); w.append(el('small', null, (m && m.fecha_pago ? fc(m.fecha_pago) + ' · ' : '') + 'falta verla en el banco')); }
    return w;
  }
  function porPagar(host, C) {
    cargaMarcas();
    const V = (C.viajes || { filas: [] }).filas;
    const cred = (C.calendario || {}).creditoHeineken || 7;
    const H = C.heineken;
    const L = V.filter((v) => v.cargo || v.pasos.pagado === 'ok' || v.pasos.pagado === 'nobanco' || (st.marcas && st.marcas[v.pedido])).map((v) => {
      const vence = (v.cargo && v.cargo.vence) || masDias(v.fechaReal, cred);
      const importe = (v.cargo && v.cargo.importe) || v.valuacion;
      const m = st.marcas && st.marcas[v.pedido];
      const banco = v.pasos.pagado === 'ok';
      const est = banco ? 'banco' : v.pasos.pagado === 'nobanco' ? 'nobanco' : m ? 'marcado' : 'pendiente';
      return { v, vence, importe, m, est };
    }).sort((a, b) => a.vence.localeCompare(b.vence));
    // cargos del último aviso de veto sin viaje en el Programa del mes
    ((C.viajes || {}).cargosSinViaje || []).filter((z) => z.key).forEach((z) => {
      const m = st.marcas && st.marcas[z.key];
      const est = z.estado === 'banco' ? 'banco' : z.estado === 'nobanco' && m ? 'nobanco' : m ? 'marcado' : 'pendiente';
      L.push({ v: { pedido: z.key, hei: z, cargo: z }, vence: z.vence, importe: z.importe, m, est });
    });
    // cuentas por pagar que capturó la contadora (sin nómina)
    if (!st.subidos && !st.subCargando) { st.subCargando = true; rpcA('admin_archivos', { p_dias: 120 }).then((L) => { st.subidos = L || []; }).catch(() => { st.subidos = []; }).finally(() => { st.subCargando = false; pintar(); }); }
    const NOCHE = Object.fromEntries(((C.cxp || {}).filas || []).map((z) => ['cxp:' + z.id, z]));
    (st.subidos || []).filter((x) => x.tipo === 'cxp').forEach((x) => {
      const d = x.datos || {}; const k = 'cxp:' + x.id; const n = NOCHE[k]; const m = st.marcas && st.marcas[k];
      const est = n && n.estado === 'banco' ? 'banco' : n && n.estado === 'nobanco' && m ? 'nobanco' : m ? 'marcado' : 'pendiente';
      L.push({ v: { pedido: k, fechaReal: null, cajas: null, cargo: null, cxp: d }, vence: d.vence || hoyISO(), importe: Number(d.importe || 0), m, est });
    });
    // relación de proveedores (la lleva la encargada)
    ((C.prov || {}).filas || []).forEach((z) => {
      const m = st.marcas && st.marcas[z.key];
      const est = z.estado === 'banco' || z.estado === 'excel' ? 'banco' : z.estado === 'revisar' ? 'revisar' : z.estado === 'nobanco' && m ? 'nobanco' : m ? 'marcado' : 'pendiente';
      L.push({ v: { pedido: z.key, prov: z, cargo: null }, vence: z.desde || hoyISO(), importe: z.importe, m, est, excel: z.estado === 'excel' && !z.pago, pago: z.pago });
    });
    L.sort((a, b) => a.vence.localeCompare(b.vence));
    const pend = L.filter((x) => x.est === 'pendiente');
    const hs = hoyISO(); const tot = (A) => A.reduce((a, x) => a + (x.importe || 0), 0); const nMar = L.filter((x) => x.est === 'marcado').length; const nNo = L.filter((x) => x.est === 'nobanco').length;
    const pHei = pend.filter((x) => !x.v.prov && !x.v.cxp); const pProv = pend.filter((x) => x.v.prov); const pCxp = pend.filter((x) => x.v.cxp);
    cifras(host, [
      ['Saldo vencido con Heineken', H ? $$(H.vencido) : '—', H ? H.nVencidos + ' cargos · aviso de veto del ' + fc(H.fecha) : 'falta el aviso de veto', H && H.vencido > 0 ? 'bad' : 'ok'],
      ['Heineken, por vencer', H ? corto(H.porVencer) : '—', 'del mismo aviso'],
      ['Proveedores', corto(tot(pProv.concat(pCxp))), pProv.length + pCxp.length + ' cuentas'],
      ['Pagadas encontradas en el banco', String(L.filter((x) => x.est === 'banco').length), 'las busco solas cada noche: folio en el concepto e importe', 'ok'],
      ['Por revisar', String(nNo + L.filter((x) => x.est === 'revisar').length), nMar ? nMar + ' marcadas por confirmar' : 'pagos que no cuadran', (nNo + L.filter((x) => x.est === 'revisar').length) ? 'bad' : null]]);
    if (st.marcasErr) host.append(el('p', 'cn-alerta', st.marcasErr));
    host.append(el('p', 'note', 'Cada noche busco cada factura en los movimientos del banco (el folio en el concepto, el importe o la suma de varias). Si la encuentro sale en verde "Pagada" con el día y el banco. Si ya la pagaste y no sale, dale "Pagar" y pon la fecha: en la noche se confirma.'));
    const fila = (x, corta) => {
      const r = el('div', 'pg-r ' + x.est + (x.est === 'pendiente' && x.vence < hs && !x.v.prov ? ' venc' : ''));
      const izq = el('div', 'pg-i');
      if (x.v.prov && corta === true) izq.append(el('b', null, x.v.prov.folio || 'Sin folio'), el('span', null, x.v.prov.concepto || ''));
      else if (x.v.prov) izq.append(el('b', null, x.v.prov.proveedor), el('span', null, (x.v.prov.concepto || '') + (x.v.prov.folio ? ' · ' + x.v.prov.folio : '') + ' · relación de proveedores'));
      else if (x.v.cxp) izq.append(el('b', null, x.v.cxp.proveedor), el('span', null, (x.v.cxp.concepto || 'Cuenta por pagar') + (x.v.cxp.factura ? ' · factura ' + x.v.cxp.factura : '') + ' · capturó la contadora'));
      else if (x.v.hei) izq.append(el('b', null, 'Heineken · ' + (x.v.hei.concepto || 'Cargo')), el('span', null, 'Embarcó ' + fc(x.v.hei.fechaEmbarque) + ' · pedido ' + x.v.hei.pedidoPago + ' · doc ' + x.v.hei.documento));
      else izq.append(el('b', null, 'Viaje ' + x.v.pedido), el('span', null, 'Embarcó ' + fc(x.v.fechaReal) + ' · ' + n0(x.v.cajas) + ' cajas' + (x.v.cargo ? ' · doc ' + x.v.cargo.documento : '')));
      izq.append(
        el('small', null, (x.v.prov ? 'En la relación del ' : x.v.cargo || x.v.cxp ? 'Vence ' : 'Vence aprox. ') + fc(x.vence) + (x.v.prov ? '' : x.est === 'pendiente' && x.vence < hs ? ' · vencido' : x.est === 'pendiente' && x.vence <= masDias(hs, 2) ? ' · por vencer' : '')));
      const imp = el('div', 'pg-imp'); imp.append(el('b', null, $$(x.importe)), el('small', null, x.v.prov || x.v.cxp ? 'proveedor' : x.v.cargo ? 'cargo de Heineken' : 'con la nota de precios'));
      const der = el('div', 'pg-d');
      if (x.est === 'pendiente' && st.editando !== x.v.pedido) {
        const b = el('button', 'pg-btn pagar', 'Pagar'); b.title = 'Ya la pagaste: dale aquí y pon la fecha'; b.type = 'button'; b.addEventListener('click', () => { st.editando = x.v.pedido; pintar(); }); der.append(b);
      } else if (x.est === 'pendiente') {
        const f = el('form', 'pg-f'); const fe = el('input'); fe.type = 'date'; fe.value = hs; fe.setAttribute('aria-label', 'Fecha de pago');
        const im = el('input'); im.type = 'number'; im.step = '0.01'; im.value = String(x.importe || ''); im.setAttribute('aria-label', 'Importe pagado');
        const rf = el('input'); rf.type = 'text'; rf.placeholder = 'Referencia (opcional)';
        const ok = el('button', 'pg-btn', 'Guardar'); ok.type = 'submit'; const no = el('button', 'pg-btn sec', 'Cancelar'); no.type = 'button'; no.addEventListener('click', () => { st.editando = null; pintar(); });
        const msg = el('small', 'cn-alerta');
        f.append(fe, im, rf, ok, no, msg);
        f.addEventListener('submit', async (ev) => { ev.preventDefault(); ok.disabled = true; try { await rpcA('admin_marcar_pago', { p_dato: { pedido: x.v.pedido, documento: x.v.cargo ? x.v.cargo.documento : '', importe: im.value, fecha_pago: fe.value, referencia: rf.value.trim(), nota: x.v.prov ? x.v.prov.proveedor + ' · ' + (x.v.prov.folio || '') : x.v.cxp ? x.v.cxp.proveedor + ' · ' + (x.v.cxp.concepto || '') : x.v.hei ? 'Heineken ' + (x.v.hei.concepto || '') + ' doc ' + x.v.hei.documento : 'Viaje ' + x.v.pedido } }); st.marcas[x.v.pedido] = { pedido: x.v.pedido, importe: Number(im.value), fecha_pago: fe.value, referencia: rf.value.trim() }; st.editando = null; pintar(); } catch (e) { msg.textContent = e.message; ok.disabled = false; } });
        der.append(f);
      } else {
        der.append(estPill(x.est, x.excel ? 'Pagada según su relación' : null, x.pago, x.m, 'pagar', x.v.prov && x.v.prov.txt));
        if (x.est === 'marcado' || x.est === 'nobanco') { const u = el('button', 'pg-btn sec', 'Deshacer'); u.type = 'button'; u.addEventListener('click', async () => { u.disabled = true; try { await rpcA('admin_marcar_pago', { p_dato: { pedido: x.v.pedido, anular: true } }); delete st.marcas[x.v.pedido]; pintar(); } catch (e) { u.disabled = false; alert(e.message); } }); der.append(u); }
      }
      r.append(izq, imp, der); return r;
    };
    const titulo = (t, A) => { const h = el('div', 'cn-sec'); h.append(el('h4', null, t), el('span', null, A.length + (A.length === 1 ? ' cuenta' : ' cuentas')), el('b', null, $$(tot(A)))); return h; };
    const sec = (t, A) => { if (!A.length) return; const w = el('div', 'pg-l'); A.forEach((x) => w.append(fila(x))); host.append(titulo(t, A), w); };
    // proveedores: un renglón por proveedor; al tocarlo se abren sus facturas
    const secProv = (A) => {
      if (!A.length) return; const P = {}; A.forEach((x) => { (P[x.v.prov.proveedor] = P[x.v.prov.proveedor] || []).push(x); });
      const w = el('div', 'pg-l');
      Object.entries(P).sort((a, b) => tot(b[1]) - tot(a[1])).forEach(([n, Z]) => {
        if (Z.length === 1) { w.append(fila(Z[0])); return; }
        const k = 'p' + n; const ab = !!st.abierto[k]; const b = el('button', 'pg-g'); b.type = 'button'; b.setAttribute('aria-expanded', String(ab));
        b.append(el('b', null, n), el('span', null, Z.length + ' facturas'), el('b', 'pg-gm', $$(tot(Z)))); b.addEventListener('click', () => { st.abierto[k] = !ab; pintar(); }); w.append(b);
        if (ab) { const q = el('div', 'pg-fs'); Z.forEach((x) => q.append(fila(x, true))); w.append(q); }
      });
      host.append(titulo('Proveedores', A), w);
    };
    if (!st.marcas) host.append(el('p', 'note', 'Cargando lo que ya marcaste…'));
    sec('Heineken, vencido', pHei.filter((x) => x.vence < hs));
    sec('Heineken, por vencer', pHei.filter((x) => x.vence >= hs));
    sec('Cuentas que capturó la contadora', pCxp);
    secProv(pProv);
    sec('Marcado pagado: no aparece en el banco', L.filter((x) => x.est === 'nobanco'));
    sec('Pagados, por confirmar con el banco', L.filter((x) => x.est === 'marcado'));
    sec('Revisar: el folio aparece en el banco pero el importe no cuadra', L.filter((x) => x.est === 'revisar'));
    sec('Pagadas (están en el banco)', L.filter((x) => x.est === 'banco'));
    if (!L.length) host.append(el('p', 'note', 'No hay viajes embarcados este mes.'));
  }

  /* ---------- Por cobrar (Willy, 17-dic-2026): OXXO, Tiendas 3B y Bodega Aurrera; la encargada marca "Cobrado" y la noche lo confirma con el banco ---------- */
  function porCobrar(host, C) {
    cargaMarcas();
    const X = (C.cxc || { filas: [] }).filas.map((c) => { const m = st.marcas && st.marcas[c.key]; const est = c.estado === 'cobrado' || c.estado === 'banco' ? 'banco' : c.estado === 'nobanco' && m ? 'nobanco' : m ? 'marcado' : 'pendiente'; return { c, m, est }; });
    const hs = hoyISO();
    const pend = X.filter((x) => x.est === 'pendiente');
    const nMar = X.filter((x) => x.est === 'marcado').length;
    cifras(host, ['OXXO', 'Tiendas 3B', 'Bodega Aurrera'].map((cad) => { const P = pend.filter((x) => x.c.cadena === cad); const V = P.filter((x) => (x.c.vence || '') < hs); const sm = (A) => A.reduce((a, x) => a + (x.c.importe || 0), 0); return [cad, $$(sm(P)), P.length + (P.length === 1 ? ' factura' : ' facturas') + (V.length ? ' · ' + corto(sm(V)) + ' vencido' : ''), V.length ? 'warn' : null]; }).concat([['Marcadas, sin confirmar', String(nMar), 'pasan a verde cuando aparece el depósito']]));
    const ar = (C.cxc || {}).archivos || {}; host.append(el('p', 'note', Object.keys(ar).length ? 'De tus archivos: ' + Object.values(ar).join(', ') + '. Cuando cobres, dale "Marcar como cobrado"; queda en naranja hasta que en la noche aparezca el depósito en el banco, y ahí pasa a verde.' : 'Sube en "Subir archivos" los saldos de OXXO, 3B y Bodega Aurrera.'));
    const fila = (x) => {
      const r = el('div', 'pg-r ' + (x.est === 'pendiente' && (x.c.vence || '') < hs ? 'venc' : x.est));
      const izq = el('div', 'pg-i'); izq.append(el('b', null, x.c.cadena + ' · ' + x.c.folio), el('span', null, (x.c.nota || '') + (x.c.programado ? ' · dicen que pagan el ' + fc(x.c.programado) : '')), el('small', null, 'Vence ' + fc(x.c.vence) + ((x.c.vence || '') < hs && x.est === 'pendiente' ? ' · vencida' : '')));
      const imp = el('div', 'pg-imp'); imp.append(el('b', null, $$(x.c.importe)), el('small', null, 'por cobrar'));
      const der = el('div', 'pg-d');
      if (x.est === 'pendiente' && st.editando !== x.c.key) { const b = el('button', 'pg-btn pagar', 'Cobrar'); b.title = 'Ya la cobraste: dale aquí y pon la fecha'; b.type = 'button'; b.addEventListener('click', () => { st.editando = x.c.key; pintar(); }); der.append(b); }
      else if (x.est === 'pendiente') {
        const f = el('form', 'pg-f'); const fe = el('input'); fe.type = 'date'; fe.value = hs; const im = el('input'); im.type = 'number'; im.step = '0.01'; im.value = String(x.c.importe || '');
        const rf = el('input'); rf.type = 'text'; rf.placeholder = 'Referencia (opcional)'; const ok = el('button', 'pg-btn', 'Guardar'); ok.type = 'submit'; const no = el('button', 'pg-btn sec', 'Cancelar'); no.type = 'button'; no.addEventListener('click', () => { st.editando = null; pintar(); });
        const msg = el('small', 'cn-alerta'); f.append(fe, im, rf, ok, no, msg);
        f.addEventListener('submit', async (ev) => { ev.preventDefault(); ok.disabled = true; try { await rpcA('admin_marcar_pago', { p_dato: { pedido: x.c.key, importe: im.value, fecha_pago: fe.value, referencia: rf.value.trim(), nota: x.c.cadena + ' · ' + x.c.folio } }); st.marcas[x.c.key] = { pedido: x.c.key, importe: Number(im.value), fecha_pago: fe.value }; st.editando = null; pintar(); } catch (e) { msg.textContent = e.message; ok.disabled = false; } });
        der.append(f);
      } else {
        der.append(estPill(x.est, x.c.estado === 'cobrado' && !x.c.pago ? 'Cobrada según su archivo' : null, x.c.pago, x.m, 'cobrar', x.c.txt));
        if (x.est === 'marcado' || x.est === 'nobanco') { const u = el('button', 'pg-btn sec', 'Deshacer'); u.type = 'button'; u.addEventListener('click', async () => { u.disabled = true; try { await rpcA('admin_marcar_pago', { p_dato: { pedido: x.c.key, anular: true } }); delete st.marcas[x.c.key]; pintar(); } catch (e) { u.disabled = false; alert(e.message); } }); der.append(u); }
      }
      r.append(izq, imp, der); return r;
    };
    const sec = (t, A) => { if (!A.length) return; const h = el('div', 'cn-sec'); h.append(el('h4', null, t), el('span', null, A.length + (A.length === 1 ? ' factura' : ' facturas')), el('b', null, $$(A.reduce((a, x) => a + (x.c.importe || 0), 0)))); host.append(h); const w = el('div', 'pg-l'); A.sort((a, b) => (a.c.vence || '').localeCompare(b.c.vence || '')).forEach((x) => w.append(fila(x))); host.append(w); };
    sec('Vencidas', pend.filter((x) => (x.c.vence || '') < hs));
    sec('Por cobrar', pend.filter((x) => (x.c.vence || '') >= hs));
    sec('Marcada cobrada: no aparece el depósito', X.filter((x) => x.est === 'nobanco'));
    sec('Cobradas, por confirmar con el banco', X.filter((x) => x.est === 'marcado'));
    sec('Cobradas (últimos 60 días)', X.filter((x) => x.est === 'banco'));
    if (!X.length) host.append(el('p', 'note', 'Todavía no hay saldos de cadenas.'));
  }

  /* ---------- Banco (Willy, 30-dic-2026): cada movimiento con lo que se ligó; lo que no tiene factura es lo que hay que revisar ---------- */
  const TB = [['sinfactura', 'Sin factura (revisar)'], ['proveedor', 'Proveedores'], ['cadena', 'Cobros de cadenas'], ['heineken', 'Heineken'], ['ligado', 'Ligados'], ['efectivo', 'Efectivo de rutas'], ['nomina', 'Nómina'], ['tarjeta', 'Tarjeta y comisiones'], ['traspaso', 'Traspasos'], ['otro', 'Otros'], ['todos', 'Todos']];
  function banco(host, C) {
    const B = C.banco || { movs: [] }; const M = B.movs || [];
    if (!M.length) { host.append(el('p', 'note', 'Todavía no hay movimientos del banco. Súbelos en "Subir archivos" (lunes y jueves).')); return; }
    st.fb = st.fb || 'sinfactura'; st.bb = st.bb || '';
    const cnt = (k) => M.filter((m) => (k === 'todos' || m.tipo === k) && (!st.bb || m.banco === st.bb)).length;
    const ab = M.filter((m) => m.importe > 0).reduce((a, m) => a + m.importe, 0), ca = M.filter((m) => m.importe < 0).reduce((a, m) => a - m.importe, 0);
    cifras(host, [['Movimientos', String(M.length), (B.fuentes || []).map((f) => f.banco + ' ' + (f.desde ? fc(f.desde) + '–' + fc(f.hasta) : '')).join(' · ')], ['Entró', $$(ab), 'abonos'], ['Salió', $$(ca), 'cargos'],
      ['Sin factura', String(cnt('sinfactura')), 'pagos o cobros que no encontré en lo que subió Yadhel', cnt('sinfactura') ? 'bad' : 'ok']]);
    host.append(el('p', 'note', 'Cada movimiento dice con qué factura se ligó. Los de "Sin factura" son los que hay que revisar: o falta la factura en la relación de Yadhel, o el concepto no trae el folio.'));
    const bar = el('div', 'cn-tabs cn-sub');
    TB.forEach(([k, t]) => { const n = cnt(k); if (!n && k !== st.fb) return; const b = el('button', null, t + ' · ' + n); b.type = 'button'; b.setAttribute('aria-pressed', String(st.fb === k)); b.addEventListener('click', () => { st.fb = k; pintar(); }); bar.append(b); });
    const sb = el('select'); [['', 'Todos los bancos']].concat([...new Set(M.map((m) => m.banco))].map((b) => [b, b])).forEach(([k, t]) => { const o = el('option', null, t); o.value = k; sb.append(o); }); sb.value = st.bb; sb.addEventListener('change', () => { st.bb = sb.value; pintar(); });
    bar.append(sb); host.append(bar);
    const F = M.filter((m) => (st.fb === 'todos' || m.tipo === st.fb) && (!st.bb || m.banco === st.bb)).slice().reverse();
    host.append(tabla([['Fecha'], ['Banco'], ['Concepto'], ['Importe', 'num'], ['Con qué se ligó']], F.map((m) => {
      const imp = el('b', m.importe < 0 ? 'cn-neg' : 'cn-pos', (m.importe < 0 ? '−' : '+') + $$(Math.abs(m.importe)));
      const lg = m.tipo === 'sinfactura' ? el('span', 'pg-bad', '⚠ Sin factura') : el('span', m.tipo === 'proveedor' || m.tipo === 'cadena' ? 'pg-ok' : null, m.txt || '—');
      return { celdas: [fc(m.fecha) + (m.hora ? ' ' + m.hora : ''), m.banco, m.desc + (m.ref ? ' · ref ' + m.ref : ''), imp, lg] };
    })));
  }

  /* ---------- Historial (nada se borra aunque salga de los Excel) ---------- */
  function historial(host, C) {
    const H = C.historial || { meses: [], filas: [] };
    host.append(el('p', 'note', 'Todo lo que alguna vez estuvo por pagar o por cobrar se queda aquí, aunque se quite de los Excel. ' + n0(H.total || 0) + ' registros.'));
    if (H.meses.length) {
      const M = H.meses.slice(-12); const mx = Math.max(1, ...M.map((m) => Math.max(m.pagado, m.cobrado)));
      const g = el('div', 'hi-g');
      M.forEach((m) => { const c = el('div', 'hi-c'); const b = el('div', 'hi-b'); const p = el('i', 'p'); p.style.height = (m.pagado / mx * 100) + '%'; p.title = 'Pagado ' + $$(m.pagado); const q = el('i', 'c'); q.style.height = (m.cobrado / mx * 100) + '%'; q.title = 'Cobrado ' + $$(m.cobrado); b.append(p, q); c.append(b, el('small', null, MES[Number(m.mes.slice(5, 7)) - 1] + ' ' + m.mes.slice(2, 4))); g.append(c); });
      const ley = el('div', 'cal-ley'); [['#C0392B', 'Pagado (Heineken y proveedores)'], ['#1F9D57', 'Cobrado (cadenas)']].forEach(([c, t]) => { const sp = el('span'); const i = el('i'); i.style.background = c; sp.append(i, document.createTextNode(t)); ley.append(sp); });
      host.append(g, ley);
      host.append(tabla([['Mes'], ['Pagado a Heineken', 'num'], ['Pagado a proveedores', 'num'], ['Cobrado', 'num'], ['Quedó por pagar', 'num'], ['Quedó por cobrar', 'num']], H.meses.slice().reverse().map((m) => { const h = (x) => (Math.abs(x || 0) < 0.005 ? '—' : $$(x)); return { celdas: [MES[Number(m.mes.slice(5, 7)) - 1] + ' ' + m.mes.slice(0, 4), h(m.heineken), h(m.proveedores), h(m.cobrado), h(m.porPagar), h(m.porCobrar)] }; })));
    }
    const sel = el('select', 'cn-sel'); [['', 'Todo'], ['pagar', 'Pagos'], ['cobrar', 'Cobros']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if ((st.hTipo || '') === v) o.selected = true; sel.append(o); }); sel.addEventListener('change', () => { st.hTipo = sel.value; pintar(); });
    host.append(el('h4', 'cn-h', 'Movimientos'), sel);
    const F = H.filas.filter((r) => !st.hTipo || r.tipo === st.hTipo).slice(0, 200);
    host.append(tabla([['Fecha'], ['Qué'], ['Con quién'], ['Folio'], ['Importe', 'num'], ['Estado']], F.map((r) => ({ celdas: [fc(r.fechaPago || r.salio || r.vence), r.tipo === 'pagar' ? 'Pago' : 'Cobro', r.contraparte || '', r.folio || '', $$(r.importe), r.estado] }))));
  }

  /* ---------- Subir archivos desde el admin (la encargada de banca): movimientos lunes y jueves, estados de cuenta el día 7 ---------- */
  const TIPOS = [['movimientos', 'Movimientos del banco', 'Lunes y jueves. Elige el banco y sube los movimientos de esa cuenta. Santander: CSV o el PDF de Consulta de movimientos. Azteca: Excel o PDF.'], ['edo_banco', 'Estado de cuenta del banco', 'El día 7 de cada mes, el PDF del mes anterior.'], ['edo_heineken', 'Estado de cuenta de Heineken', 'El PDF o Excel con los documentos pendientes.'], ['proveedores', 'Relación de proveedores', 'Tu Excel de la relación de proveedores, completo (cuenta la hoja más reciente). La nómina no se toma.'], ['facturas', 'Saldos de cadenas (OXXO, 3B, Bodega Aurrera)', 'Tus Excel de SALDO ADEUDO OXXO, SALDO ADEUDO 3B y SALDO BODEGA AURRERA, tal cual los llevas. Puedes subir los tres juntos.'], ['pagos', 'Comprobantes de pago', 'Pagos a Heineken y a proveedores.']];
  const leer64 = (file) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => mal(new Error('No se pudo leer el archivo')); r.readAsDataURL(file); });
  // (Willy, 30-dic-2026) subir archivos en tarjetas: una por banco y una por archivo, se sube con un solo toque
  function subir(host, C) {
    if (!st.subidos && !st.subCargando) { st.subCargando = true; rpcA('admin_archivos', { p_dias: 60 }).then((L) => { st.subidos = L || []; }).catch(() => { st.subidos = []; }).finally(() => { st.subCargando = false; pintar(); }); }
    const L = (st.subidos || []).filter((x) => x.tipo !== 'viaje_recibido');
    const ult = (tipo, banco) => L.find((x) => x.tipo === tipo && (!banco || (x.datos && x.datos.banco) === banco));
    const hs = hoyISO(); const dd = (f) => Math.round((new Date(hs + 'T12:00:00') - new Date(String(f).slice(0, 10) + 'T12:00:00')) / 864e5);
    const cob = (C.depositos && C.depositos.cobertura) || {};
    function tarjeta(o) {
      const u = ult(o.tipo, o.banco); const dias = u ? dd(u.subido_en) : null;
      const estado = !u ? ['falta', 'Nunca se ha subido'] : dias <= (o.cada || 99) ? ['ok', 'Subido ' + (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días')] : ['tarde', 'Último hace ' + dias + ' días'];
      const c = el('div', 'up-c ' + estado[0] + (o.otro ? ' otro' : ''));
      const top = el('div', 'up-top'); top.append(el('span', 'up-ic', o.ic || '📄'), el('div', 'up-t', null));
      top.lastChild.append(el('b', null, o.titulo), el('small', null, o.cuando));
      c.append(top);
      const est = el('div', 'up-est'); est.append(el('span', 'up-dot'), el('span', null, estado[1]));
      if (o.cubre) est.append(el('small', null, 'Movimientos al ' + fc(o.cubre)));
      c.append(est);
      if (u) c.append(el('small', 'up-nom', u.nombre + (u.subido_por ? ' · ' + u.subido_por : '')));
      if (o.otro) c.append(el('small', 'up-nom', o.otro));
      const inp = el('input'); inp.type = 'file'; inp.multiple = true; inp.accept = o.accept || '.csv,.xlsx,.xls,.pdf,image/*'; inp.hidden = true;
      const b = el('button', 'up-b' + (o.otro ? ' sec' : ''), o.otro ? 'Subirlo yo' : 'Subir archivo'); b.type = 'button';
      const msg = el('small', 'up-msg');
      b.addEventListener('click', () => inp.click());
      inp.addEventListener('change', async () => {
        const files = [...(inp.files || [])]; if (!files.length) return; b.disabled = true; let n = 0;
        try {
          for (const file of files) { if (file.size > 10 * 1024 * 1024) throw new Error(file.name + ' pesa más de 10 MB.'); b.textContent = 'Subiendo ' + (n + 1) + ' de ' + files.length + '…'; await rpcA('subir_archivo', { p_tipo: o.tipo, p_nombre: file.name, p_mime: file.type || '', p_contenido: await leer64(file), p_datos: o.banco ? { banco: o.banco } : {} }); n++; }
          st.subidos = null; st.upOk = o.titulo + ': ' + n + ' archivo' + (n > 1 ? 's' : '') + ' subido' + (n > 1 ? 's' : '') + '. Esta noche se concilia.'; pintar();
        } catch (e) { msg.textContent = (n ? 'Se subieron ' + n + '. ' : '') + e.message; b.disabled = false; b.textContent = 'Subir archivo'; }
      });
      c.append(el('p', 'up-ay', o.ayuda), b, inp, msg);
      return c;
    }
    if (st.upOk) { host.append(el('div', 'up-okmsg', '✓ ' + st.upOk)); st.upOk = null; }
    // ¿qué toca hoy?
    const wd = new Date(hs + 'T12:00:00').getDay(), md = new Date(hs + 'T12:00:00').getDate();
    const toca = []; if (wd === 1 || wd === 4) toca.push('los movimientos de los 3 bancos'); if (md === 7) toca.push('los estados de cuenta del mes pasado');
    host.append(el('div', 'up-hoy ' + (toca.length ? 'si' : 'no'), toca.length ? 'Hoy toca subir ' + toca.join(' y ') + '.' : 'Hoy no toca subir nada. Los movimientos van lunes y jueves; los estados de cuenta, el día 7.'));
    host.append(el('h4', 'cn-h', 'Movimientos del banco · lunes y jueves'));
    const g1 = el('div', 'up-g');
    [['Santander', 'Santander', 'CSV o el PDF de "Consulta de movimientos".'], ['Azteca', 'Banco Azteca', 'Excel o PDF de movimientos.'], ['Citibanamex', 'Citibanamex', 'Excel, CSV o PDF de movimientos.']].forEach(([k, t, ay]) =>
      g1.append(tarjeta({ tipo: 'movimientos', banco: k, titulo: t, cuando: 'Lunes y jueves', ic: '🏦', ayuda: ay, cada: 4, cubre: cob[k] })));
    host.append(g1);
    host.append(el('h4', 'cn-h', 'Cada mes y cuando llegue'));
    const g2 = el('div', 'up-g');
    g2.append(tarjeta({ tipo: 'edo_banco', titulo: 'Estados de cuenta', cuando: 'El día 7 de cada mes', ic: '📑', ayuda: 'El PDF del mes anterior de cada banco. Puedes subir los tres juntos.', cada: 31, accept: '.pdf' }));
    g2.append(tarjeta({ tipo: 'edo_heineken', titulo: 'Estado de cuenta de Heineken', cuando: 'Cuando llegue', ic: '🍺', ayuda: 'El PDF o Excel con los documentos pendientes.' }));
    g2.append(tarjeta({ tipo: 'pagos', titulo: 'Comprobantes de pago', cuando: 'Cuando pagues', ic: '🧾', ayuda: 'Pagos a Heineken y a proveedores.' }));
    host.append(g2);
    host.append(el('h4', 'cn-h', 'Lo que sube Yadhel'));
    const g3 = el('div', 'up-g');
    g3.append(tarjeta({ tipo: 'proveedores', titulo: 'Cuentas por pagar', cuando: 'Relación de proveedores', ic: '📤', ayuda: 'El Excel de la relación de proveedores, completo.', cada: 8, otro: 'Lo sube Yadhel en su página.', accept: '.xlsx,.xls,.csv' }));
    g3.append(tarjeta({ tipo: 'facturas', titulo: 'Cuentas por cobrar', cuando: 'Saldos OXXO, 3B y Bodega Aurrera', ic: '📥', ayuda: 'Los Excel de SALDO ADEUDO OXXO, 3B y BODEGA AURRERA.', cada: 8, otro: 'Lo sube Yadhel en su página.', accept: '.xlsx,.xls,.csv' }));
    host.append(g3);
    // semanas: lo que tocaba y si se subió
    const cal = el('div', 'vr-cal');
    for (let i = 28; i >= 0; i--) {
      const f0 = masDias(hs, -i); if (f0 < '2026-12-17') continue; const d = new Date(f0 + 'T12:00:00'); const w = d.getDay(); const m = d.getDate();
      [[w === 1 || w === 4, 'movimientos', 'Movimientos'], [m === 7, 'edo_banco', 'Estados de cuenta']].forEach(([si, tipo, txt]) => {
        if (!si) return; const ok = L.some((x) => x.tipo === tipo && (x.subido_en || '').slice(0, 10) >= f0 && (x.subido_en || '').slice(0, 10) <= masDias(f0, 1));
        const c = el('div', ok ? 'ok' : f0 === hs ? 'hoy' : 'no'); c.append(el('b', null, fc(f0)), el('br'), document.createTextNode(txt + (ok ? ' ✓' : f0 === hs ? ' · hoy' : ' · falta'))); cal.append(c);
      });
    }
    if (cal.children.length) { const dt = el('details', 'up-det'); dt.append(el('summary', null, 'Lo que tocaba subir estas semanas'), cal); host.append(dt); }
    if (L.length) { const N = Object.fromEntries(TIPOS.map((x) => [x[0], x[1]])); const dt = el('details', 'up-det'); dt.append(el('summary', null, 'Todos los archivos subidos (' + L.length + ')'), tabla([['Cuándo'], ['Quién'], ['Qué'], ['Archivo']], L.slice(0, 40).map((x) => ({ celdas: [fc(x.subido_en), x.subido_por || '', (N[x.tipo] || x.tipo) + (x.datos && x.datos.banco ? ' · ' + x.datos.banco : ''), x.nombre || ''] })))); host.append(dt); }
  }

  let hostG = null;
  function pintar() {
    const host = hostG; if (!host) return; host.replaceChildren();
    const C = datos();
    if (!C) { host.append(el('p', 'note', 'La conciliación aparece después de la corrida de la noche.')); return; }
    const tabs = el('div', 'cn-tabs');
    [['pagar', 'Por pagar'], ['cobrar', 'Por cobrar'], ['banco', 'Banco'], ['viajes', 'Viajes Heineken'], ['depositos', 'Depósitos de rutas'], ['calendario', 'Calendario'], ['gv', 'Gasto variable'], ['historial', 'Historial'], ['subir', 'Subir archivos']].forEach(([k, t]) => {
      const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(st.tab === k)); b.addEventListener('click', () => { st.tab = k; pintar(); }); tabs.append(b);
    });
    host.append(tabs, el('p', 'note', 'Datos al ' + fc(C.corte) + (C.depositos && C.depositos.cobertura ? ' · Bancos: ' + Object.entries(C.depositos.cobertura).map(([b, f]) => b + ' ' + (f ? 'al ' + fc(f) : 'falta')).join(', ') : '')));
    const cuerpo = el('div', 'cn-cuerpo'); host.append(cuerpo);
    if (st.tab === 'gv') { if (window.CPN_GV) window.CPN_GV(cuerpo, pintar); else cuerpo.append(el('p', 'note', 'Cargando…')); } else if (st.tab === 'calendario') calendario(cuerpo, C); else if (st.tab === 'pagar') porPagar(cuerpo, C); else if (st.tab === 'banco') banco(cuerpo, C); else if (st.tab === 'cobrar') porCobrar(cuerpo, C); else if (st.tab === 'historial') historial(cuerpo, C); else if (st.tab === 'subir') subir(cuerpo, C); else if (st.tab === 'viajes') viajes(cuerpo, C); else if (st.tab === 'depositos') depositos(cuerpo, C); else archivos(cuerpo, C);
    if ((C.avisos || []).length) { const ul = el('ul', 'cn-avisos'); C.avisos.forEach((a) => ul.append(el('li', null, a))); host.append(el('h4', 'cn-h', 'Avisos de la corrida'), ul); }
  }
  window.dash.draw('conciTodo', (host) => { hostG = host; pintar(); });
})();
