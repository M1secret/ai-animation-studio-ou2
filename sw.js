
const CACHE = 'aas-timeline-v1';

const FILES = [
 './',
 './index.html',
 './styles.css',
 './app.js',
 './editor/timeline.js',
 './manifest.webmanifest'
];

self.addEventListener('install', event =>
 event.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES);
  await self.skipWaiting();
 })())
);

self.addEventListener('activate', event =>
 event.waitUntil((async () => {
  const keys = await caches.keys();

  await Promise.all(
   keys
    .filter(k => k.startsWith('aas-') && k !== CACHE)
    .map(k => caches.delete(k))
  );

  await self.clients.claim();
 })())
);

self.addEventListener('fetch', event => {
 if (
  event.request.method !== 'GET' ||
  !event.request.url.startsWith(self.location.origin)
 ) return;

 event.respondWith((async () => {
  const cached = await caches.match(event.request);

  if (cached) return cached;

  try {
   return await fetch(event.request);
  } catch {
   return cached || Response.error();
  }
 })());
});
