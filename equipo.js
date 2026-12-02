/* Panel del administrador · Equipo (13-nov-2026): tareas, cumplimiento, verificación con llamadas y código de acceso.
   Habla con Supabase con la clave del panel, que viene dentro de datos.enc.json (cifrado con la contraseña de Willy). */
(function () {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const AREA = { vendedor: 'Vendedor', almacen_pn: 'Almacén PN', almacen_mix: 'Almacén Mixtequilla', recepcion: 'Recepción', sistemas: 'SIAD y Power Sales', encargada_mix: 'Encargada Mixtequilla', admin: 'Willy' };
  const RES = { recibio: 'Sí recibió', no_recibio: 'No recibió', no_contesto: 'No contestó', numero_equivocado: 'Número equivocado' };
  const EST = { abierta: ['Pendiente', 'warn'], devuelta: ['Devuelta', 'bad'], respondida: ['Por revisar', 'bad'], aprobada: ['Cerrada', 'ok'], cancelada: ['Cancelada', ''] };
  const hoy = () => new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10);
  const dia = (s) => { if (!s) return ''; const d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return d.toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const hora = (s) => (s ? new Date(s).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  const money = (v) => '$' + Number(v || 0).toLocaleString('es-MX', { maximumFractionDigits: 0 });
  const st = { resumen: null, tareas: null, llamadas: null, filtro: 'pendientes', persona: 'todas', cargando: false, error: null };
  const clave = () => (window.CPN && window.CPN.sbAdmin) || null;
  const rpc = (fn, b) => window.cpnRpc(fn, Object.assign({ p_clave: clave() }, b || {}));

  async function cargar() {
    if (!clave()) { st.error = 'La conexión del panel llega con la actualización de datos de esta noche. Mañana ya aparece aquí.'; dibujar(); return; }
    st.cargando = true; st.error = null; dibujar();
    await crearFijas();
    try {
      const [r, t, l, inv] = await Promise.all([rpc('admin_resumen'), rpc('admin_tareas'), rpc('admin_llamadas', { p_dias: 30 }), rpc('mis_inventarios').catch(() => [])]);
      st.resumen = r; st.tareas = t; st.llamadas = l; st.inventarios = inv;
    } catch (e) { st.error = e.message; }
    st.cargando = false; dibujar();
  }
  const dibujar = () => ['eqResumen', 'eqFijas', 'eqNueva', 'eqLista', 'eqCodigo', 'verResumen', 'verLista', 'eqInventarios'].forEach((n) => dash.draw(n));
  const aviso = (e) => { if (st.error) { e.append(el('p', 'note', st.error)); return true; } if (!st.resumen) { e.append(el('p', 'note', st.cargando ? 'Cargando…' : '')); return true; } return false; };


  /* ---------- Tareas fijas (Willy, 29-nov-2026) ----------
     Se programan solas: cada noche (y cada vez que se abre el panel) se crean las de hoy y mañana, una por persona y por día.
     Ellas solo le dan palomita y pueden dejar anotaciones. */
  const FIJAS = [
    { id: 'inv_inicio', titulo: 'Subir el inventario de inicio de día, imprimirlo y archivarlo', a: [[2, 'almacen_pn'], [3, 'almacen_mix']], cuando: 'diaria' },
    { id: 'frescura', titulo: 'Agregar la frescura en el inventario', a: [[2, 'almacen_pn'], [3, 'almacen_mix']], cuando: 'lunes' },
    { id: 's1_bryan', titulo: 'Mandar la programación S+1 a Bryan', a: [[2, 'almacen_pn']], cuando: 'lunes' },
    { id: 'comodato', titulo: 'Pedir el comodato de envase', a: [[2, 'almacen_pn']], cuando: 'dia10' },
    { id: 'piz_viajes', titulo: 'Actualizar los viajes en el pizarrón', a: [[2, 'almacen_pn']], cuando: 'diaria' },
    { id: 'piz_meta', titulo: 'Actualizar el avance de la meta en el pizarrón', a: [[2, 'almacen_pn']], cuando: 'diaria' },
  ];
  window.CPN_FIJAS = FIJAS;
  const tocaFija = (f, iso) => { const d = new Date(iso + 'T12:00:00'); const w = d.getDay();
    if (f.cuando === 'diaria') return w !== 0; if (f.cuando === 'lunes') return w === 1; if (f.cuando === 'dia10') return d.getDate() === 10; return false; };
  const CUANDO = { diaria: 'diaria (lunes a sábado)', lunes: 'cada lunes', dia10: 'los días 10 de cada mes' };
  function tareasFijas(dias) {
    const out = []; const base = Date.now() - 6 * 3600e3;
    for (let k = 0; k < dias; k++) {
      const iso = new Date(base + k * 86400e3).toISOString().slice(0, 10);
      FIJAS.forEach((f) => { if (!tocaFija(f, iso)) return;
        f.a.forEach(([pid, rol]) => out.push({ titulo: f.titulo, detalle: 'Tarea fija, ' + CUANDO[f.cuando] + '. Dale palomita cuando la hagas y, si quieres, deja una anotación.', rol_destino: rol, asignada_a: pid,
          origen: 'admin', tipo: 'fija', datos: { fija: f.id, fecha: iso }, prioridad: 'media', fecha_limite: iso, clave_unica: 'fija|' + f.id + '|' + pid + '|' + iso })); });
    }
    return out;
  }
  async function crearFijas() { if (!clave()) return; try { const T = tareasFijas(2); if (T.length) await rpc('admin_guardar_tareas', { p_tareas: T }); } catch (e) { console.warn('[equipo] fijas', e.message); } }
  window.CPN_CREAR_FIJAS = crearFijas;

  dash.draw('eqFijas', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const T = (st.tareas || []).filter((t) => t.tipo === 'fija');
    const DESDE = '2026-11-30';   // empezaron el lunes 30-nov-2026
    const dias = []; for (let k = 6; k >= -1; k--) dias.push(new Date(Date.now() - 6 * 3600e3 - k * 86400e3).toISOString().slice(0, 10));
    const P = st.resumen.personas || []; const nom = (id) => (P.find((p) => p.id === id) || {}).nombre || '';
    const t = el('table', 'cpn-t'); const h = el('tr'); h.append(el('th', null, 'Tarea'), el('th', null, 'Quién'));
    dias.forEach((d) => h.append(el('th', 'num', dia(d)))); h.append(el('th', null, 'Última anotación')); t.append(el('thead')); t.tHead.append(h);
    const b = el('tbody');
    FIJAS.forEach((f) => f.a.forEach(([pid]) => {
      const tr = el('tr'); tr.append(el('td', 'wrap', f.titulo), el('td', null, nom(pid)));
      let ult = null;
      dias.forEach((d) => { const x = T.find((y) => y.clave_unica === 'fija|' + f.id + '|' + pid + '|' + d);
        let txt = '', cls = 'num';
        if (!tocaFija(f, d) || d < DESDE) txt = '';
        else if (!x) txt = '·';
        else if (['respondida', 'aprobada'].includes(x.estado)) { txt = '✓'; cls += ' ok'; if (x.respuesta) ult = x; }
        else if (d < hoy()) { txt = '✗'; cls += ' bad'; }
        else { txt = d > hoy() ? 'mañana' : 'pendiente'; cls += d > hoy() ? '' : ' warn'; }
        const td = el('td', cls, txt); if (x && x.respuesta) td.title = x.respuesta; tr.append(td); });
      const nota = ult && ult.respuesta && ult.respuesta.replace(/^✔ Hecha( · )?/, '');
      tr.append(el('td', 'wrap', nota ? dia(ult.datos && ult.datos.fecha) + ': ' + nota : '—')); b.append(tr);
    }));
    t.append(b); const w = el('div', 'tblwrap'); w.append(t); e.append(w);
    e.append(el('p', 'note', '✓ hecha · ✗ no la marcaron ese día · pendiente = de hoy. Pasa el dedo o el mouse sobre una ✓ para ver la anotación.'));
  });

  /* ---------- Descargar los archivos que suben Rubí y Joselin (Willy, 29-nov-2026) ----------
     En el iPhone (app en la pantalla de inicio) el enlace de descarga no hace nada: ahí se abre el menú de compartir
     para guardarlo en Archivos o mandarlo por WhatsApp; en la compu se descarga normal. */
  async function bajarArchivo(x, bt) {
    if (bt) bt.disabled = true;
    try {
      const f = await rpc('admin_inventario', { p_id: x.id });
      const bin = atob(f.contenido); let u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      let nom = (f.almacen || x.almacen || '').replace(/ /g, '_') + ' ' + String(f.subido_en || x.subido_en).slice(0, 10) + ' ' + (f.nombre || x.nombre);
      let tipo = f.tipo || 'application/octet-stream';
      // (1-dic-2026, Willy) el Excel sale con el costo de cada SKU y el dinero parado (nota de precios del mes)
      if (window.CPN_COSTEAR) { try { const c = await window.CPN_COSTEAR(u, nom); if (c) { u = c.u; nom = c.nombre; tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; } } catch (e) { console.warn('costos inventario', e); } }
      const file = (typeof File === 'function') ? new File([u], nom, { type: tipo }) : null;
      const movil = /iPhone|iPad|Android/i.test(navigator.userAgent || '');
      if (movil && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: nom }); } catch (e) { /* canceló */ }
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: tipo }));
        a.download = nom; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      }
    } catch (err) { alert('No se pudo descargar: ' + err.message); }
    if (bt) bt.disabled = false;
  }
  window.CPN_BAJAR = bajarArchivo;
  const DIAS_ARCH = 30;
  dash.draw('invArchivos', async (e) => {
    if (!clave()) { e.replaceChildren(el('p', 'note', 'La conexión llega con la actualización de la noche.')); return; }
    if (e._cargando) return; e._cargando = true;
    e.replaceChildren(el('p', 'note', 'Cargando archivos…'));
    let L = [];
    try { L = await rpc('mis_inventarios'); } catch (err) { e.replaceChildren(el('p', 'note', 'No se pudieron leer los archivos: ' + err.message)); e._cargando = false; return; }
    e._cargando = false;
    const desde = Date.now() - DIAS_ARCH * 86400e3;
    L = (L || []).filter((x) => Date.parse(x.subido_en) >= desde);
    e.replaceChildren();
    if (!L.length) { e.append(el('p', 'note', 'No han subido inventarios en los últimos ' + DIAS_ARCH + ' días.')); return; }
    const grid = el('div', 'grid');
    [['Piedras Negras', 'Rubí'], ['Mixtequilla', 'Joselin o Rubí']].forEach(([alm, quien]) => {
      const M = L.filter((x) => x.almacen === alm);
      const c = el('div'); c.append(el('h4', null, alm + ' · sube ' + quien));
      if (!M.length) { c.append(el('p', 'note', 'Sin archivos.')); grid.append(c); return; }
      const t = el('table', 'cpn-t'); const h = el('tr'); ['Archivo', 'Subido', ''].forEach((z) => h.append(el('th', null, z))); t.append(el('thead')); t.tHead.append(h);
      const b = el('tbody');
      M.forEach((x) => { const tr = el('tr'); const td = el('td'); const bt = el('button', 'pill', 'Descargar'); bt.type = 'button'; bt.addEventListener('click', () => bajarArchivo(x, bt)); td.append(bt);
        tr.append(el('td', 'wrap', x.nombre), el('td', null, hora(x.subido_en)), td); b.append(tr); });
      t.append(b); const w = el('div', 'tblwrap'); w.append(t); c.append(w); grid.append(c);
    });
    e.append(grid);
  });

  /* ---------- Inventarios que sube Rubí (17-nov-2026) ---------- */
  dash.draw('eqInventarios', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const L = st.inventarios || [];
    if (!L.length) { e.append(el('p', 'note', 'Rubí todavía no ha subido inventarios desde su página.')); return; }
    const t = el('table', 'cpn-t'); const h = el('tr'); ['Almacén', 'Archivo', 'Subido', ''].forEach((x) => h.append(el('th', null, x))); t.append(el('thead')); t.tHead.append(h);
    const b = el('tbody');
    L.forEach((x) => {
      const tr = el('tr'); const td = el('td'); const bt = el('button', 'pill', 'Descargar'); bt.type = 'button';
      bt.addEventListener('click', () => bajarArchivo(x, bt));
      td.append(bt); tr.append(el('td', null, x.almacen), el('td', null, x.nombre), el('td', null, hora(x.subido_en)), td); b.append(tr);
    });
    t.append(b); e.append(t);
  });

  /* ---------- Cumplimiento por persona ---------- */
  dash.draw('eqResumen', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const P = st.resumen.personas || [];
    const tb = el('table', 'cpn-t'); const hr = el('tr');
    [['Persona', ''], ['Pendientes', 'num'], ['Vencidas', 'num'], ['Por revisar', 'num'], ['Cerradas', 'num'], ['A tiempo', 'num'], ['Horas para responder', 'num']].forEach(([h, c]) => hr.append(el('th', c, h)));
    tb.append(el('thead')); tb.tHead.append(hr); const body = el('tbody');
    P.forEach((p) => { const tr = el('tr'); tr.style.cursor = 'pointer';
      const n = el('td'); n.append(el('b', null, p.nombre), el('br'), el('small', 'note', AREA[p.rol] || p.rol));
      tr.append(n, el('td', 'num', String(p.abiertas)), el('td', 'num' + (p.vencidas ? ' bad' : ''), String(p.vencidas)), el('td', 'num' + (p.por_revisar ? ' warn' : ''), String(p.por_revisar)), el('td', 'num', String(p.cerradas)),
        el('td', 'num', p.cerradas ? Math.round(100 * p.a_tiempo / p.cerradas) + '%' : '—'), el('td', 'num', p.horas != null ? String(p.horas) : '—'));
      tr.addEventListener('click', () => { st.persona = String(p.id); dash.draw('eqLista'); const x = document.querySelector('[data-draw="eqLista"]'); if (x) x.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      body.append(tr); });
    tb.append(body); const w = el('div', 'tblwrap'); w.append(tb); e.append(w);
    const b = el('button', 'hal-mas', 'Actualizar'); b.type = 'button'; b.addEventListener('click', cargar); e.append(b);
  });

  /* ---------- Nueva tarea ---------- */
  dash.draw('eqNueva', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const f = el('form', 'eq-form');
    const campo = (t, n) => { const l = el('label', null, t); l.append(n); return l; };
    const sp = el('select'); (st.resumen.personas || []).forEach((p) => { const o = el('option', null, p.nombre + ' · ' + (AREA[p.rol] || p.rol)); o.value = p.id; o.dataset.rol = p.rol; sp.append(o); });
    const it = el('input'); it.required = true; it.placeholder = 'Ej. Contar el camión de la Ruta 2 antes de que salga';
    const id = el('textarea'); id.rows = 3; id.placeholder = 'Qué pasó y qué esperas que haga';
    const ifl = el('input'); ifl.type = 'date'; const d2 = new Date(Date.now() - 6 * 3600e3 + 86400e3 * 2); ifl.value = d2.toISOString().slice(0, 10);
    const ipr = el('select'); [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (v === 'media') o.selected = true; ipr.append(o); });
    const fila = el('div', 'eq-fila'); fila.append(campo('Fecha límite', ifl), campo('Prioridad', ipr));
    const btn = el('button', 'pp-btn', 'Asignar tarea'); btn.type = 'submit'; const msg = el('p', 'note');
    f.append(campo('Para', sp), campo('Tarea', it), campo('Detalle', id), fila, btn, msg);
    f.addEventListener('submit', async (ev) => { ev.preventDefault(); btn.disabled = true; msg.textContent = '';
      const o = sp.selectedOptions[0];
      try { await rpc('admin_guardar_tareas', { p_tareas: { titulo: it.value.trim(), detalle: id.value.trim(), rol_destino: o.dataset.rol, asignada_a: o.value, fecha_limite: ifl.value, prioridad: ipr.value, origen: 'admin' } });
        it.value = ''; id.value = ''; await cargar(); }
      catch (err) { msg.textContent = err.message; btn.disabled = false; } });
    e.append(f);
  });

  /* ---------- Lista de tareas ---------- */
  dash.draw('eqLista', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const seg = el('div', 'seg seg-sm');
    [['pendientes', 'Por revisar y pendientes'], ['cerradas', 'Cerradas']].forEach(([k, t]) => { const b = el('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(st.filtro === k)); b.addEventListener('click', () => { st.filtro = k; dash.draw('eqLista'); }); seg.append(b); });
    e.append(seg);
    const P = st.resumen.personas || []; const sp = el('select', 'eq-sel'); const o0 = el('option', null, 'Todas las personas'); o0.value = 'todas'; sp.append(o0);
    P.forEach((p) => { const o = el('option', null, p.nombre); o.value = String(p.id); if (st.persona === String(p.id)) o.selected = true; sp.append(o); });
    sp.addEventListener('change', () => { st.persona = sp.value; dash.draw('eqLista'); }); e.append(sp);
    const persona = P.find((p) => String(p.id) === st.persona);
    let T = (st.tareas || []).filter((t) => t.tipo !== 'fija').filter((t) => (st.filtro === 'pendientes' ? ['abierta', 'devuelta', 'respondida'].includes(t.estado) : ['aprobada', 'cancelada'].includes(t.estado)));
    if (persona) T = T.filter((t) => String(t.asignada_a) === st.persona || (!t.asignada_a && t.rol_destino === persona.rol));
    if (!T.length) { e.append(el('p', 'note', st.filtro === 'pendientes' ? 'No hay tareas pendientes.' : 'Todavía no hay tareas cerradas.')); return; }
    const ul = el('ol', 'acciones hal-lista');
    T.forEach((t) => {
      const li = el('li'); const izq = el('div', 'hal-izq'); const [et, cls] = EST[t.estado] || [t.estado, '']; izq.append(el('span', 'pill ' + cls, et));
      izq.append(el('span', 'hal-r', t.asignada_nombre || AREA[t.rol_destino] || t.rol_destino));
      const c = el('div', 'hal-cuerpo'); c.append(el('b', null, t.titulo));
      if (t.detalle) c.append(el('span', null, t.detalle));
      const meta = [t.origen === 'admin' ? 'La pusiste tú' : t.origen === 'ia' ? 'Análisis de la noche' : 'Automática', 'creada ' + hora(t.creada_en)];
      if (t.fecha_limite) meta.push((t.fecha_limite < hoy() && ['abierta', 'devuelta'].includes(t.estado) ? 'VENCIÓ ' : 'para el ') + dia(t.fecha_limite));
      c.append(el('small', null, meta.join(' · ')));
      if (t.respuesta) c.append(el('p', 'pp-mia', (t.respondida_nombre || 'Respuesta') + ' (' + hora(t.respondida_en) + '): ' + t.respuesta));
      if (t.comentario_admin) c.append(el('p', 'pp-coment', 'Tu comentario: ' + t.comentario_admin));
      const acc = el('div', 'eq-acc'); const com = el('input'); com.placeholder = 'Comentario (obligatorio para devolver)';
      const boton = (txt, accion, cl) => { const b = el('button', 'hal-mas' + (cl ? ' ' + cl : ''), txt); b.type = 'button';
        b.addEventListener('click', async () => { b.disabled = true; try { await rpc('admin_revisar_tarea', { p_id: t.id, p_accion: accion, p_comentario: com.value }); await cargar(); } catch (err) { alertaEn(acc, err.message); b.disabled = false; } }); return b; };
      if (t.estado === 'respondida') acc.append(com, boton('Aprobar', 'aprobar', 'eq-ok'), boton('Devolver', 'devolver'));
      else if (['abierta', 'devuelta'].includes(t.estado)) acc.append(com, boton('Cancelar tarea', 'cancelar'));
      else acc.append(boton('Reabrir', 'reabrir'));
      c.append(acc); li.append(izq, c); ul.append(li);
    });
    e.append(ul);
  });
  const alertaEn = (cont, m) => { let p = cont.querySelector('.pp-err'); if (!p) { p = el('p', 'pp-err'); cont.append(p); } p.textContent = m; };

  /* ---------- Código de acceso ---------- */
  dash.draw('eqCodigo', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const f = el('form', 'eq-form'); const i = el('input'); i.type = 'password'; i.autocomplete = 'new-password'; i.minLength = 4; i.required = true; i.placeholder = 'Mínimo 4 caracteres';
    const l = el('label', null, 'Nuevo código'); l.append(i);
    const btn = el('button', 'pp-btn', 'Guardar código'); btn.type = 'submit'; const msg = el('p', 'note');
    f.append(l, btn, msg);
    f.addEventListener('submit', async (ev) => { ev.preventDefault(); btn.disabled = true; msg.textContent = '';
      try { await rpc('admin_cambiar_codigo', { p_codigo: i.value }); i.value = ''; msg.textContent = 'Listo. Desde ahora las páginas piden este código; los teléfonos que tenían el anterior lo vuelven a pedir.'; }
      catch (err) { msg.textContent = err.message; }
      btn.disabled = false; });
    e.append(f);
  });

  /* ---------- Verificación con llamadas ---------- */
  dash.draw('verResumen', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const L = st.llamadas || []; const hechas = L.filter((l) => l.resultado);
    const conf = hechas.filter((l) => l.resultado === 'recibio' && !(l.cajas_dichas != null && l.venta_cajas != null && l.cajas_dichas < l.venta_cajas * 0.8));
    const noconf = hechas.filter((l) => l.resultado === 'no_recibio' || (l.resultado === 'recibio' && l.cajas_dichas != null && l.venta_cajas != null && l.cajas_dichas < l.venta_cajas * 0.8));
    const tiles = el('div', 'hal-tiles');
    const t = (k, v, s, cls) => { const d = el('div', 'hal-tile' + (cls ? ' ' + cls : '')); d.append(el('span', null, k), el('b', null, v)); if (s) d.append(el('small', null, s)); tiles.append(d); };
    t('Pendientes de llamar', String(st.resumen.llamadas.pendientes), 'últimos 7 días'); t('Hechas hoy', String(st.resumen.llamadas.hoy));
    t('Confirmadas (30 días)', String(conf.length), hechas.length ? Math.round(100 * conf.length / hechas.length) + '% de las hechas' : null, 'ok');
    t('No confirmadas', String(noconf.length), noconf.length ? money(noconf.reduce((a, l) => a + (l.venta_monto || 0), 0)) + ' en duda' : null, noconf.length ? 'bad' : '');
    e.append(tiles);
    const rutas = [...new Set(hechas.map((l) => l.ruta || '—'))].sort((a, b) => (parseInt(a.slice(5)) || 99) - (parseInt(b.slice(5)) || 99));
    if (!rutas.length) { e.append(el('p', 'note', 'Todavía no hay llamadas hechas. En cuanto Dalia empiece, aquí sale por ruta.')); return; }
    const tb = el('table', 'cpn-t'); const hr = el('tr'); [['Ruta', ''], ['Llamadas', 'num'], ['Confirmadas', 'num'], ['No confirmadas', 'num'], ['No contestó', 'num'], ['Dinero en duda', 'num']].forEach(([h, c]) => hr.append(el('th', c, h)));
    tb.append(el('thead')); tb.tHead.append(hr); const body = el('tbody');
    rutas.forEach((r) => { const X = hechas.filter((l) => (l.ruta || '—') === r); const nc = X.filter((l) => noconf.includes(l));
      const tr = el('tr'); tr.append(el('td', null, r), el('td', 'num', String(X.length)), el('td', 'num', String(X.filter((l) => conf.includes(l)).length)), el('td', 'num' + (nc.length ? ' bad' : ''), String(nc.length)), el('td', 'num', String(X.filter((l) => l.resultado === 'no_contesto' || l.resultado === 'numero_equivocado').length)), el('td', 'num', nc.length ? money(nc.reduce((a, l) => a + (l.venta_monto || 0), 0)) : '—')); body.append(tr); });
    tb.append(body); const w = el('div', 'tblwrap'); w.append(tb); e.append(w);
  });

  dash.draw('verLista', (e) => {
    e.replaceChildren(); if (aviso(e)) return;
    const L = st.llamadas || []; if (!L.length) { e.append(el('p', 'note', 'Todavía no hay llamadas en la lista.')); return; }
    const tb = el('table', 'cpn-t'); const hr = el('tr'); [['Día', ''], ['Ruta', ''], ['Cliente', ''], ['Venta', 'num'], ['Por qué', ''], ['Resultado', ''], ['Lo que dijo', '']].forEach(([h, c]) => hr.append(el('th', c, h)));
    tb.append(el('thead')); tb.tHead.append(hr); const body = el('tbody');
    L.forEach((l) => { const tr = el('tr'); const res = el('td'); res.append(el('span', 'pill ' + (l.resultado === 'recibio' ? 'ok' : l.resultado === 'no_recibio' ? 'bad' : l.resultado ? 'warn' : ''), l.resultado ? RES[l.resultado] : 'Pendiente'));
      const dijo = [l.cajas_dichas != null ? l.cajas_dichas + ' cajas' : '', l.precio_dicho != null ? '$' + l.precio_dicho + '/caja' : '', l.contesto ? 'contestó ' + l.contesto : '', l.nota || ''].filter(Boolean).join(' · ');
      tr.append(el('td', null, dia(l.fecha)), el('td', null, l.ruta || ''), el('td', 'wrap', l.cliente + (l.venta_fecha ? ' · venta del ' + dia(l.venta_fecha) : '')),
        el('td', 'num', (l.venta_cajas != null ? l.venta_cajas + ' cj' : '') + (l.venta_monto ? ' · ' + money(l.venta_monto) : '')), el('td', 'wrap', l.motivo || ''), res, el('td', 'wrap', dijo + (l.hecha_nombre ? ' (' + l.hecha_nombre + ')' : '')));
      body.append(tr); });
    tb.append(body); const w = el('div', 'tblwrap'); w.append(tb); e.append(w);
  });

  const TIT = { tareas: ['Tareas del equipo', 'Asigna, revisa y da seguimiento'], verificacion: ['Verificación', 'Llamadas a clientes para confirmar ventas'] };
  document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => {
    const v = b.getAttribute('data-vista'); const t = TIT[v]; if (!t) return;
    const a = document.getElementById('top-tit'), s = document.getElementById('top-sub'); if (a) a.textContent = t[0]; if (s) s.textContent = t[1];
    cargar();
  }));

  // ---- Datos espejo para las páginas de cada puesto ----
  const PUESTOS_ESPEJO = ['almacen_pn', 'almacen_mix', 'recepcion', 'sistemas', 'encargada_mix'];
  const DS_ESPEJO = ['diario', 'marcas', 'metas', 'motivos', 'historia', 'clientes', 'productos', 'canales', 'giros', 'temporada', 'utilruta', 'megameta', 'bono',
    'empresa', 'empresa_ruta', 'gastovar', 'gastovar_mes', 'pronostico', 'vendedores', 'atencion', 'sinvisita', 'alejandose', 'bonifcli', 'crecerpob', 'crecercli',
    'inventario', 'inventario_ruta', 'carga', 'carga_ruta', 'abasto_res', 'abasto_sku', 'pron_rubi', 'programa', 'clientes_mes', 'clientes_mes_det',
    'calidad_clientes', 'saturacion_semanal', 'crecimiento', 'liquidacion_cruce', 'ventas_cedis'];
  const SIN_DINERO_DS = ['gastovar', 'gastovar_mes', 'utilruta', 'bonifcli', 'bono'];
  const DINERO_K = /^(margen|util|gv|neto$|ganamos$|perdida|ventaPerdida|bonif|promo|gasto|costoVisitas)/i;
  function espejoDS(rutas, sinMargen) {
    const R = new Set(rutas.map((r) => Number(String(r).replace(/\D/g, ''))));
    const rn = (x) => { if (x == null || typeof x !== 'object' || Array.isArray(x)) return null; const v = x.rutaNum != null ? x.rutaNum : x.ruta; if (v == null) return null; const n = Number(String(v).replace(/\D/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
    const limpia = (x) => { if (!sinMargen || !x || typeof x !== 'object' || Array.isArray(x)) return x; const o = {}; Object.keys(x).forEach((k) => { if (!DINERO_K.test(k)) o[k] = x[k]; }); return o; };
    const out = {}; let ids = null;
    DS_ESPEJO.forEach((k) => {
      if (sinMargen && SIN_DINERO_DS.includes(k)) return;
      const d = dash.data(k); if (!d || d.status !== 'ok') return; let v = d.data;
      if (k === 'crecimiento' && Array.isArray(v) && v[0]) {
        const C = v[0]; const keep = []; C.clientes.forEach((c, i) => { if (R.has(c[1])) keep.push(i); }); const nu = new Map(keep.map((o, i) => [o, i]));
        const info = {}; keep.forEach((i) => { const id = String(C.clientes[i][0]); if (C.info && C.info[id]) info[id] = C.info[id]; });
        const conc = C.concil ? Object.assign({}, C.concil, { porRuta: (C.concil.porRuta || []).filter((r) => R.has(r[0])), porCliente: (C.concil.porCliente || []).filter((r) => R.has(r[1])) }) : null;
        if (conc) { const pr = conc.porRuta.filter((r) => r[0] !== 5); conc.mbComun = Math.round(pr.reduce((a, r) => a + r[1], 0) * 10) / 10; conc.psComun = Math.round(pr.reduce((a, r) => a + r[2], 0) * 10) / 10; conc.mbTotal = Math.round(conc.porRuta.reduce((a, r) => a + r[1], 0) * 10) / 10; }
        out[k] = [Object.assign({}, C, { clientes: keep.map((i) => C.clientes[i]), filas: C.filas.filter((f) => nu.has(f[0])).map((f) => [nu.get(f[0])].concat(f.slice(1))), info, concil: conc })]; return;
      }
      if (Array.isArray(v)) {
        if (k === 'clientes_mes_det') { if (!ids) ids = new Set((dash.data('clientes_mes').data || []).filter((c) => R.has(Number(c.rutaNum))).map((c) => String(c.id))); v = v.filter((r) => ids.has(String(r[0]))); }
        else v = v.filter((x) => { const n = rn(x); return n == null || R.has(n); }).map(limpia);
      }
      out[k] = v;
    });
    return out;
  }
  // Lo que generó la noche (generar_equipo.py) viaja cifrado en datos.enc.json; el panel lo sube a la base sin duplicar.
  // (25-nov-2026) Un panel por llamada (antes 7 MB en una sola, que a veces no subía nada) y cada puesto con su espejo en la
  // misma llamada. Al terminar marca <html data-sync="listo"> (la tarea de la noche espera esa marca) y lo dice junto a "Actualizado".
  async function sincronizar() {
    const marca = (txt, fin) => { const a = document.getElementById('actualizado'); if (a) { let s = a.querySelector('.sync-est'); if (!s) { s = document.createElement('span'); s.className = 'sync-est'; a.append(s); } s.textContent = ' · ' + txt; }
      if (fin) document.documentElement.dataset.sync = 'listo'; };
    const d = dash.data('equipo_sync'); const R = d && d.status === 'ok' ? d.data : [];
    if (!clave()) { marca('sin conexión al equipo', true); return; }
    document.documentElement.dataset.sync = 'subiendo';
    const quita = (x) => { const o = Object.assign({}, x); delete o.tipo; return o; };
    const llam = R.filter((x) => x.tipo === 'llamada').map(quita), hal = R.filter((x) => x.tipo === 'hallazgo').map(quita);
    try { if (llam.length) await rpc('admin_cargar_llamadas', { p_llamadas: llam }); if (hal.length) await rpc('admin_cargar_hallazgos', { p_hallazgos: hal }); }
    catch (e) { console.warn('[equipo] llamadas/hallazgos', e.message); }
    // (Willy, 25-nov-2026) supervisión: hallazgos de todas las rutas como TAREA para Monse y Bere (resuelven y escriben en qué quedó)
    const tar = R.filter((x) => x.tipo === 'tarea').map((x) => ({ titulo: x.titulo, detalle: x.detalle, rol_destino: x.rol_destino, origen: x.origen || 'sistema', tipo: x.tipo_tarea || 'hallazgo',
      datos: x.datos || {}, prioridad: x.prioridad || 'media', fecha_limite: x.fecha_limite || '', clave_unica: x.clave_unica }));
    try { if (tar.length) await rpc('admin_guardar_tareas', { p_tareas: tar }); } catch (e) { console.warn('[equipo] tareas', e.message); }
    await crearFijas();   // (Willy, 29-nov-2026) tareas fijas de Rubí y Joselin para hoy y mañana
    const pn = dash.data('paneles'); const PN = pn && pn.status === 'ok' ? pn.data : [];
    let ok = 0; const mal = [];
    for (const x of PN) {
      marca('subiendo páginas del equipo ' + (ok + mal.length + 1) + ' de ' + PN.length + '…');
      // (Willy, 24-nov-2026) "si la interfaz se cambia en admin, también en Rubí, Monse, Bere…": cada puesto lleva los datos del admin filtrados.
      const datos = PUESTOS_ESPEJO.includes(x.clave) ? Object.assign({}, x.datos, { ds: espejoDS(x.datos.rutas || [], x.clave === 'encargada_mix') }) : x.datos;
      const comp = async (obj) => { const st2 = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip')); const b = new Uint8Array(await new Response(st2).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return { gz: btoa(t), fecha: obj.fecha || null }; };
      let envio = datos; try { envio = await comp(datos); } catch (e) { console.warn('[equipo] gzip', e.message); }
      let hecho = false;
      for (let i = 0; i < 3 && !hecho; i++) { try { await rpc('admin_cargar_paneles', { p_paneles: [{ clave: x.clave, datos: envio }] }); hecho = true; } catch (e) { console.warn('[equipo] panel', x.clave, e.message); await new Promise((r) => setTimeout(r, 2000 * (i + 1))); } }
      if (hecho) ok++; else mal.push(x.clave);
    }
    marca(mal.length ? 'páginas del equipo: ' + ok + ' de ' + PN.length + ' (faltó ' + mal.join(', ') + ')' : 'páginas del equipo actualizadas (' + ok + ')', true);
  }
  window.addEventListener('cpn-admin-listo', async () => {
    const v = (location.hash.match(/^#v-(tareas|verificacion)$/) || [])[1]; const t = v && TIT[v];
    if (t) { const a = document.getElementById('top-tit'), s = document.getElementById('top-sub'); if (a) a.textContent = t[0]; if (s) s.textContent = t[1]; }
    await sincronizar(); cargar();
  });
})();
