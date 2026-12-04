/* Service worker Kasih & Setia — supaya bisa dibaca offline */
const VERSION = 'ks-v5';
const CORE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
// Hanya aset ringan & tepercaya yang disimpan untuk offline (mencegah cache membengkak)
const RUNTIME_HOSTS = /^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (req, res) => caches.open(VERSION).then(c => c.put(req, res)).catch(() => {});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (same && /\/admin(\.html)?$/.test(url.pathname)) return;           // admin selalu langsung
  if (!same && !RUNTIME_HOSTS.test(url.hostname)) return;                // Supabase, YouTube, Drive, dll: langsung

  // Halaman: jaringan dulu, kalau offline pakai salinan terakhir
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { if (r.ok) put('index.html', r.clone()); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  // config.js & content.json: jaringan dulu
  if (same && /\/(config\.js|content\.json)$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(r => { if (r.ok) put(req, r.clone()); return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  // Ikon, font, pustaka QR: salinan dulu, diperbarui di latar belakang
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
