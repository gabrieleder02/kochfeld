// Offline-Hülle: erst Netz, sonst Cache. Nach Änderungen an der Dateiliste V erhöhen.
const V = 'kochfeld-v23';
const FILES = ['./', 'css/app.css', 'js/bundle.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'fonts/sofia-sans.woff2', 'fonts/sofia-sans-condensed.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // Supabase immer live
  const nav = e.request.mode === 'navigate';
  if (nav && !/^\/(index\.html)?$/.test(new URL(e.request.url).pathname)) return; // Rezept- und Rechtsseiten dürfen die App-Hülle nicht überschreiben
  e.respondWith(fetch(e.request).then(async r => { if (!r.ok) return (await caches.match(nav ? './' : e.request)) || r; if (r.ok && !r.redirected) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(nav ? './' : e.request, c))); } return r; })
    .catch(() => caches.match(nav ? './' : e.request).then(r => r || Response.error())));
});
