// Shows stored photos, and keeps the app itself usable without a connection.
const CACHE = 'my-style-app';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
const photo = key => new Promise((ok, no) => {
  const r = indexedDB.open('my-style', 1); r.onerror = () => no(r.error);
  r.onupgradeneeded = () => { r.result.createObjectStore('records'); r.result.createObjectStore('photos'); };
  r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').get(key); q.onsuccess = () => { r.result.close(); ok(q.result); }; q.onerror = () => no(q.error); };
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || e.request.method !== 'GET') return;
  const m = u.pathname.match(/\/_blob\/([\w-]+)$/);
  if (m) return e.respondWith(photo(m[1]).then(b => (b ? new Response(b, { headers: { 'content-type': b.type, 'cache-control': 'private, max-age=31536000, immutable' } }) : new Response('', { status: 404 })), () => new Response('', { status: 503 })));
  // Newest first, and the kept copy when there is no connection.
  // Asking the server each time keeps the app's files from different versions apart.
  e.respondWith(fetch(e.request, u.pathname.includes('/lists/') ? {} : { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; }, async () => (await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true })) || Response.error()));
});
