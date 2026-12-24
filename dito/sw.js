// CONTRATO DO MÓDULO: service worker do app do celular (cache offline dos ARQUIVOS).
// - VERSAO : nome do cache; trocado pelo publicar.sh a cada publicação
// - ARQUIVOS : lista de arquivos guardados para abrir sem internet
// - eventos install/activate/fetch : pré-carrega, limpa caches velhos e serve do cache
// Guarda o app no celular para abrir sem internet. Mude a VERSAO a cada publicação (o publicar faz isso).
const VERSAO = 'dito-celular-7587cdbbf2f2';
const ARQUIVOS = ['./', 'index.html', 'estilo.css', 'manifest.webmanifest', 'icone.svg', 'icone-180.png', 'icone-192.png', 'icone-512.png',
  'icone-mascara-512.png', 'js/app.js', 'js/util.js', 'js/banco.js', 'js/gravador.js', 'js/gravar.js', 'js/pacote.js', 'js/envio.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('dito-celular-') && n !== VERSAO).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Só o próprio app passa por aqui; o envio para o computador (outro endereço) segue direto.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((salvo) => salvo || fetch(e.request)));
});
