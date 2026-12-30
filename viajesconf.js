/* Viajes por confirmar (Willy, 30-dic-2026): los viajes que ya salieron de planta (Programa de Franquicias) le aparecen
   a Rubí (Piedras Negras) y a Joselin (Mixtequilla) ya llenos; cada una confirma lo que bajó en SU almacén.
   Un viaje puede llegar primero a Mixtequilla y seguir a Piedras Negras: lo que una confirma se le descuenta a la otra.
   Se guarda como 'viaje_recibido' (un registro por almacén; manda el último). Solo cajas, nunca pesos. */
(function () {
  const PN = 'Piedras Negras', MX = 'Mixtequilla', DESDE = '2026-12-01';
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
  const n0 = (x) => Math.round(Number(x || 0)).toLocaleString('es-MX');
  const nt = (x) => Number(x || 0).toLocaleString('es-MX', { maximumFractionDigits: 2 });
  const dia = (s) => (s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) : '');
  const otro = (a) => (a === MX ? PN : MX);
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

  // {pedido: {almacen: {datos, en}}} con lo más nuevo de cada almacén: lo de este momento + lo que trajo la corrida de la noche
  function registros(lista, viajes) {
    const R = {};
    const pon = (ped, alm, x) => { if (!ped) return; const g = R[ped] || (R[ped] = {}); if (!g[alm] || String(x.en) > String(g[alm].en)) g[alm] = x; };
    (lista || []).filter((x) => x.tipo === 'viaje_recibido').forEach((x) => pon(String((x.datos || {}).pedido || ''), x.almacen || (x.datos || {}).almacen || PN, { datos: x.datos || {}, en: x.subido_en }));
    (viajes || []).forEach((v) => (v.recibidos || []).forEach((r) => pon(String(v.pedido), r.almacen, { datos: r, en: r.en })));
    return R;
  }
  const cajasDe = (reg, mat) => (reg.datos.productos || []).filter((q) => String(q.material) === String(mat)).reduce((a, q) => a + Number(q.cajas || 0), 0);
  // qué falta de cada producto y si el viaje ya quedó cerrado
  function estado(v, regs) {
    const G = regs || {}; const alms = Object.keys(G);
    const prods = v.productos.map((x) => { const rec = alms.reduce((a, k) => a + cajasDe(G[k], x.material), 0); return Object.assign({}, x, { rec, falta: Math.max(0, x.cajas - rec), sobra: Math.max(0, rec - x.cajas) }); });
    const completo = alms.length > 0 && prods.every((x) => x.falta <= 1);
    const sigue = alms.length === 1 && (G[alms[0]].datos || {}).resto === 'sigue';
    return { prods, alms, completo, cerrado: completo || (alms.length > 0 && !sigue), cuadra: completo && prods.every((x) => x.sobra <= 1), faltan: prods.reduce((a, x) => a + (x.falta > 1 ? x.falta : 0), 0) };
  }
  const pendientes = (viajes, R, alm) => (viajes || []).filter((v) => v.fechaReal && v.fechaReal >= DESDE && !(R[v.pedido] || {})[alm] && !estado(v, R[v.pedido]).cerrado);
  const cxpDe = (x) => (x.tarimas && Number.isInteger(x.tarimas) ? x.cajas / x.tarimas : 0);   // 0 = viene suelto: se cuenta en cajas
  const enTarimas = (x, cajas) => { const k = cxpDe(x); return k ? nt(cajas / k) + (cajas / k === 1 ? ' tarima' : ' tarimas') : n0(cajas) + ' cajas'; };

  function tarjeta(v, regs, alm, abrir) {
    const E = estado(v, regs); const o = otro(alm); const ya = (regs || {})[o];
    const b = el('button', 'vr-card pend vc-c'); b.type = 'button';
    b.append(el('b', null, 'Pedido ' + v.pedido), el('span', null, 'Salió de planta ' + dia(v.fechaReal) + (v.entrega ? ' · entrega ' + v.entrega : '')));
    const F = E.prods.filter((x) => x.falta > 1);
    b.append(el('span', 'vc-pr', F.slice(0, 3).map((x) => x.producto + ': ' + enTarimas(x, x.falta)).join(' · ') + (F.length > 3 ? ' · y ' + (F.length - 3) + ' más' : '')));
    if (ya) b.append(el('small', 'vc-ya', o + ' ya confirmó su parte el ' + dia(ya.en) + '. Aquí ves solo lo que falta por bajar.'));
    b.append(el('span', 'vc-ir', 'Confirmar ›'));
    b.addEventListener('click', () => abrir(v)); return b;
  }

  // pantalla para confirmar; previo = lo que este almacén ya había confirmado (para corregir)
  function confirmar(host, v, regs, alm, op) {
    const o = otro(alm); const G = Object.assign({}, regs || {}); const previo = (G[alm] || {}).datos || null; delete G[alm];
    const E = estado(v, G); const ya = G[o]; const P = E.prods.filter((x) => x.falta > 1 || (previo && cajasDe({ datos: previo }, x.material) > 0));
    host.replaceChildren();
    const f = el('div', 'vr-form');
    const vb = el('button', 'vc-volver', '‹ Regresar a la lista'); vb.type = 'button'; vb.addEventListener('click', op.volver); f.append(vb);
    const cab = el('div', 'vr-remcab'); cab.append(el('b', null, 'Pedido ' + v.pedido), el('small', null, 'Salió ' + dia(v.fechaReal))); f.append(cab);
    if (ya) f.append(el('p', 'pp-mia', o + ' ya confirmó ' + n0(E.prods.reduce((a, x) => a + x.rec, 0)) + ' cajas de este viaje. Confirma lo que bajó en ' + alm + '.'));
    else f.append(el('p', 'pp-mia', 'Esto es lo que salió de planta. Confirma lo que bajó en ' + alm + '.'));
    const T = el('div', 'vc-t'); const hd = el('div', 'vc-r vc-h'); hd.append(el('span', null, 'Producto'), el('span', 'num', ya ? 'Falta por bajar' : 'Salió'), el('span', 'num vc-in', 'Bajó aquí')); T.append(hd);
    const I = P.map((x) => {
      const k = cxpDe(x); const r = el('div', 'vc-r'); const i = el('input'); i.type = 'number'; i.min = '0'; i.step = k ? '1' : 'any'; i.inputMode = k ? 'numeric' : 'decimal'; i.setAttribute('aria-label', 'Bajó aquí de ' + x.producto + (k ? ' (tarimas)' : ' (cajas)'));
      const c0 = previo ? cajasDe({ datos: previo }, x.material) : x.falta; i.value = k ? String(+(c0 / k).toFixed(2)) : String(c0);
      const n = el('span', 'vc-n'); n.append(el('b', null, x.producto), el('small', null, 'código ' + x.material));
      const s = el('span', 'num'); s.append(el('b', null, enTarimas(x, x.falta)), el('small', null, k ? n0(x.falta) + ' cajas' : 'vienen sueltas'));
      const w = el('span', 'vc-in'); w.append(i, el('small', null, k ? 'tarimas' : 'cajas')); r.append(n, s, w); T.append(r);
      const z = { x, i, r, cajas: () => (k ? Math.round(Number(i.value || 0) * k) : Math.round(Number(i.value || 0))), tarimas: () => (k ? Number(i.value || 0) : +(Number(i.value || 0) / ((op.cat[String(x.material)] || {}).cxp || 1)).toFixed(3)) };
      i.addEventListener('input', () => rev()); return z;
    });
    f.append(T);
    const fr = el('input'); fr.type = 'date'; const hoy = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); fr.max = hoy; fr.min = v.fechaReal; fr.value = (previo && previo.fechaRecibido) || ((Date.parse(hoy) - Date.parse(v.fechaReal)) / 864e5 <= 3 ? hoy : '');   // viaje viejo: que pongan el día de verdad
    const lf = el('label', 'vr-campo'); lf.append(el('span', null, 'Día que llegó a ' + alm), fr); f.append(lf);
    const resto = el('fieldset', 'vc-resto'); resto.hidden = true; resto.append(el('legend', null, '¿Qué pasó con lo que falta?'));
    [['sigue', 'Sigue en el camión: se baja en ' + o], ['cierra', 'Ya no llega: faltó producto']].forEach(([val, t]) => { const l = el('label'); const i = el('input'); i.type = 'radio'; i.name = 'vc-resto'; i.value = val; if (previo && previo.resto === val) i.checked = true; l.append(i, el('span', null, t)); resto.append(l); });
    f.append(resto);
    const nota = el('textarea'); nota.rows = 2; nota.placeholder = 'Nota (producto dañado, faltante, algo que no venía en la lista…)'; nota.value = (previo && previo.nota) || ''; f.append(nota);
    const lab = el('label', 'pp-file'); const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*,.pdf'; const nom = el('span', null, 'Foto de la remisión (opcional)'); lab.append(inp, el('b', null, 'Tomar foto o elegir archivo'), nom);
    inp.addEventListener('change', () => { nom.textContent = inp.files && inp.files[0] ? inp.files[0].name : 'Foto de la remisión (opcional)'; }); f.append(lab);
    const msg = el('p', 'pp-err');
    const b1 = el('button', 'pp-btn', ya ? 'Sí, llegó todo lo que faltaba' : 'Sí, llegó completo'); b1.type = 'button';
    const b2 = el('button', 'pp-btn sec', ya ? 'Llegó otra cantidad' : 'Llegó solo una parte u otra cantidad'); b2.type = 'button';
    const b3 = el('button', 'pp-btn', 'Confirmar lo que bajó aquí'); b3.type = 'button';
    const acc = el('div', 'vc-acc'); acc.append(b1, b2, b3); f.append(acc, msg);
    if (op.remision && !previo) { const l = el('button', 'vc-lnk', 'Prefiero capturar la nota de remisión completa'); l.type = 'button'; l.addEventListener('click', () => op.remision(v)); f.append(l); }
    const faltaAun = () => I.some((z) => z.x.falta - z.cajas() > 1);
    const rev = () => { I.forEach((z) => z.r.classList.toggle('dif', Math.abs(z.x.falta - z.cajas()) > 1)); resto.hidden = ya || !faltaAun(); };
    const modo = (ed) => { f.classList.toggle('vc-ed', ed); b1.hidden = b2.hidden = ed; b3.hidden = !ed; if (ed) rev(); };
    modo(!!previo);
    b2.addEventListener('click', () => { modo(true); if (I[0]) { I[0].i.focus(); I[0].i.select(); } });
    const guardar = async (b, todo) => {
      msg.textContent = '';
      if (!todo) { const m = I.find((z) => z.i.value === '' || Number(z.i.value) < 0); if (m) { msg.textContent = 'Pon cuánto bajó de ' + m.x.producto + ' (0 si no bajó nada).'; m.i.focus(); return; } }
      const pr = I.map((z) => ({ material: String(z.x.material), producto: z.x.producto, tarimas: todo ? (cxpDe(z.x) ? z.x.falta / cxpDe(z.x) : +(z.x.falta / ((op.cat[String(z.x.material)] || {}).cxp || 1)).toFixed(3)) : z.tarimas(), cajas: todo ? z.x.falta : z.cajas() }));
      const total = pr.reduce((a, q) => a + q.cajas, 0);
      if (!total && !ya) { msg.textContent = 'Si en ' + alm + ' no bajó nada, no lo confirmes: el viaje se quita solo cuando lo confirme ' + o + '.'; return; }
      let res = 'cierra';
      if (!todo && !ya && faltaAun()) { const c = resto.querySelector('input:checked'); if (!c) { resto.hidden = false; msg.textContent = 'Dinos qué pasó con lo que falta.'; return; } res = c.value; }
      if (!fr.value) { msg.textContent = 'Pon el día que llegó.'; fr.focus(); return; }
      const file = inp.files && inp.files[0]; if (file && file.size > 10 * 1024 * 1024) { msg.textContent = 'La foto es muy grande (máximo 10 MB).'; return; }
      const txt = b.textContent; [b1, b2, b3].forEach((q) => { q.disabled = true; }); b.textContent = 'Guardando…';
      try {
        const datos = { origen: 'confirma', pedido: String(v.pedido), entrega: v.entrega || '', pedidoPago: (previo && previo.pedidoPago) || '', fechaEmbarque: v.fechaReal, fecha: v.fechaReal, fechaRecibido: fr.value, almacen: alm, nota: nota.value.trim(), resto: res, productos: pr.filter((q) => q.cajas > 0) };
        await op.guardar(datos, file);
        const E2 = estado(v, Object.assign({}, G, { [alm]: { datos } }));
        op.listo('Confirmaste ' + n0(total) + ' cajas del pedido ' + v.pedido + ' en ' + alm + '. ' + (E2.cuadra ? 'El viaje quedó completo.' : !E2.cerrado ? 'Lo que falta (' + n0(E2.faltan) + ' cajas) ya le aparece a ' + o + '.' : E2.faltan ? 'Quedaron ' + n0(E2.faltan) + ' cajas sin llegar: sale como diferencia en Conciliación.' : 'Llegó más de lo que decía el Programa: sale como diferencia en Conciliación.'), datos);
      } catch (e) { msg.textContent = e.message; [b1, b2, b3].forEach((q) => { q.disabled = false; }); b.textContent = txt; }
    };
    b1.addEventListener('click', () => guardar(b1, true)); b3.addEventListener('click', () => guardar(b3, false));
    host.append(f);
  }

  // aviso en el Inicio
  async function aviso(host, viajes, alm, rpc, clave, abrir) {
    try {
      const R = registros(await rpc('mis_archivos', { p_clave: clave() }), viajes); const n = pendientes(viajes, R, alm).length; if (!n) return;
      const b = el('button', 'vr-card pend vc-av'); b.type = 'button'; b.append(el('b', null, plural(n, 'viaje por confirmar', 'viajes por confirmar')), el('span', null, 'Ya salieron de planta. Confirma los que llegaron a ' + alm + '.'), el('span', 'vc-ir', 'Ver viajes ›')); b.addEventListener('click', abrir); host.append(b);
    } catch (e) { /* sin señal: se ve al abrir la sección */ }
  }
  window.CPN_VC = { registros, estado, pendientes, tarjeta, confirmar, aviso, DESDE };
})();
