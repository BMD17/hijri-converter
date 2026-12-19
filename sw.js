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
  'fonts/cormorant-garamond-latin-600-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  'fonts/ibm-plex-sans-arabic-latin-400-normal.woff2',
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

// The app (its root page and files) is served cache-first, so it opens instantly and offline.
// Pages opened with ?h= or ?g= are the same app page. The search pages (dates, months,
// occasions) are separate documents: they come from the network, with any cached copy as
// an offline fallback.
const SCOPE = new URL(self.registration.scope).pathname;
const isAppPage = (u) => u.pathname === SCOPE || u.pathname === `${SCOPE}index.html` || u.pathname === `${SCOPE}index`;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin) return;
  if (req.mode === 'navigate' && !isAppPage(u)) {
    event.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./'))));
    return;
  }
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
