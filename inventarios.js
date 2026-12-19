/* Inventarios (Willy, 25-nov-2026): en una sola pantalla los dos almacenes (Piedras Negras y Mixtequilla) y los camiones de cada ruta.
   Días de inventario, cuándo se acaba cada producto (días de venta, sin domingos) y semáforo: rojo < 7, naranja < 15, verde 15 o más.
   Fuentes: abasto_sku + abasto_res (Piedras Negras, inventario que sube Rubí), dias_mix (Mixtequilla, el que sube Joselin),
   inventario_ruta + inventario (camiones, Power Sales). data-draw="inventariosTodo" */
(function () {
  if (!window.dash) return;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const rows = (k) => { const d = dash.data(k); return d && d.status === 'ok' ? d.data : []; };
  const n0 = (v) => (v == null ? '—' : (Math.round(v) + 0).toLocaleString('es-MX'));
  const n1 = (v) => (v == null ? '—' : (Math.round(v * 10) / 10 + 0).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  const fd = (s) => { if (!s) return '—'; const d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const acaba = (f0, d) => { if (d == null || !f0) return '—'; const f = new Date(String(f0).slice(0, 10) + 'T12:00:00'); let n = Math.floor(d); while (n > 0) { f.setDate(f.getDate() + 1); if (f.getDay() !== 0) n--; } return f.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const sem = (d) => (d == null ? ['—', ''] : d <= 0 ? ['Agotado', 'iv-r'] : d < 7 ? ['Rojo', 'iv-r'] : d < 15 ? ['Naranja', 'iv-a'] : ['Verde', 'iv-v']);
  const st = { tab: 'pn', q: '', ruta: '' };

  function tabla(cols, filas, semCol) {
    const tw = el('div', 'tblwrap'); const t = el('table', 'cpn-t');
    const h = el('tr'); cols.forEach(([c, k]) => h.append(el('th', k || null, c))); t.append(el('thead')); t.tHead.append(h);
    const b = el('tbody'); filas.forEach((f) => { const tr = el('tr'); f.forEach((v, i) => { const td = el('td', cols[i][1] || null); if (i === semCol && Array.isArray(v)) { const s = el('span', 'iv-sem ' + v[1], v[0]); td.append(s); } else td.textContent = v; tr.append(td); }); b.append(tr); });
    if (!filas.length) { const tr = el('tr'); const td = el('td', 'note', 'Sin productos.'); td.colSpan = cols.length; tr.append(td); b.append(tr); }
    t.append(b); tw.append(t); return tw;
  }

  function almacen(F, f0, archivo, base) {
    const w = el('div');
    F = F.filter((x) => ((x.almacen || 0) + (x.camiones || 0)) > 0 || (x.ventaDia || 0) >= 1).sort((a, b) => (b.almacen || 0) - (a.almacen || 0) || (b.camiones || 0) - (a.camiones || 0));   // (Willy, 29-nov) de más a menos cajas
    if (st.q) F = F.filter((x) => String(x.producto || '').toLowerCase().includes(st.q) || String(x.clave).includes(st.q));
    const ag = F.filter((x) => x.dias != null && x.dias <= 0), r = F.filter((x) => x.dias != null && x.dias > 0 && x.dias < 7), a = F.filter((x) => x.dias != null && x.dias >= 7 && x.dias < 15);
    const tl = el('div', 'pr-tiles'); const t = (k, v, s, c) => { const d = el('div', 'ht' + (c ? ' ' + c : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); tl.append(d); };
    t('Inventario del', fd(f0), archivo || '');
    t('Agotados', n0(ag.length), ag.slice(0, 3).map((x) => x.producto).join(', ') || 'ninguno', ag.length ? 'bad' : 'ok');
    t('Se acaban en menos de 7 días', n0(r.length), r.slice(0, 3).map((x) => x.producto).join(', ') || 'ninguno', r.length ? 'bad' : 'ok');
    t('Entre 7 y 15 días', n0(a.length), '', a.length ? 'warn' : 'ok');
    w.append(tl, el('p', 'note', base + ' "Se acaba el" cuenta solo días de venta (sin domingos) y no incluye lo que viene en camino.'));
    w.append(tabla([['Producto'], ['Almacén', 'num'], ['En camiones', 'num'], ['Venta al día', 'num'], ['Días de inventario', 'num'], ['Se acaba el'], ['Semáforo']],
      F.map((x) => [x.producto, n0(x.almacen), n0(x.camiones), n1(x.ventaDia), n1(x.dias), acaba(f0, x.dias), sem(x.dias)]), 6));
    return w;
  }

  function rutas() {
    const w = el('div'); const IR = rows('inventario_ruta'); const I = rows('inventario');
    const tl = el('div', 'pr-tiles'); const t = (k, v, s, c) => { const d = el('div', 'ht' + (c ? ' ' + c : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); tl.append(d); };
    const sinA = IR.filter((x) => (x.diasSinArqueo || 0) >= 2);
    t('Cajas a bordo (todas las rutas)', n0(IR.reduce((s, x) => s + (x.cajasTeoricas || 0), 0)), 'teórico de Power Sales');
    t('Rutas sin arqueo de 2 días o más', n0(sinA.length), sinA.map((x) => x.ruta).join(', ') || 'todas al día', sinA.length ? 'warn' : 'ok');
    t('Diferencias en arqueos del mes', n0(IR.reduce((s, x) => s + (x.diferenciasArqueo || 0), 0)), '', IR.some((x) => x.diferenciasArqueo) ? 'warn' : 'ok');
    w.append(tl, el('p', 'note', 'Teórico = último arqueo + cargas − ventas − devoluciones. Elige una ruta para ver qué trae por producto.'));
    w.append(tabla([['Ruta'], ['Vendedor'], ['Último arqueo'], ['Días sin arqueo', 'num'], ['Arqueos en el mes', 'num'], ['Diferencias', 'num'], ['Cajas a bordo', 'num'], ['Estado']],
      IR.map((x) => [x.ruta, x.vendedor || '', x.ultimoArqueo || 'sin arqueo', n0(x.diasSinArqueo), n0(x.arqueosMes), n0(x.diferenciasArqueo), n0(x.cajasTeoricas), x.estado || ''])));
    const bar = el('div', 'vc-bar'); const s = el('select', 'vc-sel'); s.append(new Option('Producto por producto: elige una ruta', ''));
    IR.forEach((x) => { const o = new Option(x.ruta + ' · ' + (x.vendedor || ''), x.ruta); o.selected = st.ruta === x.ruta; s.append(o); });
    s.addEventListener('change', () => { st.ruta = s.value; pintar(); }); bar.append(s); w.append(bar);
    if (st.ruta) {
      let D = I.filter((x) => x.ruta === st.ruta && (x.teorico || 0) !== 0).sort((a, b) => (b.teorico || 0) - (a.teorico || 0));
      if (st.q) D = D.filter((x) => String(x.producto || '').toLowerCase().includes(st.q));
      w.append(tabla([['Producto'], ['Último arqueo', 'num'], ['Cargas', 'num'], ['Ventas', 'num'], ['Devoluciones', 'num'], ['A bordo', 'num'], ['Hl', 'num']],
        D.map((x) => [x.producto, n0(x.arqueo), n0(x.cargas), n0(x.ventas), n0(x.devoluciones), n0(x.teorico), n1(x.hl)])));
    }
    return w;
  }

  // ---- Inventario por día con fecha real (Willy, 18-dic-2026) ----
  const pronR = () => { const d = dash.data('pron_rubi'); return d && d.status === 'ok' && d.data && d.data.length ? d.data[0] : null; };
  const pronMix = () => {
    const P = pronR(); const d = dash.data('dias_mix'); const M = d && d.status === 'ok' && d.data && d.data.length ? d.data[0] : null;
    if (!P || !M || !M.ventaDiaMix) return null;
    const alm = {}; (M.filas || []).forEach((x) => { alm[x.clave] = x.almacen || 0; });
    const cat = {}; (P.invRep || []).forEach((x) => { cat[String(x.clave)] = x; });
    const ks = new Set([...Object.keys(cat), ...Object.keys(M.ventaDiaMix), ...Object.keys(alm)]);
    const invRep = [...ks].map((k) => { const b = cat[k] || {}; return { clave: k, sku: b.sku || '', producto: b.producto || k, almacen: alm[k] || 0, camiones: 0, cxt: b.cxt || 0, ventaDia: M.ventaDiaMix[k] || 0, lxc: b.lxc || 0, facMes: b.facMes || 1 }; });
    return { generado: P.generado, fecha: M.fecha || P.fecha, inventarioArchivo: M.archivo || '', invRep };
  };
  const cuandoR = (s) => new Date(s).toLocaleString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const diasDesde = (s) => { const a = new Date(s); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); };
  const sbClave = () => (window.CPN && window.CPN.sbAdmin) || null;
  const cacheF = {};
  async function lista() {
    if (st.lista) return st.lista;
    const L = await window.cpnRpc('mis_inventarios', { p_clave: sbClave() });
    st.lista = ((L && L.data) || L || []).filter((x) => /\.xls[xm]?$/i.test(x.nombre || '')).sort((a, b) => Date.parse(b.subido_en) - Date.parse(a.subido_en));
    return st.lista;
  }
  async function leerInv(x) {
    if (cacheF[x.id]) return cacheF[x.id];
    const f = await window.cpnRpc('admin_inventario', { p_clave: sbClave(), p_id: x.id }); const v = (f && f.data) || f;
    const bin = atob(v.contenido); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    cacheF[x.id] = window.CPN_INVREP.leer(new Blob([a])); return cacheF[x.id];
  }
  st.selDia = st.selDia || {}; st.selCmp = st.selCmp || {};
  function porDia(ced) {
    const w = el('div');
    const P = ced === 'Piedras Negras' ? pronR() : pronMix();
    w.append(el('p', 'note', ced === 'Piedras Negras' ? 'Inventarios de Piedras Negras que subió Rubí, contra la venta diaria de toda la empresa en el mes.' : 'Inventarios de Mixtequilla que subió Joselin (o Rubí), contra la venta diaria de las rutas 4 y 6 en el mes (incluye el Oxxo y el 3B que surte la 4).'));
    const box = el('div'); w.append(box);
    if (!sbClave() || !window.cpnRpc) { box.append(el('p', 'note', 'Entra como administrador para ver los inventarios que subieron.')); return w; }
    box.append(el('p', 'note', 'Cargando los inventarios que subieron…'));
    lista().then(async (Lall) => {
      const L = Lall.filter((x) => x.almacen === ced);
      box.replaceChildren();
      if (!L.length) { box.append(el('p', 'note', 'Todavía no han subido inventarios de ' + ced + '.')); return; }
      const ult = L[0], dd = diasDesde(ult.subido_en);
      const tl = el('div', 'pr-tiles'); const t = (k, v, s2, c) => { const d = el('div', 'ht' + (c ? ' ' + c : '')); d.append(el('span', null, k), el('b', null, v)); if (s2) d.append(el('small', null, s2)); tl.append(d); };
      t('Último inventario que subieron', cuandoR(ult.subido_en), ult.nombre);
      t('Antigüedad', dd === 0 ? 'de hoy' : dd === 1 ? 'de ayer' : 'hace ' + dd + ' días', dd >= 2 ? 'No han subido inventario nuevo: los días de inventario están calculados con un conteo viejo.' : '', dd >= 2 ? 'bad' : dd === 1 ? 'warn' : 'ok');
      box.append(tl);
      const bar = el('div', 'vc-bar');
      const mk = (lab, val, conNada) => { const lb = el('label', 'note', lab + ' '); const s2 = el('select', 'vc-sel'); if (conNada) s2.append(new Option('No comparar', '')); L.forEach((x) => { const o = new Option(cuandoR(x.subido_en) + ' · ' + x.nombre, x.id); o.selected = String(x.id) === String(val); s2.append(o); }); lb.append(s2); bar.append(lb); return s2; };
      const sel = st.selDia[ced] || ult.id; const iSel = L.findIndex((x) => String(x.id) === String(sel));
      const cmpDef = st.selCmp[ced] !== undefined ? st.selCmp[ced] : (L[iSel + 1] ? L[iSel + 1].id : '');
      const sD = mk('Inventario del día', sel, false), sC = mk('Comparar contra', cmpDef, true);
      sD.addEventListener('change', () => { st.selDia[ced] = sD.value; delete st.selCmp[ced]; pintar(); });
      sC.addEventListener('change', () => { st.selCmp[ced] = sC.value; pintar(); });
      box.append(bar);
      const mov = el('div'); const rep = el('div'); box.append(mov, rep);
      const x = L.find((y) => String(y.id) === String(sel)) || ult; const xc = L.find((y) => String(y.id) === String(cmpDef));
      rep.append(el('p', 'note', 'Leyendo ' + x.nombre + '…'));
      try {
        const A = await leerInv(x);
        rep.replaceChildren();
        if (P) window.CPN_INVREP.render(rep, P, { archivo: x.nombre + ' (subido ' + cuandoR(x.subido_en) + ')', cuando: Date.parse(x.subido_en), porClave: A.porClave, nombres: A.nombres });
        else rep.append(el('p', 'note', 'Falta la venta diaria: aparece con la actualización de la noche.'));
        if (xc) {
          const B = await leerInv(xc);
          const nom = Object.assign({}, B.nombres, A.nombres); (P && P.invRep || []).forEach((r) => { if (!nom[r.clave]) nom[r.clave] = r.producto; });
          const ks = new Set([...Object.keys(A.porClave), ...Object.keys(B.porClave)]);
          let F = [...ks].map((k) => ({ k, p: nom[k] || k, a: B.porClave[k] || 0, b: A.porClave[k] || 0 })).map((r) => Object.assign(r, { d: r.b - r.a })).filter((r) => r.a || r.b);
          if (st.q) F = F.filter((r) => String(r.p).toLowerCase().includes(st.q) || r.k.includes(st.q));
          F.sort((m, n) => Math.abs(n.d) - Math.abs(m.d));
          const ta = F.reduce((s2, r) => s2 + r.a, 0), tb = F.reduce((s2, r) => s2 + r.b, 0);
          const t2 = el('div', 'pr-tiles'); const tt = (k, v, s2, c) => { const d = el('div', 'ht' + (c ? ' ' + c : '')); d.append(el('span', null, k), el('b', null, v)); if (s2) d.append(el('small', null, s2)); t2.append(d); };
          tt('Cajas el ' + fd(xc.subido_en), n0(ta), xc.nombre); tt('Cajas el ' + fd(x.subido_en), n0(tb), x.nombre); tt('Cambio', (tb - ta >= 0 ? '+' : '') + n0(tb - ta), 'cajas en almacén', tb < ta ? 'warn' : 'ok');
          tt('Productos que se movieron', n0(F.filter((r) => r.d).length), 'de ' + n0(F.length));
          mov.append(el('h4', null, 'Cómo se movió el almacén'), t2, el('p', 'note', 'Diferencia de cajas en almacén entre los dos inventarios (entradas de viajes menos lo que se cargó a las rutas). De mayor a menor movimiento.'),
            tabla([['Producto'], ['Clave'], ['Cajas ' + fd(xc.subido_en), 'num'], ['Cajas ' + fd(x.subido_en), 'num'], ['Diferencia', 'num']], F.map((r) => [r.p, r.k, n0(r.a), n0(r.b), (r.d > 0 ? '+' : '') + n0(r.d)])));
          if (x.nombre === xc.nombre || JSON.stringify(A.porClave) === JSON.stringify(B.porClave)) mov.prepend(el('p', 'note', 'Ojo: los dos inventarios traen exactamente las mismas cajas: parece el mismo archivo subido dos veces.'));
        }
      } catch (err) { rep.replaceChildren(el('p', 'note', 'No se pudo leer el inventario: ' + err.message)); }
    }).catch((err) => { box.replaceChildren(el('p', 'note', 'No se pudo leer la lista de inventarios: ' + err.message)); });
    return w;
  }

  let E = null;
  function pintar() {
    if (!E) return; E.replaceChildren();
    const res = rows('abasto_res')[0] || {}; const M = rows('dias_mix')[0] || {};
    const bar = el('div', 'vc-bar'); const tabs = el('div', 'iv-tabs');
    [['pn', 'Almacén Piedras Negras'], ['mix', 'Almacén Mixtequilla'], ['rutas', 'Camiones por ruta']].forEach(([k, txt]) => { const b = el('button', 'iv-tab' + (st.tab === k ? ' on' : ''), txt); b.type = 'button'; b.setAttribute('aria-pressed', st.tab === k); b.addEventListener('click', () => { st.tab = k; pintar(); }); tabs.append(b); });
    const q = el('input', 'vc-sel'); q.type = 'search'; q.placeholder = 'Buscar producto'; q.value = st.q; q.setAttribute('aria-label', 'Buscar producto');
    q.addEventListener('input', () => { st.q = q.value.trim().toLowerCase(); clearTimeout(q._t); q._t = setTimeout(() => { pintar(); const n = E.querySelector('input[type=search]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
    bar.append(tabs, q); E.append(bar);
    // (Willy, 25-nov-2026) los dos almacenes con el mismo reporte que imprimen Rubí y Joselin (último Excel subido, de más a menos venta);
    // se quitó de Almacén para no repetirlo. Los contenedores se guardan para no volver a bajar el Excel cada vez que se pinta.
    // (Willy, 18-dic-2026) "necesito que me pongas la fecha real" y "filtrar por día para ver cómo se mueve":
    // se lee la lista de inventarios que de verdad subieron Rubí y Joselin (Supabase, con su fecha y hora de subida),
    // se elige el día, se ve el reporte de ese inventario y cómo se movió contra otro día.
    if (st.tab === 'pn' || st.tab === 'mix') E.append(porDia(st.tab === 'pn' ? 'Piedras Negras' : 'Mixtequilla'));
    else E.append(rutas());
  }

  dash.draw('inventariosTodo', (e) => { E = e; pintar(); });
})();
