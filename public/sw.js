// Offline-Hülle: erst Netz, sonst Cache. Nach Änderungen an der Dateiliste V erhöhen.
const V = 'kochfeld-v10';
const FILES = ['./', 'css/app.css', 'js/app.js', 'js/ui.js', 'js/store.js', 'js/foods.js', 'js/foods-data.js', 'js/logic.js', 'js/kochbuch-data.js', 'js/config.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'fonts/fraunces-700.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // Supabase immer live
  const nav = e.request.mode === 'navigate';
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !r.redirected) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(nav ? './' : e.request, c))); } return r; })
    .catch(() => caches.match(nav ? './' : e.request).then(r => r || Response.error())));
});
