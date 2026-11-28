// Bump the version whenever app files change, so phones drop the old cache
const CACHE = 'navigator-v457';
const NETWORK_WAIT = 3500;

const APP_SHELL = [
  './',
  './index.html',
  './steps-catalog.js',
  './steps-stage-tasks.js',
  './bank-life.js',
  './anti-alcohol.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/fonts.css',
  './fonts/TK3IWkUHHAIjg75cFRf3bXL8LICs1_Fv40pKlN4NNSeSASz7FmlWHYg.woff2',
  './fonts/TK3IWkUHHAIjg75cFRf3bXL8LICs1_Fv40pKlN4NNSeSASz7FmlSHYjedg.woff2',
  './fonts/tDbv2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKwBNntkaToggR7BYRbKPxDcwg.woff2',
  './fonts/tDbv2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKwBNntkaToggR7BYRbKPxTcwhsk.woff2',
  './fonts/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2',
  './fonts/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa0ZL7SUc.woff2',
  './tailwind.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // App files: network first so updates arrive immediately, cached copy when offline.
  // A blocked host often hangs instead of failing, so after NETWORK_WAIT the cached copy is shown without waiting.
  if (url.origin === self.location.origin) {
    const network = fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
      return response;
    });
    const cached = () => caches.match(request, { ignoreSearch: true });
    event.respondWith(new Promise((resolve) => {
      let done = false;
      const finish = (response) => { if (!done) { done = true; resolve(response); } };
      const timer = setTimeout(() => cached().then((copy) => { if (copy) finish(copy); }), NETWORK_WAIT);
      network.then((response) => { clearTimeout(timer); finish(response); })
        .catch(() => { clearTimeout(timer); cached().then((copy) => finish(copy || caches.match('./index.html'))); });
    }));
    return;
  }

  // Tailwind and fonts from CDNs: cached copy first, refreshed in the background
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })),
  );
});
