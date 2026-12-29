'use strict';
const cacheName = 'echo-tnt-pages-v1';
const home = self.registration.scope;
const index = new URL('index.html', home).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.add(new Request(home, {cache:'reload'}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate' || (req.url !== home && req.url !== index)) return;
  const fresh = fetch(req).then(response => {
    if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('No player page');
    }
    return response;
  });
  event.waitUntil(fresh.then(async response => {
    const copy = response.clone(), page = response.clone();
    if ((await copy.text()).includes('<title>Echo · TNT 听力播放器</title>')) {
      await (await caches.open(cacheName)).put(home, page);
    }
  }).catch(() => {}));
  event.respondWith((async () => {
    const saved = await caches.match(home,{cacheName});
    if (!saved) return fresh;
    return Promise.race([fresh.catch(() => saved), new Promise(resolve => setTimeout(() => resolve(saved), 1800))]);
  })());
});
