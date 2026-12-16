// Service worker mínimo: permite instalar la app en el celular.
// No guarda datos offline (la caja siempre tiene que ser la real, del servidor).
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
