// Lets the app open without internet.
// Change VERSION only if you want to clear everything saved on people's phones.
const VERSION = 'v1';
const CROPS = ['onion', 'tomato', 'potato', 'chilli', 'brinjal', 'bhindi',
  'cabbage', 'cauliflower', 'carrot', 'beans', 'capsicum', 'garlic'];
const APP = [
  '/', '/colours.css', '/style.css', '/app.js', '/slices.js', '/map.json', '/manifest.webmanifest',
  '/fonts/gabarito-latin.woff2', '/fonts/gabarito-latin-ext.woff2', '/icons/icon-192.png',
];
const PRICES = ['/data/index.json', ...CROPS.flatMap((id) => [`/data/crops/${id}.json`, `/data/mandis/${id}.json`, `/data/trends/${id}.json`])];

self.addEventListener('install', (e) => {
  const fresh = (url) => new Request(url, { cache: 'reload' });
  e.waitUntil(caches.open(VERSION).then(async (c) => {
    await c.addAll(APP.map(fresh));
    // A missing price file must not stop the app from installing.
    await Promise.all(PRICES.map((url) => c.add(fresh(url)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Try the internet first, so people always get today's prices and the newest app.
// After 4 seconds, or with no connection, use the copy saved on the phone.
async function freshOrSaved(request) {
  const cache = await caches.open(VERSION);
  const key = request.mode === 'navigate' ? '/' : request;
  const network = fetch(request, { cache: 'no-cache' }).then((reply) => {
    if (reply.ok) cache.put(key, reply.clone());
    return reply;
  });
  const wait = new Promise((resolve) => setTimeout(resolve, 4000));
  try {
    const reply = await Promise.race([network, wait]);
    if (reply && reply.ok) return reply;
  } catch { /* offline */ }
  const saved = await cache.match(key);
  if (!saved) return network;
  network.catch(() => {});
  const headers = new Headers(saved.headers);
  headers.set('x-from-cache', '1');
  return new Response(saved.body, { status: saved.status, headers });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.origin === location.origin) e.respondWith(freshOrSaved(e.request));
});
