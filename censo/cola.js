/* Censo CPN · cola sin señal (IndexedDB). La usan la página (app.js) y el service worker (sw.js).
   Todo lo capturado se guarda aquí primero y se sube cuando hay señal. IndexedDB aguanta cientos de fotos;
   localStorage solo ~5 MB. */
(function (g) {
  'use strict';
  const SB = { u: 'https://musaubwzbtilbtqymixq.supabase.co', k: 'sb_publishable_v4noGaAwCkdTdkwxODyfMA_Wh_jwM28' };
  const DB = 'censo-cpn', VER = 1;
  let dbp = null;
  function abrir() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('cola')) db.createObjectStore('cola', { keyPath: 'uid' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, modo, fn) {
    const db = await abrir();
    return new Promise((res, rej) => {
      const t = db.transaction(store, modo); const s = t.objectStore(store);
      let out; const r = fn(s); if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Sin espacio en el teléfono'));
    });
  }
  const C = {
    leer: async () => ((await tx('cola', 'readonly', (s) => s.getAll())) || []).sort((a, b) => String(a.en || '').localeCompare(String(b.en || ''))),
    poner: (it) => tx('cola', 'readwrite', (s) => s.put(it)),
    quitar: (uid) => tx('cola', 'readwrite', (s) => s.delete(uid)),
    kvGet: (k) => tx('kv', 'readonly', (s) => s.get(k)),
    kvSet: (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k)),
    kvDel: (k) => tx('kv', 'readwrite', (s) => s.delete(k))
  };

  async function rpc(fn, body) {
    let r;
    try {
      r = await fetch(SB.u + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB.k, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    } catch (e) { const er = new Error('Sin señal'); er.red = true; throw er; }
    const t = await r.text();
    let j; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) { const er = new Error((j && j.message) || ('Error ' + r.status)); er.http = r.status; if (r.status >= 500 || r.status === 429) er.red = true; throw er; }
    return j;
  }
  C.rpc = rpc;

  // Dirección desde el GPS. Primero OpenStreetMap (Nominatim); si no contesta o lo bloquea el navegador, Photon (también OpenStreetMap).
  async function bajar(url, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), ms) : null;
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined, referrerPolicy: 'strict-origin-when-cross-origin' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { if (tm) clearTimeout(tm); }
  }
  async function porNominatim(lat, lng, ms) {
    const j = await bajar('https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=es&lat=' + lat + '&lon=' + lng, ms);
    const a = j.address || {};
    return {
      calle: a.road || a.pedestrian || a.footway || a.path || a.street || '',
      numero: a.house_number || '',
      colonia: a.neighbourhood || a.suburb || a.quarter || a.residential || a.city_district || '',
      poblacion: a.village || a.town || a.city || a.hamlet || a.locality || '',
      municipio: a.municipality || a.county || '',
      cp: a.postcode || '',
      texto: j.display_name || '', fuente: 'nominatim'
    };
  }
  async function porPhoton(lat, lng, ms) {
    const j = await bajar('https://photon.komoot.io/reverse?lat=' + lat + '&lon=' + lng + '&limit=1', ms);
    const f = (j.features || [])[0]; if (!f) throw new Error('Sin resultado');
    const a = f.properties || {};
    const calle = a.street || (a.type === 'street' ? a.name : '') || '';
    const d = {
      calle, numero: a.housenumber || '',
      colonia: a.district || a.locality || '',
      poblacion: a.city || a.town || a.village || a.locality || '',
      municipio: a.county || '',
      cp: a.postcode || '', fuente: 'photon'
    };
    d.texto = [calle + (d.numero ? ' ' + d.numero : ''), d.colonia, d.poblacion, d.cp, a.state].filter(Boolean).join(', ');
    return d;
  }
  async function direccionDe(lat, lng, ms) {
    ms = ms || 7000;
    const errores = [];
    for (const f of [porNominatim, porPhoton]) {
      try { const d = await f(lat, lng, ms); if (d.calle || d.poblacion || d.colonia) return d; errores.push(f.name + ': vacío'); }
      catch (e) { errores.push(f.name + ': ' + (e.name === 'AbortError' ? 'tardó' : e.message)); }
    }
    const er = new Error('No se pudo leer la dirección (' + errores.join('; ') + ')');
    er.red = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw er;
  }
  C.direccionDe = direccionDe;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const CAMPOS = [['calle', 'calle'], ['numero', 'numero'], ['colonia', 'colonia'], ['poblacion', 'poblacion'], ['municipio', 'municipio'], ['cp', 'cp'], ['direccion', 'texto']];
  async function completarDireccion(it) {
    const obj = it.kind === 'punto' ? it.punto : it.kind === 'cliente' ? it.datos : null;
    const lat = it.kind === 'punto' ? obj && obj.lat : it.lat, lng = it.kind === 'punto' ? obj && obj.lng : it.lng;
    if (!obj || !it.dirPend || lat == null) return false;
    try {
      const d = await direccionDe(lat, lng);
      CAMPOS.forEach(([k, s]) => { if (!obj[k] && d[s]) obj[k] = d[s]; });
      it.dirPend = false; return true;
    } catch (e) { return false; }
  }

  // Sube todo lo pendiente. Lo usan la página y el service worker; el candado evita subir dos veces a la vez.
  async function subirTodo(pclave, avisar) {
    const hacer = async () => {
      const res = { subidos: 0, errores: 0, sinSenal: false, ids: {} };
      if (!pclave) return res;
      const items = await C.leer();
      let geo = 0;
      for (const it of items) {
        if (it.err) continue; // los que tuvieron error esperan a que el supervisor los revise
        try {
          if (it.dirPend) { if (geo++) await espera(1100); if (await completarDireccion(it)) await C.poner(it); }
          let r;
          if (it.kind === 'cliente') r = await rpc('censo_guardar_cliente', { p_clave: pclave, p_dato: { uid: it.uid, cliente_id: it.cliente_id, datos: it.datos, lat: it.lat, lng: it.lng, precision: it.precision, en: it.en, foto: it.foto } });
          else if (it.kind === 'punto') r = await rpc('censo_guardar_punto', { p_clave: pclave, p_punto: Object.assign({}, it.punto, { uid: it.uid, foto: it.foto }) });
          else if (it.kind === 'borrar') r = await rpc('censo_borrar_punto', { p_clave: pclave, p_id: it.id });
          if (it.kind === 'punto' && r && r.id) res.ids[it.uid] = r.id;
          await C.quitar(it.uid); res.subidos++;
          if (avisar) avisar(it, r);
        } catch (e) {
          if (e.red) { res.sinSenal = true; break; }
          it.err = e.message; await C.poner(it); res.errores++;
        }
      }
      return res;
    };
    if (g.navigator && g.navigator.locks) return g.navigator.locks.request('censo-subir', hacer);
    return hacer();
  }
  C.subirTodo = subirTodo;
  g.CensoCola = C;
})(typeof self !== 'undefined' ? self : this);
