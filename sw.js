// Guarda o app no aparelho para abrir sem internet. Os vídeos sempre vêm do YouTube.
// VERSAO e ARQUIVOS são escritos por `npm run versao`: rode antes de publicar.
const VERSAO = 'treino-3854a01c937b';
const ARQUIVOS = ["./","app.js","comum.js","estilo.css","fonte/archivo.woff2","icones/icone-180.png","icones/icone-192.png","icones/icone-512.png","index.html","manifest.webmanifest","plano.js","registro.js","telas.js","timer.js","treinos.json"];

self.addEventListener('install', ev => ev.waitUntil((async () => {
  const c = await caches.open(VERSAO);
  await c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('treino-') && n !== VERSAO) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener('fetch', ev => {
  if (ev.request.method !== 'GET' || new URL(ev.request.url).origin !== location.origin) return;
  ev.respondWith((async () => await (await caches.open(VERSAO)).match(ev.request, { ignoreSearch: true }) ?? fetch(ev.request))());
});
