// Funciona sem internet: guarda a app no aparelho.
// Muda VERSION a cada publicação: a app avisa que há uma versão nova.
const VERSION = '2026.12.16-27';
const CACHE = 'fortyplanner-' + VERSION;
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/db.js', 'js/diario.js', 'js/instagram.js', 'js/trabalho.js', 'js/xlsx.js', 'js/familia.js', 'js/saude.js', 'js/lock.js', 'js/inicio.js', 'js/update.js', 'js/sync.js', 'js/ig-extra.js', 'js/ig-meta.js', 'js/aspeto.js', 'js/calendario.js', 'js/foco.js', 'js/voz.js', 'js/livros.js', 'js/livros-extra.js', 'js/dinheiro.js', 'js/ecra.js', 'js/scan.js', 'js/eventos.js', 'js/sync-ui.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'VERSION' && e.source) e.source.postMessage({ version: VERSION });
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const same = new URL(e.request.url).origin === location.origin;
  if (!same) return; // pedidos à conta (Supabase) e ao tempo vão diretos à rede
  // Primeiro a rede (sempre a versão mais recente); sem internet, a cópia guardada.
  e.respondWith(fetch(e.request, same ? { cache: 'no-cache' } : undefined).then((res) => {
    if (res.ok && same) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// Tocar no aviso de aniversário abre a app na Família.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => 'focus' in c);
    if (open) { open.navigate(url).catch(() => {}); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});
