/* Radioenlace PtP, página de mudanza — © 2026-2027 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0 */
// Sustituye al service worker de la app en la dirección antigua: borra solo sus copias sin conexión y las teselas del
// mapa (radioenlace-v…) y se retira. No toca los datos, el relieve guardado ni las cachés de otras apps del dominio.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => /^radioenlace-v\d/.test(k)).map((k) => caches.delete(k))))
  .then(() => self.registration.unregister())));
