// Offline shell for the published, encrypted site. Learning content is cached only
// as content.enc; decrypted content remains in memory in the page.
const CACHE = 'mk14-shell-v6';
const SHELL = [
  './', './index.html', './content.enc',
  './css/tokens.css', './css/base.css', './css/components.css', './css/marker.css', './css/print.css',
  './fonts/fonts.css',
  './fonts/inter-latin-ext-wght-normal.woff2', './fonts/inter-latin-wght-normal.woff2',
  './fonts/inter-vietnamese-wght-normal.woff2',
  './fonts/source-serif-4-latin-ext-opsz-italic.woff2', './fonts/source-serif-4-latin-ext-opsz-normal.woff2',
  './fonts/source-serif-4-latin-opsz-italic.woff2', './fonts/source-serif-4-latin-opsz-normal.woff2',
  './fonts/source-serif-4-vietnamese-opsz-italic.woff2', './fonts/source-serif-4-vietnamese-opsz-normal.woff2',
  './vendor/katex/katex.min.css', './vendor/katex/katex.min.js',
  './vendor/katex/fonts/KaTeX_AMS-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2', './vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2', './vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Main-Bold.woff2', './vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2',
  './vendor/katex/fonts/KaTeX_Main-Italic.woff2', './vendor/katex/fonts/KaTeX_Main-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2', './vendor/katex/fonts/KaTeX_Math-Italic.woff2',
  './vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2', './vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2',
  './vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2', './vendor/katex/fonts/KaTeX_Script-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Size1-Regular.woff2', './vendor/katex/fonts/KaTeX_Size2-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Size3-Regular.woff2', './vendor/katex/fonts/KaTeX_Size4-Regular.woff2',
  './vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2',
  './js/app.js', './js/ask.js', './js/backup.js', './js/crypto.js', './js/loader.js', './js/marker.js', './js/math.js',
  './js/numparse.js', './js/slots.js', './js/srs.js', './js/store.js', './js/unlock.js',
  './js/views/notes.js', './js/views/practice.js', './js/views/read.js', './js/views/study.js',
  './js/solvers/firms.js', './js/solvers/index.js', './js/solvers/markets.js', './js/solvers/others.js', './js/solvers/ump.js', './js/solvers/util.js',
  './js/models/consumer.js', './js/models/cournot.js', './js/models/exchange.js', './js/models/externality.js', './js/models/games.js', './js/models/kkt.js', './js/models/monopoly.js', './js/models/production.js', './js/models/risk.js', './js/models/shutdown.js',
  './js/labs/consumer.js', './js/labs/cournot.js', './js/labs/edgeworth.js', './js/labs/externality.js', './js/labs/games.js', './js/labs/kit.js', './js/labs/kkt.js', './js/labs/monopoly.js', './js/labs/production.js', './js/labs/registry.js', './js/labs/risk.js', './js/labs/shutdown.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('mk14-shell-') && key !== CACHE).map((key) => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/content/')) return; // never cache plain content/ files in dev mode
  event.respondWith(fetch(request).then((response) => {
    if (!response.ok) return response;
    return caches.open(CACHE).then((cache) => cache.put(request, response.clone())).then(() => response);
  }).catch(async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match('./index.html');
    return Response.error();
  }));
});
