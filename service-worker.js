// Importa Workbox
importScripts('https://storage.googleapis.com/workbox-cdn/releases/5.1.2/workbox-sw.js');

const CACHE_NAME = "vyro-cache-v1";
const OFFLINE_PAGE = "offline.html";

// Arquivos para cache inicial
const urlsToCache = [
  './index.html',
  './manifest.json',
  './offline.html',
  './icons/icon-192.png',
  './icons/icon-512.png'
  // Adicione CSS e JS externos se houver
];

// SKIP_WAITING para atualizar SW imediatamente
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Evento de instalação
self.addEventListener('install', (event) => {
  console.log('🟢 Service Worker instalando...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return Promise.all(
          urlsToCache.map(url =>
            fetch(url)
              .then(resp => {
                if (!resp.ok) throw new Error(`${url} não pôde ser carregado`);
                return cache.put(url, resp);
              })
              .catch(err => console.warn('⚠️', err.message))
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

// Evento de ativação (limpa caches antigos)
self.addEventListener('activate', (event) => {
  console.log('🟢 Service Worker ativado');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
      )
    )
  );
  return self.clients.claim();
});

// Navigation preload
if (workbox.navigationPreload.isSupported()) {
  workbox.navigationPreload.enable();
}

// Evento de fetch
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        // Tenta preload
        const preloadResp = await event.preloadResponse;
        if (preloadResp) return preloadResp;

        // Tenta rede
        const networkResp = await fetch(event.request);
        return networkResp;
      } catch (err) {
        // Fallback offline
        const cache = await caches.open(CACHE_NAME);
        const cachedResp = await cache.match(OFFLINE_PAGE);
        return cachedResp;
      }
    })());
  } else {
    // Para arquivos estáticos (CSS, JS, imagens)
    event.respondWith(
      caches.match(event.request).then(resp => resp || fetch(event.request))
    );
  }
});
