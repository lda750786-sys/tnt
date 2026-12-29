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
  const url = new URL(req.url);
  if (req.method === 'GET' && !req.headers.has('range') &&
      url.origin === self.location.origin && !url.search &&
      (/^daily\/20\d\d-\d\d-\d\d\/(0[1-9]|[123]\d|40)\.mp3$/.test(url.href.slice(home.length)) ||
       /^zh-v1\/(yaoyao|kangkang)-[0-3]\.mp3$/.test(url.href.slice(home.length)) ||
       /^zh-xnc-v2\/01-1[45]\.mp3$/.test(url.href.slice(home.length)) ||
       /^zh-xnc-v1\/(01-(0[1-9]|1[0-5])|02-(0[1-9]|1[01])|03-(0[1-9]|1[0-4]))\.mp3$/.test(url.href.slice(home.length))) &&
      url.href.startsWith(home)) {
    event.respondWith((async () => {
      const cache = await caches.open('echo-tnt-zh-v1');
      const saved = await cache.match(req);
      if (saved) return saved;
      const res = await fetch(req);
      if (res.status === 200 && !res.redirected && res.headers.get('content-type')?.startsWith('audio/')) {
        try { await cache.put(req, res.clone()); } catch {}
      }
      return res;
    })());
    return;
  }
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
