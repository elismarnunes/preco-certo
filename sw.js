/* Guarda tudo no aparelho para funcionar sem internet */
var VERSAO = 'precocerto-v14';
var ARQUIVOS = [
  './', 'index.html', 'style.css', 'parser.js', 'app.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/tesseract/tesseract.min.js', 'vendor/tesseract/worker.min.js',
  'vendor/tesseract/core/tesseract-core-lstm.wasm.js', 'vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js',
  'vendor/tesseract/lang/por.traineddata.gz'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) {
    // cache: 'reload' busca sempre do servidor (evita pegar arquivo antigo guardado pelo navegador)
    return Promise.all(ARQUIVOS.map(function (u) { return fetch(new Request(u, { cache: 'reload' })).then(function (r) { if (!r.ok) throw new Error(u); return c.put(u, r); }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSAO; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (resp) {
      if (resp.ok && new URL(e.request.url).origin === location.origin) {
        var copia = resp.clone(); caches.open(VERSAO).then(function (c) { c.put(e.request, copia); });
      }
      return resp;
    });
  }));
});
