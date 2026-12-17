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
  const fc = (f) => { if (!f) return '—'; const d = new Date(String(f).slice(0, 10) + 'T12:00:00'); return DIA[d.getDay()] + ' ' + d.getDate() + ' ' + MES[d.getMonth()]; };
  const COL = { verde: ['Cuadra', 'cn-v'], naranja: ['Falta un paso', 'cn-n'], rojo: ['Diferencia', 'cn-r'] };
  const st = { tab: 'viajes', filtro: { viajes: null, depositos: null }, ruta: '', abierto: {} };

  function datos() { const d = window.dash.data('conciliacion'); if (!d || d.status !== 'ok') return null; return Array.isArray(d.data) ? d.data[0] : d.data; }
  const punto = (e) => el('span', 'cn-dot ' + (COL[e] || ['', ''])[1], '');

  function semaforo(host, R, key, txt) {
    const g = el('div', 'cn-sem');
    ['rojo', 'naranja', 'verde'].forEach((k) => {
      const b = el('button', 'cn-t ' + COL[k][1]); b.type = 'button'; b.setAttribute('aria-pressed', String(st.filtro[key] === k));
      b.append(el('b', null, n0(R[k] || 0)), el('span', null, COL[k][0]), el('small', null, txt[k]));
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
    const c = el('div', 'cn-paso ' + (est === 'ok' || est === true ? 'cn-v' : est === 'dif' || est === 'vencido' ? 'cn-r' : 'cn-n'));
    c.append(el('b', null, (est === 'ok' || est === true ? '✓ ' : est === 'dif' || est === 'vencido' ? '✗ ' : '… ') + txt)); if (sub) c.append(el('small', null, sub)); return c;
  }
  function detalleViaje(v) {
    const w = el('div', 'cn-dv');
    const p = el('div', 'cn-pasos');
    p.append(pasoChip('Programado', true, 'pedido ' + v.pedido + (v.fechaPlan ? ' · ' + fc(v.fechaPlan) : '')));
    p.append(pasoChip('Embarcado', true, fc(v.fechaReal) + (v.entrega ? ' · entrega ' + v.entrega : '')));
    p.append(pasoChip('Recibido en almacén', v.pasos.recibido, v.recibido ? (v.recibido.almacen || '') + ' · ' + (v.recibido.por || '') + ' · ' + fc(v.recibido.en) + (v.recibido.archivo ? ' · con archivo' : '') : 'sin capturar'));
    p.append(pasoChip('Cargo de Heineken', v.pasos.cargo, v.cargo ? 'doc ' + v.cargo.documento + ' · ' + $$(v.cargo.importe) + ' · vence ' + fc(v.cargo.vence) : 'no aparece todavía'));
    p.append(pasoChip('Pagado', v.pasos.pagado, v.pasos.pagado === 'ok' ? 'se ve en el banco' : v.pasos.pagado === 'vencido' ? 'vencido' : 'no se ve el pago'));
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
    const F = V.filas.filter((v) => !st.filtro.viajes || v.estado === st.filtro.viajes);
    if (!F.length) host.append(el('p', 'note', V.filas.length ? 'Ningún viaje en ese color.' : 'Todavía no hay viajes embarcados este mes.'));
    else host.append(tabla([[''], ['Llegó'], ['Pedido'], ['Cajas', 'num'], ['Valor', 'num'], ['Cargo Heineken', 'num'], ['Qué pasa']],
      F.map((v) => ({ v, celdas: [punto(v.estado), fc(v.fechaReal), v.pedido, n0(v.cajas), $$(v.valuacion), v.cargo ? $$(v.cargo.importe) : '—', v.motivo], detalle: st.abierto['v' + v.pedido] ? detalleViaje(v) : null })),
      (f) => { st.abierto['v' + f.v.pedido] = !st.abierto['v' + f.v.pedido]; pintar(); }));
    const S = V.cargosSinViaje || [];
    if (S.length) {
      host.append(el('h4', 'cn-h', 'Cargos de Heineken que no empatan con ningún viaje (' + S.length + ')'));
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
    host.append(el('p', 'note', 'Se empatan los depósitos en efectivo seguidos del mismo día cuya suma da lo liquidado (±$1), hasta 2 días hábiles después. Si no sale ruta por ruta pero el total del día cuadra, queda en verde como depósito conjunto. Últimos movimientos del banco: ' + fc(D.ultimoMovimiento) + '.'));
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

  let hostG = null;
  function pintar() {
    const host = hostG; if (!host) return; host.replaceChildren();
    const C = datos();
    if (!C) { host.append(el('p', 'note', 'La conciliación aparece después de la corrida de la noche.')); return; }
    const tabs = el('div', 'cn-tabs');
    [['viajes', 'Viajes Heineken'], ['depositos', 'Depósitos de rutas'], ['archivos', 'Archivos de la contadora']].forEach(([k, t]) => {
      const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(st.tab === k)); b.addEventListener('click', () => { st.tab = k; pintar(); }); tabs.append(b);
    });
    host.append(tabs, el('p', 'note', 'Corte: ' + fc(C.corte) + ' · Programa: ' + (C.programa || '—')));
    const cuerpo = el('div', 'cn-cuerpo'); host.append(cuerpo);
    if (st.tab === 'viajes') viajes(cuerpo, C); else if (st.tab === 'depositos') depositos(cuerpo, C); else archivos(cuerpo, C);
    if ((C.avisos || []).length) { const ul = el('ul', 'cn-avisos'); C.avisos.forEach((a) => ul.append(el('li', null, a))); host.append(el('h4', 'cn-h', 'Avisos de la corrida'), ul); }
  }
  window.dash.draw('conciTodo', (host) => { hostG = host; pintar(); });
})();
