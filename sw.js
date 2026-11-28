// Offline support: every file the page needs is cached when the app is installed or first opened.
// VERSION is replaced with the commit id on each deploy, so a new version replaces the old cache whole.
const VERSION = 'dev';
const CACHE = `miqat-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'app.js',
  'calendar.js',
  'astrolabe.js',
  'i18n.js',
  'ics.js',
  'card.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/moon.webp',
  'fonts/aref-ruqaa-arabic-400-normal.woff2',
  'fonts/aref-ruqaa-arabic-700-normal.woff2',
  'fonts/aref-ruqaa-latin-400-normal.woff2',
  'fonts/aref-ruqaa-latin-700-normal.woff2',
  'fonts/cormorant-garamond-latin-500-normal.woff2',
  'fonts/cormorant-garamond-latin-600-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  'fonts/ibm-plex-sans-arabic-latin-400-normal.woff2',
  'fonts/ibm-plex-sans-arabic-latin-500-normal.woff2',
  'fonts/ibm-plex-sans-arabic-latin-600-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('miqat-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Cache first, so the whole app (one consistent version) opens instantly and offline.
// Pages opened with ?h= or ?g= are the same page, so they are answered by './'.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(
    caches.match(key, { ignoreSearch: req.mode === 'navigate' }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
