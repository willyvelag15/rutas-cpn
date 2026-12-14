/* Censo CPN · página del Supervisor (12-dic-2026)
   - Competencia: alta de puntos Corona / Grupo Modelo con GPS, dirección automática y foto.
   - Nuestros clientes: mapa precargado, ficha con datos de la base, nuestro/mixto, equipo, hielo, depuración y GPS.
   - Avance: participación por número de negocios.
   Todo se guarda primero en el teléfono (cola) y se sube a Supabase cuando hay señal. */
(function () {
  'use strict';
  const SB = { u: 'https://musaubwzbtilbtqymixq.supabase.co', k: 'sb_publishable_v4noGaAwCkdTdkwxODyfMA_Wh_jwM28' };
  const K = { clave: 'cpn-censo-clave', cod: 'cpn-censo-cod', cola: 'cpn-censo-cola', cache: 'cpn-censo-cache' };
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* */ } }
  };
  const ss = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* */ } },
    del: (k) => { try { sessionStorage.removeItem(k); } catch (e) { /* */ } }
  };

  const TIPOS = {
    punto_venta: { t: 'Punto de venta', c: '#1F6FB2' },
    centro_consumo: { t: 'Centro de consumo', c: '#7B3FA0' },
    modelorama: { t: 'Modelorama', c: '#E0A100' },
    cerve_espacio: { t: 'Cerve Espacio', c: '#D35400' }
  };
  const ESTADOS = {
    nuestro: { t: 'Nuestro', d: 'Solo vende Heineken', c: '#1f8a4c' },
    mixto: { t: 'Mixto', d: 'Heineken y Corona', c: '#E08A1E' },
    corona: { t: 'Ya no nos compra', d: 'Solo vende Corona', c: '#c0392b' },
    cerrado: { t: 'Cerrado', d: 'El negocio ya no existe', c: '#4b4b4b' },
    no_encontrado: { t: 'No lo encontré', d: 'No está donde dice', c: '#9a9a9a' }
  };
  const PEND_COLOR = '#ffffff';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n == null || isNaN(n) ? '—' : Number(n).toLocaleString('es-MX'));
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—');
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fecha = (s) => { if (!s) return '—'; const d = new Date(String(s).length === 10 ? s + 'T12:00' : s); if (isNaN(d)) return s; return d.getDate() + '-' + MESES[d.getMonth()] + '-' + d.getFullYear(); };
  const fechaHora = (s) => { const d = new Date(s); if (isNaN(d)) return ''; return fecha(s) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  function dist(a, b, c, d) {
    const R = 6371000, r = Math.PI / 180;
    const x = (c - a) * r, y = (d - b) * r;
    const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const metros = (m) => (m == null ? '—' : m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m');
  const nombreCli = (c) => '#' + c.cliente_id + ' · ' + (c.negocio || 'Sin nombre') + (c.propietario ? ' · ' + c.propietario : '');

  // ---------- Estado ----------
  const S = { cola: [], clave: null, codigo: '', persona: null, clientes: [], puntos: [], yo: null, vista: 'mapa', mapas: {}, capas: {}, filtroEst: 'todos', porCerca: false, limite: 60 };

  // ---------- RPC ----------
  async function rpc(fn, body) {
    let r;
    try {
      r = await fetch(SB.u + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB.k, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    } catch (e) { const er = new Error('Sin señal'); er.red = true; throw er; }
    const t = await r.text();
    let j; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) { const er = new Error((j && j.message) || ('Error ' + r.status)); er.http = r.status; throw er; }
    return j;
  }
  const pclave = () => S.clave + ':' + S.codigo;

  // ---------- Avisos ----------
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
  function preguntar(titulo, texto, botones) {
    return new Promise((res) => {
      const m = document.createElement('div'); m.className = 'modal';
      m.innerHTML = '<div class="card"><h2>' + esc(titulo) + '</h2><p>' + texto + '</p><div class="bts">' +
        botones.map((b, i) => '<button type="button" class="btn ' + (b.cls || '') + '" data-i="' + i + '">' + esc(b.t) + '</button>').join('') + '</div></div>';
      m.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; m.remove(); res(botones[+b.dataset.i].v); });
      document.body.appendChild(m);
    });
  }

  // ---------- Cola (lo que falta subir) ----------
  const CC = window.CensoCola;
  const cola = {
    leer: () => S.cola.slice(),
    async cargar() { try { S.cola = await CC.leer(); } catch (e) { S.cola = S.cola || []; } return S.cola; },
    async poner(it) { await CC.poner(it); S.cola = S.cola.filter((x) => x.uid !== it.uid).concat([it]); },
    async quitar(uid) { await CC.quitar(uid); S.cola = S.cola.filter((x) => x.uid !== uid); }
  };
  // Se pasan a IndexedDB las capturas que hayan quedado en la versión anterior (localStorage)
  async function migrarViejo() {
    try { const v = JSON.parse(ls.get(K.cola) || '[]'); for (const it of v) await CC.poner(it); ls.del(K.cola); } catch (e) { /* */ }
  }
  async function encolar(item) {
    if (item.kind !== 'borrar') item.dirPend = item.dirPend || faltaDireccion(item);
    try { await cola.poner(item); }
    catch (e) {
      if (item.foto) {
        item.foto = null; item.fotoPerdida = true;
        try { await cola.poner(item); toast('Sin espacio para la foto: se guardaron los datos. Libera espacio y tómala de nuevo.'); }
        catch (e2) { toast('El teléfono no tiene espacio. Libera espacio y vuelve a guardar.'); return false; }
      } else { toast('El teléfono no tiene espacio. Libera espacio y vuelve a guardar.'); return false; }
    }
    aplicarLocal(item); pintarSync(); pedirSubida(); return true;
  }
  function faltaDireccion(it) {
    const o = it.kind === 'punto' ? it.punto : it.datos; const lat = it.kind === 'punto' ? o.lat : it.lat;
    return lat != null && !(o.calle || '').trim();
  }
  // En Android el navegador sube aunque la página esté cerrada; en iPhone se sube al abrirla
  function pedirSubida() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => { if (reg.sync) return reg.sync.register('censo-subir'); }).catch(() => null);
  }
  let subiendo = false;
  async function subir(recargar) {
    if (subiendo || !S.clave) return; subiendo = true;
    let r = null;
    try {
      r = await CC.subirTodo(pclave(), (it, resp) => {
        if (it.kind === 'punto') { const p = S.puntos.find((x) => x._uid === it.uid || (it.punto.id && x.id === it.punto.id)); if (p) { if (resp && resp.id) p.id = resp.id; p._pend = false; Object.assign(p, it.punto); } }
        if (it.kind === 'cliente') { const c = S.clientes.find((x) => x.cliente_id === it.cliente_id); if (c) { c._pend = false; if (it.foto) c.foto = true; if (c.censo) c.censo.datos = it.datos; } }
      });
    } catch (e) { /* */ } finally { subiendo = false; }
    await cola.cargar(); pintarSync(); repintar();
    if (r && r.subidos) toast(r.subidos === 1 ? 'Se subió 1 captura' : 'Se subieron ' + r.subidos + ' capturas');
    if ((recargar || (r && r.subidos)) && !(r && r.sinSenal)) refrescar();
  }
  // Baja lo más nuevo (lo que capturaron otros, clientes nuevos) sin perder lo pendiente
  let refrescando = false;
  async function refrescar() {
    if (refrescando || !S.persona) return; refrescando = true;
    try { const d = await rpc('censo_inicio', { p_clave: pclave() }); ls.set(K.cache, JSON.stringify(d)); usarDatos(d, false); repintar(); }
    catch (e) { /* sin señal: se queda lo que hay */ } finally { refrescando = false; }
  }
  function pintarSync() {
    const a = cola.leer(), b = $('#b-sync'); if (!b) return;
    const err = a.filter((x) => x.err).length;
    const off = navigator.onLine === false;
    b.className = 'sync' + (err ? ' err' : a.length ? ' pend' : '');
    b.textContent = err ? err + ' con error · revisar' : a.length ? (off ? 'Sin señal · ' : '') + a.length + ' por subir' : (off ? 'Sin señal · todo guardado' : 'Todo subido');
    const av = $('#aviso-off'); if (av) av.hidden = !off;
  }
  async function verCola() {
    const a = cola.leer();
    if (!a.length) { subir(true); toast(navigator.onLine === false ? 'Sin señal: no hay nada pendiente' : 'Todo subido. Bajando lo más nuevo…'); return; }
    const err = a.filter((x) => x.err);
    let txt = a.length + ' captura(s) guardadas en este teléfono. Se suben solas cuando hay señal.';
    if (err.length) txt += '<br><br><b>Con error:</b><br>' + err.map((x) => esc((x.kind === 'cliente' ? 'Cliente #' + x.cliente_id : (x.punto && x.punto.nombre) || 'Punto') + ': ' + x.err)).join('<br>');
    const v = await preguntar('Pendientes de subir', txt, [{ t: 'Intentar subir ahora', v: 'subir', cls: 'p' }].concat(err.length ? [{ t: 'Descartar las que tienen error', v: 'desc', cls: 'b' }] : []).concat([{ t: 'Cerrar', v: '' }]));
    if (v === 'subir') { for (const x of err) { delete x.err; await cola.poner(x); } await subir(true); toast(cola.leer().length ? 'Quedan pendientes: falta señal' : 'Todo subido'); }
    if (v === 'desc') { for (const x of err) await cola.quitar(x.uid); pintarSync(); }
  }

  // Lo capturado se ve al instante aunque no haya subido
  function aplicarLocal(it) {
    if (it.kind === 'cliente') {
      const c = S.clientes.find((x) => x.cliente_id === it.cliente_id); if (!c) return;
      c.censo = { datos: it.datos, lat: it.lat, lng: it.lng, precision: it.precision, en: it.en, por: S.persona ? S.persona.nombre : '' };
      if (it.foto) { c.foto = true; c._fotoLocal = it.foto; }
      c._pend = true;
    } else if (it.kind === 'punto') {
      let p = S.puntos.find((x) => x._uid === it.uid || (it.punto.id && x.id === it.punto.id));
      if (!p) { p = { _uid: it.uid, creado_en: it.en, por: S.persona ? S.persona.nombre : '' }; S.puntos.push(p); }
      Object.assign(p, it.punto, { _pend: true }); if (it.foto) { p.foto = true; p._fotoLocal = it.foto; }
    } else if (it.kind === 'borrar') {
      S.puntos = S.puntos.filter((x) => x.id !== it.id);
    }
  }

  // ---------- GPS y dirección ----------
  function tomarGPS(alAvanzar) {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) { rej(new Error('Este teléfono no da la ubicación')); return; }
      let mejor = null, listo = false; const t0 = Date.now();
      const fin = (ok, e) => { if (listo) return; listo = true; S._gpsHook = null; navigator.geolocation.clearWatch(id); clearTimeout(tm); ok ? res(mejor) : rej(e); };
      const nueva = (p) => {
        if (listo) return;
        const c = { lat: +p.coords.latitude.toFixed(7), lng: +p.coords.longitude.toFixed(7), precision: Math.round(p.coords.accuracy) };
        if (!mejor || c.precision <= mejor.precision) mejor = c;
        if (alAvanzar) alAvanzar(mejor);
        if (mejor.precision <= 12 || Date.now() - t0 > 12000) fin(true);
      };
      S._gpsHook = nueva; // también sirve la lectura del GPS que ya está siguiendo al supervisor
      if (S.yo && S.yo.raw && Date.now() - S.yo.ts < 8000) setTimeout(() => nueva(S.yo.raw), 0);
      const id = navigator.geolocation.watchPosition(nueva, (e) => { if (mejor) fin(true); else fin(false, new Error(e.code === 1 ? 'Dale permiso de ubicación al navegador (Ajustes › Privacidad › Ubicación)' : 'No se pudo obtener la ubicación. Sal a cielo abierto e intenta otra vez.')); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 });
      const tm = setTimeout(() => { if (mejor) fin(true); else fin(false, new Error('El GPS no respondió. Intenta otra vez.')); }, 25000);
    });
  }
  const direccionDe = (lat, lng) => window.CensoCola.direccionDe(lat, lng, 7000);
  function seguirYo() {
    if (!navigator.geolocation) return;
    navigator.geolocation.watchPosition((p) => {
      S.yo = { lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy), ts: Date.now(), raw: p };
      if (S._gpsHook) S._gpsHook(p);
      Object.values(S.mapas).forEach((m) => {
        if (!m._yo) m._yo = L.marker([S.yo.lat, S.yo.lng], { icon: L.divIcon({ className: '', html: '<div class="yo"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, zIndexOffset: 1000 }).addTo(m);
        else m._yo.setLatLng([S.yo.lat, S.yo.lng]);
      });
      if (S.porCerca && S.vista === 'clientes') pintarListaClientes();
    }, () => { /* sin permiso: no pasa nada */ }, { enableHighAccuracy: true, maximumAge: 15000 });
  }

  // ---------- Foto ----------
  function comprimir(file) {
    return new Promise((res, rej) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const M = 1280; let w = img.naturalWidth, h = img.naturalHeight; const s = Math.min(1, M / Math.max(w, h));
        w = Math.round(w * s); h = Math.round(h * s);
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let q = 0.72, d = c.toDataURL('image/jpeg', q);
        while (d.length > 320000 && q > 0.35) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
        res(d);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo leer la foto')); };
      img.src = url;
    });
  }
  async function cargarFoto(tipo, ref, cont, local) {
    if (local) { cont.innerHTML = '<img alt="Foto del negocio" src="' + local + '">'; return; }
    cont.innerHTML = '<div class="vacia">Cargando foto…</div>';
    try { const r = await rpc('censo_foto', { p_clave: pclave(), p_tipo: tipo, p_ref: String(ref) }); cont.innerHTML = r && r.foto ? '<img alt="Foto del negocio" src="' + r.foto + '"><span class="mut">Tomada el ' + fechaHora(r.en) + '</span>' : '<div class="vacia">Sin foto</div>'; }
    catch (e) { cont.innerHTML = '<div class="vacia">' + (e.red ? 'Sin señal para ver la foto' : esc(e.message)) + '</div>'; }
  }

  // ---------- Colores ----------
  const estadoCli = (c) => (c.censo && c.censo.datos && c.censo.datos.estado) || null;
  const colorCli = (c) => { const e = estadoCli(c); return e ? ESTADOS[e].c : PEND_COLOR; };
  const colorPunto = (p) => (TIPOS[p.tipo] || TIPOS.punto_venta).c;
  const posCli = (c) => (c.censo && c.censo.lat ? [c.censo.lat, c.censo.lng] : c.lat ? [c.lat, c.lng] : null);

  // ---------- Mapas ----------
  function crearMapa(idDiv) {
    const m = L.map(idDiv, { zoomControl: true, preferCanvas: true }).setView([18.72, -96.1], 11);
    const calles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap', crossOrigin: true });
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri', crossOrigin: true });
    calles.addTo(m);
    const Capa = L.Control.extend({ options: { position: 'topright' }, onAdd: () => {
      const b = L.DomUtil.create('button', 'ctrl-yo'); b.type = 'button'; b.style.width = 'auto'; b.style.padding = '0 12px'; b.style.fontWeight = '600'; b.style.color = '#0B3F25';
      b.textContent = 'Satélite';
      L.DomEvent.on(b, 'click', (e) => { L.DomEvent.stop(e); if (m.hasLayer(calles)) { m.removeLayer(calles); sat.addTo(m); b.textContent = 'Calles'; } else { m.removeLayer(sat); calles.addTo(m); b.textContent = 'Satélite'; } });
      return b;
    } });
    m.addControl(new Capa());
    const Yo = L.Control.extend({ options: { position: 'bottomright' }, onAdd: () => {
      const b = L.DomUtil.create('button', 'ctrl-yo'); b.type = 'button'; b.title = 'Centrar en mí';
      b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
      L.DomEvent.on(b, 'click', (e) => { L.DomEvent.stop(e); if (S.yo) m.setView([S.yo.lat, S.yo.lng], 17); else toast('Buscando tu ubicación…'); });
      return b;
    } });
    m.addControl(new Yo());
    m._capaN = L.layerGroup().addTo(m); m._capaC = L.layerGroup().addTo(m);
    // Los globos de Leaflet no dejan pasar el clic al documento: se engancha aquí
    m.on('popupopen', (e) => {
      const el = e.popup.getElement(); if (!el) return;
      const b = el.querySelector('[data-abrir-cli],[data-abrir-punto]'); if (!b) return;
      b.addEventListener('click', () => { m.closePopup(); if (b.dataset.abrirCli) abrirCliente(b.dataset.abrirCli); else abrirPunto(b.dataset.abrirPunto); });
    });
    S.mapas[idDiv] = m;
    if (S.yo) m._yo = L.marker([S.yo.lat, S.yo.lng], { icon: L.divIcon({ className: '', html: '<div class="yo"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }).addTo(m);
    return m;
  }
  function popCli(c) {
    const e = estadoCli(c);
    return '<div class="pop"><b>' + esc(nombreCli(c)) + '</b><span class="mut">' + esc(c.ruta) + ' · ' + (e ? ESTADOS[e].t + ' · censado ' + fecha(c.censo.en) : 'Sin censar') + '</span><button type="button" data-abrir-cli="' + esc(c.cliente_id) + '">Abrir ficha</button></div>';
  }
  function popPunto(p) {
    return '<div class="pop"><b>' + esc(p.nombre) + '</b><span class="mut">' + esc((TIPOS[p.tipo] || {}).t || '') + (p.calle ? ' · ' + esc(p.calle) + ' ' + esc(p.numero || '') : '') + '</span><button type="button" data-abrir-punto="' + esc(p.id || p._uid) + '">Ver / editar</button></div>';
  }
  function pintarCapas(m, cfg) {
    m._capaN.clearLayers(); m._capaC.clearLayers();
    const pts = [];
    if (cfg.nuestros) cfg.clientes.forEach((c) => {
      const pos = posCli(c); if (!pos) return;
      const hecho = !!estadoCli(c);
      L.circleMarker(pos, { radius: cfg.tenue ? 5 : 7, color: hecho ? '#0B3F25' : '#0E5A33', weight: hecho ? 1.5 : 2.5, fillColor: colorCli(c), fillOpacity: cfg.tenue ? 0.5 : 0.95, opacity: cfg.tenue ? 0.5 : 1 })
        .bindPopup(() => popCli(c)).addTo(m._capaN);
      pts.push(pos);
    });
    if (cfg.corona) cfg.puntos.forEach((p) => {
      if (p.lat == null) return;
      L.circleMarker([p.lat, p.lng], { radius: 8, color: '#1d1d1b', weight: 1.5, fillColor: colorPunto(p), fillOpacity: 0.95 })
        .bindPopup(() => popPunto(p)).addTo(m._capaC);
      pts.push([p.lat, p.lng]);
    });
    if (!m._encuadrado && pts.length) { m.fitBounds(L.latLngBounds(pts).pad(0.05)); m._encuadrado = true; }
  }
  function leyenda(el, cual) {
    const n = '<span><i style="background:' + PEND_COLOR + ';border-color:#0E5A33"></i>Cliente sin censar</span>' +
      Object.keys(ESTADOS).map((k) => '<span><i style="background:' + ESTADOS[k].c + '"></i>' + ESTADOS[k].t + '</span>').join('');
    const c = Object.keys(TIPOS).map((k) => '<span><i style="background:' + TIPOS[k].c + ';border-color:#1d1d1b"></i>Corona · ' + TIPOS[k].t + '</span>').join('');
    el.innerHTML = (cual !== 'corona' ? n : '') + (cual !== 'clientes' ? c : '') + '<span>● azul = tú</span>';
  }

  // ---------- Vistas ----------
  const TITULOS = {
    mapa: ['Mapa general', 'Clientes CPN y puntos de la competencia'],
    corona: ['Competencia', 'Puntos de venta, centros de consumo, Modeloramas y Cerve Espacios'],
    clientes: ['Nuestros clientes', 'Actualiza la base: nuestro o mixto, equipo, hielo y ubicación'],
    avance: ['Avance y participación', 'Lo censado hasta ahora']
  };
  function ir(v) {
    S.vista = v;
    $$('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === v)));
    $$('.vista').forEach((s) => { s.hidden = s.id !== 'v-' + v; });
    $('#top-tit').textContent = TITULOS[v][0]; $('#top-sub').textContent = TITULOS[v][1];
    cerrarMenu(); window.scrollTo(0, 0); repintar();
  }
  function repintar() {
    if (!S.persona) return;
    const v = S.vista;
    if (v === 'mapa') {
      const m = S.mapas['m-mapa'] || crearMapa('m-mapa'); setTimeout(() => m.invalidateSize(), 50);
      const capas = {}; $$('#capas button').forEach((b) => { capas[b.dataset.capa] = b.getAttribute('aria-pressed') === 'true'; });
      pintarCapas(m, { nuestros: capas.nuestros, corona: capas.corona, clientes: S.clientes, puntos: S.puntos });
      leyenda($('#ley-mapa'));
    } else if (v === 'corona') {
      const m = S.mapas['m-corona'] || crearMapa('m-corona'); setTimeout(() => m.invalidateSize(), 50);
      const ft = $('#f-tipo').value;
      pintarCapas(m, { nuestros: true, tenue: true, corona: true, clientes: S.clientes, puntos: S.puntos.filter((p) => !ft || p.tipo === ft) });
      leyenda($('#ley-corona'), 'corona'); pintarListaCorona();
    } else if (v === 'clientes') {
      const m = S.mapas['m-clientes'] || crearMapa('m-clientes'); setTimeout(() => m.invalidateSize(), 50);
      pintarCapas(m, { nuestros: true, corona: false, clientes: clientesFiltrados(), puntos: [] });
      leyenda($('#ley-clientes'), 'clientes'); pintarListaClientes();
    } else if (v === 'avance') pintarAvance();
  }

  function pintarListaCorona() {
    const ft = $('#f-tipo').value;
    const a = S.puntos.filter((p) => !ft || p.tipo === ft).slice().sort((x, y) => String(y.creado_en || '').localeCompare(String(x.creado_en || '')));
    $('#l-corona').innerHTML = a.length ? a.map((p) =>
      '<li data-abrir-punto="' + esc(p.id || p._uid) + '"><span class="pt" style="background:' + colorPunto(p) + '"></span><div class="tx"><b>' + esc(p.nombre) + '</b><span>' + esc(TIPOS[p.tipo] ? TIPOS[p.tipo].t : '') + ' · ' + esc([p.calle, p.numero].filter(Boolean).join(' ') || 'sin calle') + (p.poblacion ? ', ' + esc(p.poblacion) : '') + '</span></div><div class="dx">' + (p._pend ? '<span class="tag" style="background:#FFF4DB;color:#7a5200">por subir</span><br>' : '') + (S.yo ? metros(dist(S.yo.lat, S.yo.lng, p.lat, p.lng)) : fecha(p.creado_en)) + '</div></li>').join('')
      : '<li style="cursor:default"><span class="mut">Todavía no hay puntos capturados.</span></li>';
  }

  function clientesFiltrados() {
    const q = ($('#q-cli').value || '').trim().toLowerCase();
    const r = $('#f-ruta').value;
    return S.clientes.filter((c) => {
      if (r && c.ruta !== r) return false;
      const h = !!estadoCli(c);
      if (S.filtroEst === 'pend' && h) return false;
      if (S.filtroEst === 'hechos' && !h) return false;
      if (q && !(c.cliente_id + ' ' + (c.negocio || '') + ' ' + (c.propietario || '') + ' ' + (c.colonia || '') + ' ' + (c.poblacion || '')).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function pintarListaClientes() {
    let a = clientesFiltrados();
    const hechos = a.filter((c) => estadoCli(c)).length;
    $('#cli-cuenta').textContent = fmt(a.length) + ' clientes · ' + fmt(hechos) + ' censados';
    if (S.porCerca && S.yo) {
      a = a.map((c) => { const p = posCli(c); return [p ? dist(S.yo.lat, S.yo.lng, p[0], p[1]) : 1e12, c]; }).sort((x, y) => x[0] - y[0]).map((x) => { x[1]._d = x[0]; return x[1]; });
      $('#cli-tit').textContent = 'Más cerca de ti';
    } else { a.forEach((c) => { c._d = null; }); $('#cli-tit').textContent = 'Clientes'; }
    const ver = a.slice(0, S.limite);
    $('#l-clientes').innerHTML = ver.map((c) => {
      const e = estadoCli(c);
      return '<li data-abrir-cli="' + esc(c.cliente_id) + '"><span class="pt" style="background:' + colorCli(c) + ';border-color:' + (e ? 'rgba(0,0,0,.2)' : '#0E5A33') + '"></span><div class="tx"><b>#' + esc(c.cliente_id) + ' · ' + esc(c.negocio) + '</b><span>' + esc(c.propietario || '') + ' · ' + esc(c.ruta) + ' · ' + esc(c.poblacion || '') + '</span></div><div class="dx">' +
        (c._pend ? '<span class="tag" style="background:#FFF4DB;color:#7a5200">por subir</span><br>' : e ? '<span class="tag">' + esc(ESTADOS[e].t) + '</span><br>' : '') +
        (c._d != null && c._d < 1e11 ? metros(c._d) : !posCli(c) ? 'sin ubicación' : '') + '</div></li>';
    }).join('') || '<li style="cursor:default"><span class="mut">Ningún cliente con ese filtro.</span></li>';
    $('#b-mas').hidden = a.length <= S.limite;
  }

  // ---------- Controles de la ficha ----------
  function stepper(id, etiqueta, val) {
    return '<div class="paso"><span>' + esc(etiqueta) + '</span><div class="stp"><button type="button" data-stp="' + id + '" data-d="-1" aria-label="Menos">−</button><input type="number" inputmode="numeric" min="0" id="' + id + '" value="' + (val == null || val === '' ? '' : +val) + '" placeholder="0"><button type="button" data-stp="' + id + '" data-d="1" aria-label="Más">+</button></div></div>';
  }
  function opciones(nombre, items, sel) {
    return '<div class="opciones" data-grupo="' + nombre + '">' + items.map((o) => '<button type="button" data-v="' + o.v + '" aria-pressed="' + (o.v === sel) + '">' + (o.c ? '<i style="background:' + o.c + '"></i>' : '') + '<span>' + esc(o.t) + (o.d ? '<br><small class="mut" style="font-weight:400">' + esc(o.d) + '</small>' : '') + '</span></button>').join('') + '</div>';
  }
  const valGrupo = (n) => { const b = $('[data-grupo="' + n + '"] button[aria-pressed="true"]'); return b ? b.dataset.v : ''; };
  const num = (id) => { const e = document.getElementById(id); if (!e || e.value === '') return null; const n = parseInt(e.value, 10); return isNaN(n) || n < 0 ? null : n; };
  const val = (id) => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };

  function abrirHoja(titulo, cuerpo, pie) {
    $('#h-tit').textContent = titulo; $('#h-cuerpo').innerHTML = cuerpo; $('#h-pie').innerHTML = pie;
    $('#hoja').hidden = false; $('#hoja').scrollTop = 0; document.body.style.overflow = 'hidden';
  }
  function cerrarHoja() { $('#hoja').hidden = true; document.body.style.overflow = ''; S.hoja = null; }

  // GPS dentro de una hoja
  function pintarGps(box, g, ref) {
    if (!g) { box.className = 'gps no'; box.innerHTML = 'Sin ubicación todavía'; return; }
    const ok = g.precision <= 30;
    let t = (ok ? '✓ ' : '') + 'Ubicación tomada · precisión ±' + g.precision + ' m' + (ok ? '' : ' (acércate a la entrada o sal a cielo abierto)');
    if (ref) { const d = dist(g.lat, g.lng, ref[0], ref[1]); t += '<br>A ' + metros(d) + ' de donde lo tenemos ubicado'; g._dRef = Math.round(d); }
    box.className = 'gps' + (ok ? '' : ' mal'); box.innerHTML = t;
  }
  async function capturarGps(estado, box, ref, conDireccion) {
    const btn = $('#b-gps'); if (btn) { btn.disabled = true; btn.textContent = 'Buscando ubicación…'; }
    box.className = 'gps no'; box.textContent = 'Buscando ubicación… no te muevas';
    try {
      const g = await tomarGPS((p) => { box.className = 'gps no'; box.textContent = 'Afinando… ±' + p.precision + ' m'; });
      estado.gps = g; pintarGps(box, g, ref);
      if (conDireccion) await llenarDireccion(g);
    } catch (e) { box.className = 'gps mal'; box.textContent = e.message; }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'Volver a tomar la ubicación'; } }
  }
  async function llenarDireccion(g) {
    const st = $('#dir-st'); if (st) st.textContent = 'Buscando calle y número…';
    try {
      const d = await direccionDe(g.lat, g.lng);
      [['d-calle', d.calle], ['d-num', d.numero], ['d-col', d.colonia], ['d-pob', d.poblacion], ['d-mun', d.municipio], ['d-cp', d.cp]].forEach(([id, v]) => { const e = document.getElementById(id); if (e && v && (!e.value || e.dataset.auto === '1')) { e.value = v; e.dataset.auto = '1'; } });
      if (st) st.textContent = d.calle ? (d.numero ? 'Dirección encontrada. Revísala.' : 'Calle encontrada. El mapa no trae el número: escríbelo (o S/N).') : 'El mapa no tiene esta calle: escríbela a mano.';
      const t = document.getElementById('d-texto'); if (t) t.value = d.texto;
    } catch (e) {
      if (st) {
        st.innerHTML = (navigator.onLine === false ? 'Sin señal: la calle se llena sola cuando se suba (o escríbela tú).' : 'El mapa no dio la dirección en este momento. Se vuelve a buscar sola al subir (o escríbela tú).') +
          ' <button type="button" class="btn" id="b-dir" style="padding:6px 12px;font-size:13px;margin-top:6px">Buscar dirección otra vez</button>';
        const b = document.getElementById('b-dir'); if (b) b.addEventListener('click', () => llenarDireccion(g));
      }
      try { console.warn('[censo] dirección', e.message); } catch (x) { /* */ }
    }
  }
  function enlazarFoto(estado, tipo, ref) {
    const inp = $('#i-foto'), cont = $('#foto-box');
    $('#b-foto').addEventListener('click', () => inp.click());
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      cont.innerHTML = '<div class="vacia">Procesando foto…</div>';
      try { estado.foto = await comprimir(f); cont.innerHTML = '<img alt="Foto nueva" src="' + estado.foto + '"><span class="mut">Foto nueva (se sube al guardar)</span>'; $('#b-foto').textContent = 'Cambiar foto'; }
      catch (e) { cont.innerHTML = '<div class="vacia">' + esc(e.message) + '</div>'; }
      inp.value = '';
    });
    if (ref != null && estado.tieneFoto) cargarFoto(tipo, ref, cont, estado.fotoLocal);
  }

  // ---------- Ficha de cliente nuestro ----------
  function abrirCliente(id) {
    const c = S.clientes.find((x) => x.cliente_id === String(id)); if (!c) return;
    const d = (c.censo && c.censo.datos) || {};
    const h = d.hielo || {};
    const st = { gps: null, foto: null, tieneFoto: !!c.foto, fotoLocal: c._fotoLocal };
    S.hoja = st;
    const ref = c.lat ? [c.lat, c.lng] : null;
    const cuerpo =
      '<div class="card"><h2>' + esc(c.negocio || 'Sin nombre') + '</h2><p class="mut" style="margin:0 0 10px">Cliente #' + esc(c.cliente_id) + ' · ' + esc(c.ruta) + (c.censo ? ' · último censo ' + fechaHora(c.censo.en) + (c.censo.por ? ' (' + esc(c.censo.por) + ')' : '') : ' · sin censar') + '</p>' +
      '<dl class="datos"><dt>Dueño</dt><dd>' + esc(c.propietario || '—') + '</dd><dt>Teléfono</dt><dd>' + (c.telefono ? '<a href="tel:' + esc(c.telefono) + '">' + esc(c.telefono) + '</a>' : '—') + '</dd>' +
      '<dt>Giro</dt><dd>' + esc([c.canal, c.giro].filter(Boolean).join(' · ') || '—') + '</dd><dt>Dirección</dt><dd>' + esc([c.colonia, c.poblacion].filter(Boolean).join(', ') || '—') + '</dd>' +
      '<dt>En la base</dt><dd>' + esc(c.condicion_base || '—') + ' · ' + esc(c.estatus_base || '') + '</dd><dt>Última compra</dt><dd>' + fecha(c.ultima_compra) + '</dd>' +
      '<dt>Ubicación</dt><dd>' + (ref ? esc(c.fuente_ubic || 'registrada') + ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + c.lat + ',' + c.lng + '">ver en Google Maps</a>' : '<b style="color:var(--color-bad)">Sin ubicación: tómala aquí</b>') + '</dd></dl></div>' +

      '<div class="card"><h3>1. ¿Qué cerveza vende hoy?</h3>' + opciones('estado', Object.keys(ESTADOS).map((k) => ({ v: k, t: ESTADOS[k].t, d: ESTADOS[k].d, c: ESTADOS[k].c })), d.estado || '') + '</div>' +

      '<div class="card"><h3>2. Ubicación (parado en el negocio)</h3><div class="gps no" id="gps-box">Sin ubicación todavía</div><div style="margin-top:8px"><button type="button" class="btn p w" id="b-gps">Estoy en el negocio: tomar ubicación</button></div>' +
      '<div class="grid2" style="margin-top:10px"><label class="campo"><b>Calle</b><input class="txt" id="d-calle" value="' + esc(d.calle || '') + '"></label><label class="campo"><b>Número</b><input class="txt" id="d-num" value="' + esc(d.numero || '') + '"></label></div>' +
      '<div class="grid2" style="margin-top:8px"><label class="campo"><b>Colonia</b><input class="txt" id="d-col" value="' + esc(d.colonia || c.colonia || '') + '"></label><label class="campo"><b>Población</b><input class="txt" id="d-pob" value="' + esc(d.poblacion || c.poblacion || '') + '"></label></div>' +
      '<input type="hidden" id="d-mun" value="' + esc(d.municipio || '') + '"><input type="hidden" id="d-cp" value="' + esc(d.cp || '') + '"><input type="hidden" id="d-texto" value="' + esc(d.direccion || '') + '"><p class="mut" id="dir-st" style="margin:6px 0 0"></p></div>' +

      '<div class="card" id="sec-equipo"><h3>3. Equipo en el negocio</h3>' +
      stepper('e-rh', 'Refris Heineken', d.refris_heineken) + '<div id="fila-rc">' + stepper('e-rc', 'Refris de la competencia', d.refris_competencia) + '</div>' +
      stepper('e-mesas', 'Mesas', d.mesas) + stepper('e-sillas', 'Sillas', d.sillas) + stepper('e-nev', 'Neveras / hieleras', d.neveras) + '</div>' +

      '<div class="card" id="sec-hielo"><h3>4. Hielo</h3><p class="mut" style="margin:0 0 8px">¿El cliente ocupa hielo?</p>' + opciones('hielo', [{ v: 'si', t: 'Sí ocupa' }, { v: 'no', t: 'No ocupa' }], h.usa || '') +
      '<div id="hielo-det" style="margin-top:10px"><p class="mut" style="margin:0 0 8px">¿En qué presentación?</p>' + opciones('hielo_tipo', [{ v: 'barra', t: 'Barra' }, { v: 'bolsa', t: 'Bolsa' }, { v: 'ambas', t: 'Barra y bolsa' }], h.tipo || '') +
      '<div id="h-barras">' + stepper('h-b', 'Barras a la semana', h.barras_semana) + '</div><div id="h-bolsas">' + stepper('h-s', 'Bolsas a la semana', h.bolsas_semana) + '</div></div></div>' +

      '<div class="card"><h3>5. Datos para la base</h3><p class="mut" style="margin:0 0 8px">Corrige lo que no coincida con lo que ves en el negocio.</p>' +
      '<label class="campo"><b>Nombre del negocio</b><input class="txt" id="b-neg" value="' + esc(d.negocio || c.negocio || '') + '"></label>' +
      '<label class="campo" style="margin-top:8px"><b>Dueño</b><input class="txt" id="b-prop" value="' + esc(d.propietario || c.propietario || '') + '"></label>' +
      '<div class="grid2" style="margin-top:8px"><label class="campo"><b>Teléfono</b><input class="txt" id="b-tel" type="tel" inputmode="tel" value="' + esc(d.telefono || c.telefono || '') + '"></label><label class="campo"><b>Quién atendió</b><input class="txt" id="b-atendio" value="' + esc(d.atendio || '') + '" placeholder="Dueño, encargado…"></label></div>' +
      '<label class="campo" style="margin-top:8px"><b>Notas</b><textarea class="txt" id="b-nota" placeholder="Ej. le surte el depósito X, pide más visitas, precio de Corona…">' + esc(d.nota || '') + '</textarea></label></div>' +

      '<div class="card foto"><h3>6. Foto del negocio</h3><div id="foto-box"><div class="vacia">' + (c.foto ? 'Cargando foto…' : 'Sin foto') + '</div></div><input type="file" accept="image/*" capture="environment" id="i-foto" class="oculto-file"><button type="button" class="btn" id="b-foto">' + (c.foto ? 'Actualizar foto' : 'Tomar foto') + '</button></div>';
    abrirHoja('#' + c.cliente_id + ' · ' + (c.negocio || ''), cuerpo, '<button type="button" class="btn" id="h-cancel">Cancelar</button><button type="button" class="btn p" id="h-guardar">Guardar censo</button>');

    const box = $('#gps-box');
    if (c.censo && c.censo.lat) { st.gpsPrevio = { lat: c.censo.lat, lng: c.censo.lng, precision: c.censo.precision }; box.className = 'gps'; box.innerHTML = 'Ubicación del último censo (±' + (c.censo.precision || '?') + ' m). Tómala de nuevo si estás en el negocio.'; }
    $('#b-gps').addEventListener('click', () => capturarGps(st, box, ref, true));
    enlazarFoto(st, 'cliente', c.cliente_id);
    const refrescar = () => {
      const e = valGrupo('estado');
      $('#fila-rc').hidden = !(e === 'mixto' || e === 'corona');
      const fuera = e === 'cerrado' || e === 'no_encontrado';
      $('#sec-equipo').hidden = fuera; $('#sec-hielo').hidden = fuera;
      const hu = valGrupo('hielo'); $('#hielo-det').hidden = hu !== 'si';
      const ht = valGrupo('hielo_tipo'); $('#h-barras').hidden = !(ht === 'barra' || ht === 'ambas'); $('#h-bolsas').hidden = !(ht === 'bolsa' || ht === 'ambas');
    };
    $('#h-cuerpo').addEventListener('click', (ev) => { if (ev.target.closest('.opciones button')) setTimeout(refrescar, 0); });
    refrescar();
    $('#h-cancel').addEventListener('click', cerrarHoja);
    $('#h-guardar').addEventListener('click', () => guardarCliente(c, st, ref));
  }

  async function guardarCliente(c, st, ref) {
    const estado = valGrupo('estado');
    if (!estado) { toast('Elige si es Nuestro, Mixto, Ya no nos compra, Cerrado o No lo encontré'); $('[data-grupo="estado"]').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const g = st.gps || null;
    if (!g && estado !== 'no_encontrado') {
      const v = await preguntar('Falta la ubicación', 'Para actualizar la base necesitamos la ubicación tomada <b>parado en el negocio</b>.', [{ t: 'Tomar ubicación ahora', v: 'gps', cls: 'p' }, { t: 'Guardar sin ubicación', v: 'sin' }, { t: 'Cancelar', v: '' }]);
      if (v === 'gps') { await capturarGps(st, $('#gps-box'), ref, true); if (!st.gps) return; }
      else if (v !== 'sin') return;
    }
    const gg = st.gps || null;
    if (gg && ref && gg._dRef > 150) {
      const v = await preguntar('Ubicación diferente', 'Estás a <b>' + metros(gg._dRef) + '</b> de donde tenemos ubicado a este cliente. Si de verdad estás en el negocio, guárdalo: así corregimos la base.', [{ t: 'Sí estoy en el negocio, guardar', v: 'ok', cls: 'p' }, { t: 'Revisar', v: '' }]);
      if (v !== 'ok') return;
    }
    const hu = valGrupo('hielo'), ht = valGrupo('hielo_tipo');
    const fuera = estado === 'cerrado' || estado === 'no_encontrado';
    const datos = {
      estado,
      negocio: val('b-neg'), propietario: val('b-prop'), telefono: val('b-tel'), atendio: val('b-atendio'), nota: val('b-nota'),
      calle: val('d-calle'), numero: val('d-num'), colonia: val('d-col'), poblacion: val('d-pob'), municipio: val('d-mun'), cp: val('d-cp'), direccion: val('d-texto'),
      refris_heineken: fuera ? null : num('e-rh'),
      refris_competencia: fuera || !(estado === 'mixto' || estado === 'corona') ? null : num('e-rc'),
      mesas: fuera ? null : num('e-mesas'), sillas: fuera ? null : num('e-sillas'), neveras: fuera ? null : num('e-nev'),
      hielo: fuera ? null : { usa: hu || null, tipo: hu === 'si' ? (ht || null) : null, barras_semana: hu === 'si' && (ht === 'barra' || ht === 'ambas') ? num('h-b') : null, bolsas_semana: hu === 'si' && (ht === 'bolsa' || ht === 'ambas') ? num('h-s') : null },
      distancia_base_m: gg && ref ? gg._dRef : null,
      cambios: {
        negocio: val('b-neg') !== (c.negocio || ''), propietario: val('b-prop') !== (c.propietario || ''), telefono: val('b-tel') !== (c.telefono || ''),
        exclusividad: (c.condicion_base === 'EXCLUSIVO CCM' && estado !== 'nuestro') || (c.condicion_base && c.condicion_base !== 'EXCLUSIVO CCM' && estado === 'nuestro')
      }
    };
    const item = { kind: 'cliente', uid: uid(), cliente_id: c.cliente_id, datos, lat: gg ? gg.lat : (st.gpsPrevio ? st.gpsPrevio.lat : null), lng: gg ? gg.lng : (st.gpsPrevio ? st.gpsPrevio.lng : null), precision: gg ? gg.precision : (st.gpsPrevio ? st.gpsPrevio.precision : null), en: new Date().toISOString(), foto: st.foto || null };
    if (!(await encolar(item))) return;
    cerrarHoja(); repintar(); toast('Censo de #' + c.cliente_id + ' guardado' + (navigator.onLine === false ? ' en el teléfono (se sube con señal)' : '')); subir();
  }

  // ---------- Alta / edición de punto Corona ----------
  function abrirPunto(idOrUid) {
    const p = idOrUid == null ? null : S.puntos.find((x) => String(x.id) === String(idOrUid) || x._uid === idOrUid);
    const st = { gps: p ? { lat: p.lat, lng: p.lng, precision: p.precision || 0 } : null, foto: null, tieneFoto: p ? !!p.foto : false, fotoLocal: p ? p._fotoLocal : null, punto: p };
    S.hoja = st;
    const cuerpo =
      (p ? '' : '<div class="aviso">Párate <b>enfrente del negocio</b>. La ubicación, la calle y el número se toman solos.</div>') +
      '<div class="card"><label class="campo"><b>Nombre del negocio *</b><input class="txt" id="p-nom" value="' + esc(p ? p.nombre : '') + '" placeholder="Como dice el letrero"></label></div>' +
      '<div class="card"><h3>¿Qué es? *</h3>' + opciones('tipo', Object.keys(TIPOS).map((k) => ({ v: k, t: TIPOS[k].t, c: TIPOS[k].c })), p ? p.tipo : '') + '</div>' +
      '<div class="card"><h3>Ubicación y dirección</h3><div class="gps no" id="gps-box">Sin ubicación todavía</div><div style="margin-top:8px"><button type="button" class="btn p w" id="b-gps">' + (p ? 'Volver a tomar la ubicación' : 'Tomar ubicación') + '</button></div>' +
      '<div class="grid2" style="margin-top:10px"><label class="campo"><b>Calle / avenida</b><input class="txt" id="d-calle" value="' + esc(p ? p.calle || '' : '') + '"></label><label class="campo"><b>Número</b><input class="txt" id="d-num" value="' + esc(p ? p.numero || '' : '') + '" placeholder="S/N si no tiene"></label></div>' +
      '<div class="grid2" style="margin-top:8px"><label class="campo"><b>Colonia</b><input class="txt" id="d-col" value="' + esc(p ? p.colonia || '' : '') + '"></label><label class="campo"><b>Población</b><input class="txt" id="d-pob" value="' + esc(p ? p.poblacion || '' : '') + '"></label></div>' +
      '<div class="grid2" style="margin-top:8px"><label class="campo"><b>Municipio</b><input class="txt" id="d-mun" value="' + esc(p ? p.municipio || '' : '') + '"></label><label class="campo"><b>C.P.</b><input class="txt" id="d-cp" inputmode="numeric" value="' + esc(p ? p.cp || '' : '') + '"></label></div>' +
      '<input type="hidden" id="d-texto" value="' + esc(p ? p.direccion || '' : '') + '"><p class="mut" id="dir-st" style="margin:6px 0 0"></p></div>' +
      '<div class="card"><h3>¿También vende Heineken?</h3><p class="mut" style="margin:0 0 8px">Si vende nuestras marcas y no es cliente nuestro, alguien se las está surtiendo.</p>' + opciones('vh', [{ v: 'no', t: 'No, solo Corona' }, { v: 'si', t: 'Sí, también Heineken' }, { v: 'no_se', t: 'No sé' }], p ? p.vende_heineken || '' : '') +
      stepper('p-refris', 'Refris de Corona / Modelo', p ? p.refris : null) + '</div>' +
      '<div class="card foto"><h3>Foto del negocio' + (p ? '' : ' *') + '</h3><div id="foto-box"><div class="vacia">' + (p && p.foto ? 'Cargando foto…' : 'Sin foto') + '</div></div><input type="file" accept="image/*" capture="environment" id="i-foto" class="oculto-file"><button type="button" class="btn" id="b-foto">' + (p && p.foto ? 'Cambiar foto' : 'Tomar foto') + '</button></div>' +
      '<div class="card"><label class="campo"><b>Notas</b><textarea class="txt" id="p-nota" placeholder="Ej. precio de la Corona, promociones, horario…">' + esc(p ? p.nota || '' : '') + '</textarea></label></div>' +
      (p ? '<button type="button" class="btn b w" id="b-borrar">Borrar este punto</button>' : '');
    abrirHoja(p ? p.nombre : 'Nuevo punto Corona', cuerpo, '<button type="button" class="btn" id="h-cancel">Cancelar</button><button type="button" class="btn p" id="h-guardar">' + (p ? 'Guardar cambios' : 'Guardar punto') + '</button>');
    const box = $('#gps-box');
    if (p) { box.className = 'gps'; box.innerHTML = 'Ubicación guardada' + (p.precision ? ' (±' + p.precision + ' m)' : '') + ' · ' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5); }
    $('#b-gps').addEventListener('click', () => capturarGps(st, box, null, true));
    enlazarFoto(st, 'punto', p ? p.id : null);
    $('#h-cancel').addEventListener('click', cerrarHoja);
    $('#h-guardar').addEventListener('click', () => guardarPunto(st));
    if (p) $('#b-borrar').addEventListener('click', async () => {
      const v = await preguntar('Borrar punto', '¿Borrar <b>' + esc(p.nombre) + '</b> del censo?', [{ t: 'Sí, borrar', v: 'si', cls: 'b' }, { t: 'No', v: '' }]);
      if (v !== 'si') return;
      if (p.id) await encolar({ kind: 'borrar', uid: uid(), id: p.id, en: new Date().toISOString() });
      else { await cola.quitar(p._uid); S.puntos = S.puntos.filter((x) => x !== p); pintarSync(); }
      cerrarHoja(); repintar(); subir();
    });
    if (!p) capturarGps(st, box, null, true); // al abrir el alta toma la ubicación de una vez
  }

  async function guardarPunto(st) {
    const p0 = st.punto;
    const nombre = val('p-nom'), tipo = valGrupo('tipo');
    if (!nombre) { toast('Escribe el nombre del negocio'); $('#p-nom').focus(); return; }
    if (!tipo) { toast('Elige qué es: punto de venta, centro de consumo, Modelorama o Cerve Espacio'); return; }
    if (!st.gps) { toast('Falta la ubicación: toca "Tomar ubicación"'); return; }
    if (!p0 && !st.foto) {
      const v = await preguntar('Falta la foto', 'La foto del negocio ayuda a confirmar el censo.', [{ t: 'Tomar foto', v: 'foto', cls: 'p' }, { t: 'Guardar sin foto', v: 'sin' }]);
      if (v === 'foto') { $('#i-foto').click(); return; }
    }
    // ¿Es uno de nuestros clientes o un punto ya capturado?
    let cercano = '';
    if (!p0 || (p0 && (Math.abs(p0.lat - st.gps.lat) > 1e-6 || Math.abs(p0.lng - st.gps.lng) > 1e-6))) {
      const cli = S.clientes.map((c) => { const q = posCli(c); return q ? [dist(st.gps.lat, st.gps.lng, q[0], q[1]), c] : null; }).filter((x) => x && x[0] <= 40).sort((a, b) => a[0] - b[0])[0];
      if (cli) {
        const c = cli[1];
        const v = await preguntar('¿Es nuestro cliente?', 'A <b>' + metros(cli[0]) + '</b> está nuestro cliente <b>' + esc(nombreCli(c)) + '</b> (' + esc(c.ruta) + ').<br><br>Si es el mismo negocio, ábrelo y márcalo como <b>Mixto</b> o <b>Ya no nos compra</b>.', [{ t: 'Es el mismo: abrir el cliente', v: 'cli', cls: 'p' }, { t: 'Es otro negocio: guardar punto', v: 'otro' }, { t: 'Cancelar', v: '' }]);
        if (v === 'cli') { cerrarHoja(); abrirCliente(c.cliente_id); return; }
        if (v !== 'otro') return;
        cercano = c.cliente_id;
      }
      const otro = S.puntos.filter((x) => x !== p0).map((x) => [dist(st.gps.lat, st.gps.lng, x.lat, x.lng), x]).filter((x) => x[0] <= 20).sort((a, b) => a[0] - b[0])[0];
      if (otro) {
        const v = await preguntar('¿Ya está capturado?', 'A <b>' + metros(otro[0]) + '</b> ya hay un punto: <b>' + esc(otro[1].nombre) + '</b> (' + esc((TIPOS[otro[1].tipo] || {}).t || '') + ').', [{ t: 'Es otro negocio: guardar', v: 'ok', cls: 'p' }, { t: 'Abrir el que ya existe', v: 'abrir' }, { t: 'Cancelar', v: '' }]);
        if (v === 'abrir') { cerrarHoja(); abrirPunto(otro[1].id || otro[1]._uid); return; }
        if (v !== 'ok') return;
      }
    } else cercano = p0.cliente_cercano || '';
    const punto = {
      id: p0 && p0.id ? p0.id : null, nombre, tipo, vende_heineken: valGrupo('vh') || null,
      lat: st.gps.lat, lng: st.gps.lng, precision: st.gps.precision || null,
      calle: val('d-calle'), numero: val('d-num'), colonia: val('d-col'), poblacion: val('d-pob'), municipio: val('d-mun'), cp: val('d-cp'), direccion: val('d-texto'),
      refris: num('p-refris'), nota: val('p-nota'), cliente_cercano: cercano || null
    };
    let u = uid();
    if (p0 && !p0.id && p0._uid) { // todavía no subía: se reemplaza en la cola
      u = p0._uid; await cola.quitar(u);
    }
    if (!(await encolar({ kind: 'punto', uid: u, punto, foto: st.foto || null, en: p0 ? p0.creado_en || new Date().toISOString() : new Date().toISOString() }))) return;
    cerrarHoja(); repintar(); toast((p0 ? 'Cambios guardados' : 'Punto "' + nombre + '" agregado al mapa') + (navigator.onLine === false ? ' (se sube con señal)' : '')); subir();
  }

  // ---------- Avance ----------
  function pintarAvance() {
    const act = S.clientes.filter((c) => c.estatus_base !== 'Inactivo' && c.ruta !== 'Ruta 12');
    const cens = S.clientes.filter((c) => estadoCli(c));
    const cuenta = (e) => cens.filter((c) => estadoCli(c) === e).length;
    const nN = cuenta('nuestro'), nM = cuenta('mixto'), nP = cuenta('corona'), nCe = cuenta('cerrado'), nNo = cuenta('no_encontrado');
    const pcVH = S.puntos.filter((p) => p.vende_heineken === 'si').length;
    const pcSolo = S.puntos.length - pcVH;
    const total = nN + nM + nP + pcVH + pcSolo;
    const presH = nN + nM + pcVH, presC = nM + nP + pcVH + pcSolo;
    const refH = cens.reduce((s, c) => s + (+(c.censo.datos.refris_heineken) || 0), 0);
    const refC = cens.reduce((s, c) => s + (+(c.censo.datos.refris_competencia) || 0), 0) + S.puntos.reduce((s, p) => s + (+p.refris || 0), 0);
    const exclMal = cens.filter((c) => c.condicion_base === 'EXCLUSIVO CCM' && ['mixto', 'corona'].includes(estadoCli(c))).length;
    const ubicMal = cens.filter((c) => (c.censo.datos.distancia_base_m || 0) > 150).length;
    const sinUbicAhora = cens.filter((c) => !c.lat && c.censo.lat).length;
    const datoCambio = cens.filter((c) => { const k = c.censo.datos.cambios || {}; return k.negocio || k.propietario || k.telefono; }).length;
    const hielo = cens.filter((c) => c.censo.datos.hielo && c.censo.datos.hielo.usa === 'si');
    const barras = hielo.reduce((s, c) => s + (+c.censo.datos.hielo.barras_semana || 0), 0), bolsas = hielo.reduce((s, c) => s + (+c.censo.datos.hielo.bolsas_semana || 0), 0);
    const seg = (n, color, t) => (n ? '<div style="flex:' + n + ';background:' + color + '" title="' + esc(t) + '">' + (total && n / total > 0.07 ? Math.round((n / total) * 100) + '%' : '') + '</div>' : '');

    // Por población
    const pob = {};
    const llave = (s) => (s || 'Sin población').trim().toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
    const add = (k, campo) => { const o = pob[k] || (pob[k] = { n: 0, m: 0, p: 0, c: 0, ch: 0 }); o[campo]++; };
    cens.forEach((c) => { const e = estadoCli(c); const k = llave(c.censo.datos.poblacion || c.poblacion); if (e === 'nuestro') add(k, 'n'); else if (e === 'mixto') add(k, 'm'); else if (e === 'corona') add(k, 'p'); });
    S.puntos.forEach((p) => add(llave(p.poblacion), p.vende_heineken === 'si' ? 'ch' : 'c'));
    const filasPob = Object.entries(pob).map(([k, o]) => [k, o, o.n + o.m + o.p + o.c + o.ch]).sort((a, b) => b[2] - a[2]);

    // Por ruta
    const rutas = {};
    S.clientes.forEach((c) => { const o = rutas[c.ruta] || (rutas[c.ruta] = { t: 0, h: 0, n: 0, m: 0, p: 0, ce: 0, no: 0 }); o.t++; const e = estadoCli(c); if (e) { o.h++; o[{ nuestro: 'n', mixto: 'm', corona: 'p', cerrado: 'ce', no_encontrado: 'no' }[e]]++; } });
    const ordRuta = Object.keys(rutas).sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10));

    $('#v-avance').innerHTML =
      '<div class="tiles">' +
      '<div class="tile"><small>Clientes censados</small><b>' + fmt(cens.length) + '</b><span>de ' + fmt(act.length) + ' activos (' + pct(cens.length, act.length) + ')</span></div>' +
      '<div class="tile"><small>Puntos Corona capturados</small><b>' + fmt(S.puntos.length) + '</b><span>' + Object.keys(TIPOS).map((k) => S.puntos.filter((p) => p.tipo === k).length + ' ' + TIPOS[k].t.toLowerCase()).join(' · ') + '</span></div>' +
      '<div class="tile"><small>Presencia Heineken</small><b>' + pct(presH, total) + '</b><span>' + fmt(presH) + ' de ' + fmt(total) + ' negocios censados</span></div>' +
      '<div class="tile"><small>Presencia Corona</small><b>' + pct(presC, total) + '</b><span>' + fmt(presC) + ' de ' + fmt(total) + ' negocios censados</span></div></div>' +

      '<div class="card"><h2>Participación por número de negocios</h2><p class="mut">Cuenta negocios, no volumen. Universo = nuestros clientes censados que siguen abiertos + puntos Corona capturados. Se completa conforme avanza el censo.</p>' +
      '<div class="barra-ms" style="margin:10px 0">' + seg(nN, '#1f8a4c', 'Solo Heineken') + seg(nM + pcVH, '#E08A1E', 'Mixto') + seg(nP + pcSolo, '#1F6FB2', 'Solo Corona') + '</div>' +
      '<div class="tabla-wrap"><table class="t"><thead><tr><th>Grupo</th><th class="n">Negocios</th><th class="n">%</th></tr></thead><tbody>' +
      '<tr><td><span class="pt" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#1f8a4c"></span> Solo Heineken (clientes nuestros)</td><td class="n">' + fmt(nN) + '</td><td class="n">' + pct(nN, total) + '</td></tr>' +
      '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#E08A1E"></span> Mixtos que son clientes nuestros</td><td class="n">' + fmt(nM) + '</td><td class="n">' + pct(nM, total) + '</td></tr>' +
      '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#E08A1E"></span> Mixtos que NO son clientes nuestros (alguien les surte Heineken)</td><td class="n">' + fmt(pcVH) + '</td><td class="n">' + pct(pcVH, total) + '</td></tr>' +
      '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#1F6FB2"></span> Ex clientes que ya solo venden Corona</td><td class="n">' + fmt(nP) + '</td><td class="n">' + pct(nP, total) + '</td></tr>' +
      '<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#1F6FB2"></span> Puntos Corona (no son clientes nuestros)</td><td class="n">' + fmt(pcSolo) + '</td><td class="n">' + pct(pcSolo, total) + '</td></tr>' +
      '<tr><td><b>Total</b></td><td class="n"><b>' + fmt(total) + '</b></td><td class="n">100%</td></tr></tbody></table></div>' +
      '<p class="mut" style="margin-top:8px">Refris: Heineken ' + fmt(refH) + ' · competencia ' + fmt(refC) + ' (' + pct(refH, refH + refC) + ' son nuestros). Cerrados: ' + fmt(nCe) + ' · no encontrados: ' + fmt(nNo) + '.</p></div>' +

      '<div class="card"><h2>Depuración de la base</h2><div class="tabla-wrap"><table class="t"><tbody>' +
      '<tr><td>La base dice "Exclusivo" y en campo es mixto o ya no nos compra</td><td class="n"><b>' + fmt(exclMal) + '</b></td></tr>' +
      '<tr><td>Ubicación a más de 150 m de la que tenemos (se corrige)</td><td class="n"><b>' + fmt(ubicMal) + '</b></td></tr>' +
      '<tr><td>No tenían ubicación y ya la tienen</td><td class="n"><b>' + fmt(sinUbicAhora) + '</b></td></tr>' +
      '<tr><td>Nombre, dueño o teléfono corregido</td><td class="n"><b>' + fmt(datoCambio) + '</b></td></tr>' +
      '<tr><td>Cerrados o no encontrados (dar de baja / revisar)</td><td class="n"><b>' + fmt(nCe + nNo) + '</b></td></tr>' +
      '<tr><td>Usan hielo</td><td class="n"><b>' + fmt(hielo.length) + '</b> · ' + fmt(barras) + ' barras y ' + fmt(bolsas) + ' bolsas a la semana</td></tr>' +
      '</tbody></table></div></div>' +

      '<div class="card"><h2>Por población</h2><div class="tabla-wrap"><table class="t"><thead><tr><th>Población</th><th class="n">Negocios</th><th class="n">Solo Heineken</th><th class="n">Mixtos</th><th class="n">Solo Corona</th><th class="n">Presencia Heineken</th></tr></thead><tbody>' +
      (filasPob.length ? filasPob.map(([k, o, t]) => '<tr><td>' + esc(k) + '</td><td class="n">' + t + '</td><td class="n">' + o.n + '</td><td class="n">' + (o.m + o.ch) + '</td><td class="n">' + (o.p + o.c) + '</td><td class="n">' + pct(o.n + o.m + o.ch, t) + '</td></tr>').join('') : '<tr><td colspan="6" class="mut">Todavía no hay capturas.</td></tr>') +
      '</tbody></table></div></div>' +

      '<div class="card"><h2>Por ruta (nuestros clientes)</h2><div class="tabla-wrap"><table class="t"><thead><tr><th>Ruta</th><th class="n">Clientes</th><th class="n">Censados</th><th class="n">Nuestros</th><th class="n">Mixtos</th><th class="n">Ya no compran</th><th class="n">Cerrados / no est.</th></tr></thead><tbody>' +
      ordRuta.map((r) => { const o = rutas[r]; return '<tr><td>' + esc(r) + '</td><td class="n">' + o.t + '</td><td class="n">' + o.h + ' (' + pct(o.h, o.t) + ')</td><td class="n">' + o.n + '</td><td class="n">' + o.m + '</td><td class="n">' + o.p + '</td><td class="n">' + (o.ce + o.no) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  }

  // ---------- Arranque ----------
  function menu(abrir) { $('#side').classList.toggle('open', abrir); $('#veil').hidden = !abrir; }
  function cerrarMenu() { menu(false); }
  function filtros() {
    const rutas = Array.from(new Set(S.clientes.map((c) => c.ruta))).sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10));
    $('#f-ruta').innerHTML = '<option value="">Todas las rutas</option>' + rutas.map((r) => '<option>' + esc(r) + '</option>').join('');
    $('#f-tipo').innerHTML = '<option value="">Todos los tipos</option>' + Object.keys(TIPOS).map((k) => '<option value="' + k + '">' + TIPOS[k].t + '</option>').join('');
  }
  function usarDatos(d, deCache) {
    S.persona = d.persona; S.clientes = d.clientes || []; S.puntos = d.puntos || [];
    cola.leer().forEach(aplicarLocal);
    $('#quien').textContent = S.persona.nombre;
    $('#actualizado').textContent = deCache ? 'Sin señal: datos guardados del ' + fechaHora(d.ahora) : 'Actualizado ' + fechaHora(d.ahora);
    filtros();
  }
  async function cargar() {
    try {
      const d = await rpc('censo_inicio', { p_clave: pclave() });
      ls.set(K.cache, JSON.stringify(d));
      usarDatos(d, false); return true;
    } catch (e) {
      if (e.red) {
        const c = ls.get(K.cache);
        if (c) { usarDatos(JSON.parse(c), true); toast('Sin señal: trabajando con lo guardado'); return true; }
        throw new Error('Sin señal. Conéctate una vez para descargar el mapa.');
      }
      throw e;
    }
  }
  async function entrar() {
    $('#b-entrar').disabled = true; $('#login-err').hidden = true;
    try {
      await cargar();
      $('#login').hidden = true; $('#shell').hidden = false;
      seguirYo(); ir(S.vista); pintarSync(); subir();
      if (ls.get(K.cod)) CC.kvSet('pclave', pclave()).catch(() => null); else CC.kvDel('pclave').catch(() => null);
    } catch (e) {
      $('#login').hidden = false; $('#shell').hidden = true;
      $('#login-err').textContent = e.message === 'Código de acceso incorrecto' ? 'Código incorrecto. Pídeselo a Willy.' : e.message; $('#login-err').hidden = false;
      if (/código/i.test(e.message)) { ls.del(K.cod); ss.del(K.cod); }
    } finally { $('#b-entrar').disabled = false; }
  }

  async function avisarPrivado() {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const e = await navigator.storage.estimate();
        if (e.quota && e.quota < 200 * 1024 * 1024) toast('Ojo: parece navegación privada. Al cerrar la pestaña se borra lo que no se haya subido. Usa Safari normal o el ícono de inicio.');
      }
    } catch (x) { /* */ }
  }
  function init() {
    const q = new URLSearchParams(location.search);
    if (q.get('s')) ls.set(K.clave, q.get('s'));
    S.clave = q.get('s') || ls.get(K.clave);
    if (!S.clave) {
      $('#login').hidden = false; $('#l-cod').hidden = true; $('.rec').hidden = true; $('#b-entrar').hidden = true;
      $('#login-sub').textContent = 'Abre el enlace que te mandó Willy para entrar.'; return;
    }
    S.codigo = ls.get(K.cod) || ss.get(K.cod) || '';
    $('#f-login').addEventListener('submit', (e) => {
      e.preventDefault(); const c = $('#i-cod').value.trim(); if (!c) return;
      S.codigo = c; if ($('#i-rec').checked) ls.set(K.cod, c); else ss.set(K.cod, c);
      entrar();
    });
    $$('[data-vista]').forEach((b) => b.addEventListener('click', () => ir(b.dataset.vista)));
    $('#b-menu').addEventListener('click', () => menu(true)); $('#veil').addEventListener('click', cerrarMenu);
    $('#b-salir').addEventListener('click', async () => { if (cola.leer().length) { const v = await preguntar('Hay capturas sin subir', 'Tienes ' + cola.leer().length + ' captura(s) sin subir. Se quedan guardadas en el teléfono y se suben cuando vuelvas a entrar con señal.', [{ t: 'Cerrar sesión', v: 'si', cls: 'b' }, { t: 'Cancelar', v: '' }]); if (v !== 'si') return; } ls.del(K.cod); ss.del(K.cod); CC.kvDel('pclave').catch(() => null); location.reload(); });
    $('#b-sync').addEventListener('click', verCola);
    $$('[data-alta]').forEach((b) => b.addEventListener('click', () => abrirPunto(null)));
    $('#h-cerrar').addEventListener('click', cerrarHoja);
    $$('#capas button').forEach((b) => b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); repintar(); }));
    $$('#f-est button').forEach((b) => b.addEventListener('click', () => { $$('#f-est button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); S.filtroEst = b.dataset.v; S.limite = 60; repintar(); }));
    $('#q-cli').addEventListener('input', () => { S.limite = 60; repintar(); });
    $('#f-ruta').addEventListener('change', () => { S.limite = 60; const m = S.mapas['m-clientes']; if (m) m._encuadrado = false; repintar(); });
    $('#f-tipo').addEventListener('change', repintar);
    $('#b-mas').addEventListener('click', () => { S.limite += 60; pintarListaClientes(); });
    $('#b-cerca').addEventListener('click', () => { S.porCerca = !S.porCerca; $('#b-cerca').textContent = S.porCerca ? 'Ordenar: por ruta' : 'Ordenar: más cerca de mí'; if (S.porCerca && !S.yo) toast('Buscando tu ubicación…'); pintarListaClientes(); });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-abrir-cli]'); if (a) { abrirCliente(a.dataset.abrirCli); return; }
      const p = e.target.closest('[data-abrir-punto]'); if (p) { abrirPunto(p.dataset.abrirPunto); return; }
      const s = e.target.closest('[data-stp]'); if (s) { const i = document.getElementById(s.dataset.stp); i.value = Math.max(0, (parseInt(i.value, 10) || 0) + (+s.dataset.d)); return; }
      const o = e.target.closest('.opciones button'); if (o) { $$('button', o.parentNode).forEach((x) => x.setAttribute('aria-pressed', String(x === o))); }
    });
    window.addEventListener('online', () => { pintarSync(); toast('Regresó la señal: subiendo y bajando lo nuevo…'); subir(true); });
    window.addEventListener('offline', () => { pintarSync(); toast('Sin señal: sigue capturando, todo se guarda en el teléfono'); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && navigator.onLine !== false) subir(true); });
    setInterval(() => { if (cola.leer().length) subir(); }, 45000);
    setInterval(() => { if (navigator.onLine !== false && !cola.leer().length) refrescar(); }, 600000);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.tipo === 'censo-subido') { cola.cargar().then(() => { pintarSync(); if (e.data.r && e.data.r.subidos) refrescar(); }); } });
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => null);
    avisarPrivado();
    (async () => { await migrarViejo(); await cola.cargar(); pintarSync(); })().then(() => { if (S.codigo) entrar(); else { $('#login').hidden = false; setTimeout(() => $('#i-cod').focus(), 100); } });
  }
  init();
})();
