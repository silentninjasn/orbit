/* JobWire service worker: opens with no signal, and shows phone alerts. */
const V = 'jobwire-v2-4';
const SHELL = ['./', './manifest.json', '../icons/jobwire.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u =>
    c.add(new Request(u, u.startsWith('http') ? { mode: 'cors' } : {})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jobwire-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co')) return; // account data always comes live from the server
  if (r.mode === 'navigate' && u.origin === location.origin && u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) {
    // the app page: newest copy when online, saved copy when not
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put('./', c)); }
      return res;
    }).catch(() => caches.open(V).then(x => x.match('./')).then(m => m || Response.error())));
    return;
  }
  const mine = u.origin === location.origin || u.hostname === 'cdn.jsdelivr.net' || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (!mine) return;
  e.respondWith(caches.open(V).then(x => x.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') x.put(r, res.clone()); return res; });
    if (m) { net.catch(() => {}); return m; }
    return net;
  })));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'JobWire', body: e.data ? e.data.text() : '' }; }
  const jobs = [self.registration.showNotification(d.title || 'JobWire', {
    body: d.body || '', icon: '../icons/jobwire.png', badge: '../icons/jobwire.png', tag: d.id || undefined,
    data: { link: typeof d.link === 'string' && /^#[\w-]*$/.test(d.link) ? d.link : '' }
  })];
  if (d.unread && self.navigator.setAppBadge) jobs.push(self.navigator.setAppBadge(d.unread).catch(() => {}));
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '';
  const url = new URL('./' + link, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(x => x.url.startsWith(self.registration.scope));
    if (w) { w.postMessage({ go: link || '#alerts' }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
