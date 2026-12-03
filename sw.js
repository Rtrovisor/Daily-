const CACHE = 'daily-shell';
const FILES = [
  './',
  'index.html',
  'style.css',
  'onboarding.css',
  'screens.css',
  'store.js',
  'stats.js',
  'ui.js',
  'onboarding.js',
  'today.js',
  'task.js',
  'week.js',
  'settings.js',
  'app.js',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Primero la red, así una versión nueva llega sola; sin cobertura, tira de la copia.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(request, response.clone()));
      return response;
    } catch {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') return cache.match('index.html');
      return Response.error();
    }
  })());
});
