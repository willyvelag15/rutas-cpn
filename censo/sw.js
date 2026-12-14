/* Censo CPN · service worker propio (alcance /rutas-cpn/censo/, no toca el de la app de rutas).
   - Guarda la página para abrirla sin señal.
   - Guarda los pedazos del mapa que ya se vieron (calles y satélite) para verlos sin señal.
   - Sube lo pendiente en segundo plano cuando regresa la señal (Android; en iPhone se sube al abrir la página). */
importScripts('cola.js');
const VERSION = 'censo-v2';
const SHELL = ['./', 'index.html', 'app.js', 'cola.js', 'manifest.webmanifest', '../leaflet.js', '../leaflet.css', '../logo-cpn.png', '../icon-192.png', '../icon-512.png', '../apple-touch-icon.png'];
const TILES = 'censo-mapa';
const MAX_TILES = 6000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('censo-v') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const esTile = (u) => /tile\.openstreetmap\.org|arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery/.test(u);
let recortando = false;
async function recortar() {
  if (recortando) return; recortando = true;
  try { const c = await caches.open(TILES); const ks = await c.keys(); if (ks.length > MAX_TILES) for (const k of ks.slice(0, ks.length - MAX_TILES)) await c.delete(k); } finally { recortando = false; }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return; // Supabase (POST) y lo demás pasan directo
  const url = req.url;
  if (esTile(url)) {
    // Mapa: primero lo guardado; si no está, se baja y se guarda
    e.respondWith(caches.open(TILES).then(async (c) => {
      const hit = await c.match(req, { ignoreVary: true });
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); if (Math.random() < 0.02) recortar(); }
        return r;
      } catch (err) { return new Response('', { status: 504 }); }
    }));
    return;
  }
  if (new URL(url).origin !== self.location.origin) return; // Nominatim y demás: directo
  // Página: primero la red (para tener lo más nuevo) y si no hay señal en 4 s, lo guardado
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const desdeCache = () => c.match(req, { ignoreSearch: true }).then((h) => h || (req.mode === 'navigate' ? c.match('index.html') : null));
    try {
      const red = fetch(req, { cache: 'no-store' }).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
      red.catch(() => null);
      const r = await Promise.race([red, new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 4000))]);
      return r;
    } catch (err) {
      const h = await desdeCache();
      if (h) return h;
      try { return await fetch(req); } catch (e2) { return new Response('Sin señal', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
    }
  })());
});

// Subida en segundo plano (Background Sync, Chrome Android)
async function subirDesdeSW() {
  const pclave = await CensoCola.kvGet('pclave');
  if (!pclave) return;
  const r = await CensoCola.subirTodo(pclave);
  const cs = await self.clients.matchAll({ includeUncontrolled: true });
  cs.forEach((cl) => cl.postMessage({ tipo: 'censo-subido', r }));
  if (r.sinSenal) throw new Error('Sin señal'); // el navegador vuelve a intentar
}
self.addEventListener('sync', (e) => { if (e.tag === 'censo-subir') e.waitUntil(subirDesdeSW()); });
self.addEventListener('message', (e) => { if (e.data === 'subir') e.waitUntil(subirDesdeSW().catch(() => null)); });
