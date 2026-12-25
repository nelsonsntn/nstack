// CONTRATO DO MÓDULO: service worker do Tatame: guarda o app para abrir sem internet.
// - só arquivos do próprio app (mesma origem, GET). Rede primeiro, guardado se cair. Mudou o app: suba VERSAO.
const VERSAO = 'tatame-4a40d0216858';
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-mascara-512.png',
  'js/app.js', 'js/base.js', 'js/cronometro.js', 'js/dia.js', 'js/explicacoes.js', 'js/explicar.js', 'js/livros.js', 'js/mapa.js', 'js/nucleo.js', 'js/treinos.js'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tatame-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(VERSAO).then((c) => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? Response.error())));
});
