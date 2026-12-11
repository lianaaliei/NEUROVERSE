// NEUROVERSE offline cache. Bump VERSION on every release; old caches are removed on activate.
const VERSION = 'neuroverse-v1';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'data.js', 'brain3d.js', 'sims.js', 'labs.js', 'three.module.min.js', 'OrbitControls.js', 'manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // APIs and pages: network first, cached copy when offline
  if (url.origin !== location.origin || req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok && (url.origin === location.origin || url.hostname.endsWith('wikipedia.org') || url.hostname.endsWith('ebi.ac.uk'))) {
        const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  // app shell: cache first, refreshed in the background
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => hit);
    return hit || net;
  }));
});
