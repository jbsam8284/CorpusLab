/* CorpusLab service worker: the app works offline after the first visit.
   Change VERSION whenever you change any of the app's files, so phones pick up the new copy. */
const VERSION = 'v1';
const CACHE = 'corpuslab-' + VERSION;

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/report.css',
  'js/corpus.js',
  'js/charts.js',
  'js/templates.js',
  'js/app.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'texts/austen-pride-and-prejudice.txt',
  'texts/austen-persuasion.txt',
  'texts/dickens-great-expectations.txt',
  'texts/dickens-oliver-twist.txt',
  'texts/essays-online-learning.txt',
  'texts/inaugural-1789-washington.txt',
  'texts/inaugural-1801-jefferson.txt',
  'texts/inaugural-1861-lincoln.txt',
  'texts/inaugural-1865-lincoln.txt',
  'texts/inaugural-1933-roosevelt.txt',
  'texts/inaugural-1961-kennedy.txt',
  'texts/inaugural-1981-reagan.txt',
  'texts/inaugural-2009-obama.txt',
  'texts/job-adverts.txt',
  'texts/reviews-good.txt',
  'texts/reviews-bad.txt'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('corpuslab-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The app is one page: serve the saved index.html for any page address.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match('index.html');
      if (cached) return cached;
      return fetch(req);
    })());
    return;
  }

  // Saved copy first, then the network.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  })());
});
