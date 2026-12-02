/*
 * Service worker de AprendeAProgramar: permite instalar la web como app y leer la teoría y los
 * apuntes sin conexión. Solo guarda peticiones GET de la propia web; la ejecución y la corrección
 * del código (POST) y el motor de Java del navegador siempre van a la red.
 */
const SHELL = 'aap-shell-v1';
const ASSETS = 'aap-assets-v1';
const DATA = 'aap-data-v1';
const MAX_ASSETS = 80;
const NETWORK_TIMEOUT_MS = 4000;

const scopeUrl = new URL(self.registration.scope);
const base = scopeUrl.pathname; // "/" o "/AprendeAProgramar/"

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll([base, `${base}manifest.webmanifest`, `${base}favicon.svg`, `${base}icon-192.png`]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const keep = [SHELL, ASSETS, DATA];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('aap-') && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Datos del temario: con servidor (/api/...) o en ficheros JSON (versión sin servidor). */
function isCourseData(path) {
  return (
    /\/api\/(course|notes)(\.json)?$/.test(path) ||
    /\/api\/lessons\/[^/]+(\.json)?$/.test(path) ||
    /\/api\/exercises\/[^/]+\/(solution|outline|tests)(\.json)?$/.test(path)
  );
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS)),
    ]);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (e) {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw e;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    // Los ficheros llevan un hash en el nombre: los antiguos se van descartando.
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) await cache.delete(old);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  const path = url.pathname;
  if (path.endsWith('.jar') || path.includes('/actuator/')) return;

  if (request.mode === 'navigate') {
    // La web es una aplicación de una sola página: sin conexión se sirve el index guardado.
    event.respondWith(
      networkFirst(request, SHELL).catch(() => caches.match(base, { cacheName: SHELL })),
    );
  } else if (path.startsWith(`${base}assets/`)) {
    event.respondWith(cacheFirst(request));
  } else if (isCourseData(path)) {
    event.respondWith(networkFirst(request, DATA));
  }
});

/** La web pide guardar todo el temario para leerlo sin conexión. */
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'precache' || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    (async () => {
      const data = await caches.open(DATA);
      const assets = await caches.open(ASSETS);
      for (const u of event.data.urls) {
        const url = new URL(u, self.location.origin);
        if (url.origin !== self.location.origin) continue;
        const cache = url.pathname.startsWith(`${base}assets/`) ? assets : data;
        if (await cache.match(url.href)) continue;
        try {
          const response = await fetch(url.href);
          if (response.ok) await cache.put(url.href, response);
        } catch {
          // sin conexión: se intentará la próxima vez
        }
      }
    })(),
  );
});
