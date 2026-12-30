/* Almacén del admin (Willy, 29-nov-2026): una sola pantalla, limpia.
   1) Almacén: eliges CEDIS (Piedras Negras / Mixtequilla) y el día del inventario que subieron Rubí o Joselin;
      sale el reporte de días de inventario en el formato de siempre (CPN_INVREP) y el archivo se puede descargar
      o mandar a la programación.
   2) Programación S+2: con el inventario que elijas de cada CEDIS le das "Calcular" y se arma el pronóstico
      (CPN_PRON, con las reglas de días de Willy). Sin el Programa de Franquicias ni tablas repetidas. */
(function () {
  if (!window.dash) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const clave = () => (window.CPN && window.CPN.sbAdmin) || null;
  const rpc = (fn, b) => window.cpnRpc(fn, Object.assign({ p_clave: clave() }, b || {}));
  const CED = ['Piedras Negras', 'Mixtequilla'];
  const st = { cedis: 'Piedras Negras', sel: {}, lista: null, cache: {}, prog: { pn: null, mix: null }, cargando: false };
  const cuando = (s) => new Date(s).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  const pronR = () => { const d = dash.data('pron_rubi'); return d && d.status === 'ok' && d.data && d.data.length ? d.data[0] : null; };
  const pronMix = () => {
    const P = pronR(); const d = dash.data('dias_mix'); const M = d && d.status === 'ok' && d.data && d.data.length ? d.data[0] : null;
    if (!P || !M || !M.ventaDiaMix) return null;
    const cat = {}; (P.invRep || []).forEach((x) => { cat[String(x.clave)] = x; });
    const ks = new Set([...Object.keys(cat), ...Object.keys(M.ventaDiaMix)]);
    const invRep = [...ks].map((k) => { const b = cat[k] || {}; return { clave: k, sku: b.sku || '', producto: b.producto || k, almacen: 0, camiones: 0, cxt: b.cxt || 0, ventaDia: M.ventaDiaMix[k] || 0, lxc: b.lxc || 0, facMes: b.facMes || 1 }; });
    return { generado: P.generado, fecha: M.fecha || P.fecha, inventarioArchivo: M.archivo || '', invRep };
  };

  async function lista() {
    if (st.lista) return st.lista;
    const L = await rpc('mis_inventarios');
    st.lista = (L || []).filter((x) => CED.includes(x.almacen) && /\.xls[xm]?$/i.test(x.nombre || ''));
    return st.lista;
  }
  async function archivo(x) {
    if (st.cache[x.id]) return st.cache[x.id];
    const f = await rpc('admin_inventario', { p_id: x.id });
    const bin = atob(f.contenido); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const R = await window.CPN_INVREP.leer(new Blob([u]));
    st.cache[x.id] = { x, porClave: R.porClave, nombres: R.nombres };
    return st.cache[x.id];
  }
  const ultimo = (ced) => (st.lista || []).find((x) => x.almacen === ced) || null;

  /* ---------- 1. Almacén ---------- */
  let H1 = null;
  async function pintaAlm() {
    const e = H1; if (!e) return;
    e.replaceChildren();
    if (!clave()) { e.append(el('p', 'note', 'Conectando…')); clearTimeout(e._t); e._t = setTimeout(pintaAlm, 3000); return; }
    let L;
    try { L = await lista(); } catch (err) { e.append(el('p', 'note', 'No se pudieron leer los inventarios: ' + err.message)); return; }
    const M = L.filter((x) => x.almacen === st.cedis);
    if (!st.sel[st.cedis] && M[0]) st.sel[st.cedis] = M[0].id;
    const x = M.find((y) => y.id === st.sel[st.cedis]) || M[0] || null;

    const bar = el('div', 'al-bar');
    const seg = el('div', 'seg');
    CED.forEach((c) => { const b = el('button', null, c); b.type = 'button'; b.setAttribute('aria-pressed', String(st.cedis === c)); b.addEventListener('click', () => { st.cedis = c; pintaAlm(); }); seg.append(b); });
    const lab = el('label', 'al-campo'); lab.append(el('span', null, 'Inventario del día'));
    const s = el('select', 'vc-sel');
    if (!M.length) s.append(new Option('Sin archivos', ''));
    M.forEach((y) => { const o = new Option(cuando(y.subido_en) + ' · ' + y.nombre, y.id); o.selected = x && y.id === x.id; s.append(o); });
    s.addEventListener('change', () => { st.sel[st.cedis] = Number(s.value) || s.value; pintaAlm(); });
    lab.append(s);
    const acc = el('div', 'al-acc');
    const bD = el('button', 'pp-btn pr-sec', 'Descargar Excel'); bD.type = 'button'; bD.disabled = !x;
    bD.addEventListener('click', () => { if (x && window.CPN_BAJAR) window.CPN_BAJAR(x, bD); });
    const bP = el('button', 'pp-btn', 'Usar en la programación'); bP.type = 'button'; bP.disabled = !x;
    bP.addEventListener('click', () => { if (!x) return; st.prog[st.cedis === 'Piedras Negras' ? 'pn' : 'mix'] = x.id; pintaProg(); const c = H2 && H2.closest('.card'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    acc.append(bD, bP);
    bar.append(seg, lab, acc); e.append(bar);

    const rep = el('div'); e.append(rep);
    const P = st.cedis === 'Piedras Negras' ? pronR() : pronMix();
    if (!x) { rep.append(el('p', 'note', 'Todavía no han subido inventarios de ' + st.cedis + '.')); return; }
    if (!P || !window.CPN_INVREP) { rep.append(el('p', 'note', 'Falta la venta del mes: aparece con la actualización de la noche.')); return; }
    rep.append(el('p', 'note', 'Cargando el inventario…'));
    try {
      const A = await archivo(x);
      window.CPN_INVREP.render(rep, P, { archivo: x.nombre, cuando: Date.parse(x.subido_en), porClave: A.porClave, nombres: A.nombres });
      rep.prepend(el('p', 'al-nota', st.cedis === 'Piedras Negras' ? 'Venta diaria de toda la empresa en el mes.' : 'Venta diaria de las rutas 4 y 6 en el mes (incluye Oxxo y 3B que surte la 4).'));
    } catch (err) { rep.replaceChildren(el('p', 'note', 'No se pudo leer el archivo: ' + err.message)); }
  }
  dash.draw('almX', (e) => { H1 = e; pintaAlm(); });

  /* ---------- 2. Programación S+2 ---------- */
  let H2 = null;
  async function pintaProg(calcular) {
    const e = H2; if (!e) return;
    if (!clave()) { e.replaceChildren(el('p', 'note', 'Conectando…')); clearTimeout(e._t); e._t = setTimeout(() => pintaProg(calcular), 3000); return; }
    try { await lista(); } catch (err) { e.replaceChildren(el('p', 'note', 'No se pudieron leer los inventarios: ' + err.message)); return; }
    if (st.prog.pn == null && ultimo('Piedras Negras')) st.prog.pn = ultimo('Piedras Negras').id;
    if (st.prog.mix == null && ultimo('Mixtequilla')) st.prog.mix = ultimo('Mixtequilla').id;
    let box = e.querySelector('.al-prog');
    if (!box || !calcular) {
      e.replaceChildren();
      const bar = el('div', 'al-bar');
      const sel = (txt, ced, k, conNo) => { const l = el('label', 'al-campo'); l.append(el('span', null, txt)); const s = el('select', 'vc-sel');
        if (conNo) s.append(new Option('No sumar', '0'));
        (st.lista || []).filter((x) => x.almacen === ced).forEach((x) => { const o = new Option(cuando(x.subido_en) + ' · ' + x.nombre, x.id); o.selected = String(x.id) === String(st.prog[k]); s.append(o); });
        if (conNo && String(st.prog[k]) === '0') s.value = '0';
        s.addEventListener('change', () => { st.prog[k] = s.value; }); l.append(s); return l; };
      const bC = el('button', 'pp-btn', 'Calcular'); bC.type = 'button'; bC.addEventListener('click', () => pintaProg(true));
      bar.append(sel('Inventario Piedras Negras', 'Piedras Negras', 'pn', false), sel('Inventario Mixtequilla', 'Mixtequilla', 'mix', true), bC);
      e.append(bar, el('p', 'al-nota', 'Reglas: todos los SKU a 15 días (si ya tiene más, no se pide) · mínimo 3 viajes por semana · lo que falte para el mínimo o la meta se completa con cuarto XX Lager (731) · viajes de 16, 17 o 18 tarimas.'));
      box = el('div', 'al-prog'); e.append(box);
      if (!calcular) { box.append(el('p', 'note', 'Elige los inventarios y dale Calcular.')); return; }
    }
    const P0 = pronR();
    if (!P0 || !window.CPN_PRON) { box.replaceChildren(el('p', 'note', 'Falta la venta del mes: aparece con la actualización de la noche.')); return; }
    box.replaceChildren(el('p', 'note', 'Calculando…'));
    try {
      const xp = (st.lista || []).find((x) => String(x.id) === String(st.prog.pn));
      const xm = (st.lista || []).find((x) => String(x.id) === String(st.prog.mix));
      const A = xp ? await archivo(xp) : null; const B = xm ? await archivo(xm) : null;
      const productos = (P0.productos || []).map((p) => {
        const k = String(p.clave); if (!A && !B) return p;
        const nuevo = (A && A.porClave[k] != null ? A.porClave[k] : (A ? 0 : p.almacen || 0)) + (B && B.porClave[k] != null ? B.porClave[k] : 0);
        const q = Object.assign({}, p); const dif = nuevo - (p.almacen || 0); q.almacen = nuevo; q.inicioS2 = (p.inicioS2 || 0) + dif;
        q.diasFinS1 = p.ventaDia > 0 ? q.inicioS2 / p.ventaDia : null; q.diasHoy = p.ventaDia > 0 ? (nuevo + (p.camiones || 0)) / p.ventaDia : null; return q;
      });
      const nom = [xp && ('PN ' + xp.nombre), xm && ('Mixtequilla ' + xm.nombre)].filter(Boolean).join(' + ');
      const P = Object.assign({}, P0, { productos, inventarioArchivo: nom || P0.inventarioArchivo });
      window.CPN_PRON.render(box, P, { sinLS: true, nuevo: true, compacto: true, cuando: xp ? new Date(xp.subido_en) : null });
    } catch (err) { box.replaceChildren(el('p', 'note', 'No se pudo calcular: ' + err.message)); }
  }
  // (29-dic-2026, Willy) Va en su propio botón «Pronóstico y programación» y se calcula solo con el último inventario de cada CEDIS.
  dash.draw('progX', (e) => { H2 = e; if (!e.querySelector('.al-prog')) pintaProg(true); });
})();
