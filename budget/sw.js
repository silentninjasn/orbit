/* Silent Budgeting service worker: opens with no signal. */
const V = 'budget-v2';
const SHELL = ['./', './manifest.json', '../icons/budget.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('budget-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put('./', c)); } return res; })
      .catch(() => caches.open(V).then(x => x.match('./')).then(m => m || Response.error())));
    return;
  }
  e.respondWith(caches.open(V).then(x => x.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok) x.put(r, res.clone()); return res; });
    if (m) { net.catch(() => {}); return m; }
    return net;
  })));
});
