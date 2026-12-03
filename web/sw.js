// Service worker E-hadir: cache app shell supaya app boleh dibuka tanpa internet.
const CACHE = 'ehadir-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/tokens.css', 'css/app.css', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/api.js', 'js/config.js', 'js/dates.js', 'js/router.js', 'js/ui.js', 'js/outbox.js', 'js/shell.js',
  'js/views/login.js', 'js/views/home.js', 'js/views/mark.js', 'js/views/done.js',
  'js/views/analisis-kehadiran.js', 'js/views/analisis-murid.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname.endsWith('supabase.co')) return; // data sentiasa dari rangkaian
  // Rangkaian dahulu untuk fail app (versi terkini), cache sebagai sandaran luar talian.
  // Rangkaian dahulu, tetapi jika talian lemah (>3 s) dan ada salinan cache, guna cache supaya app terbuka pantas.
  const net = fetch(e.request).then(res => {
    if (res.ok && (url.origin === location.origin || url.hostname.includes('esm.sh') || url.hostname.includes('fonts.g'))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy));
    }
    return res;
  });
  const fallback = () => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done) { done = true; resolve(r); } };
    const timer = setTimeout(() => caches.match(e.request).then(r => r && finish(r)), 3000);
    net.then(r => { clearTimeout(timer); finish(r); }).catch(() => { clearTimeout(timer); fallback().then(finish); });
  }));
});
