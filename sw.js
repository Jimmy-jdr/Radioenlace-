/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0: https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es */
// =====================================================================
// sw.js — Service worker: permite abrir la app sin conexión y guarda
// en caché las teselas del mapa ya consultadas.
// El relieve (IGN y Copernicus) lo guarda la propia app en la caché
// «radioenlace-relieve», que no depende de la versión y no se borra al
// actualizar (zonas guardadas para usar sin conexión).
// Al publicar una versión nueva, cambia el número de VERSION.
// =====================================================================
const VERSION = 'radioenlace-v1.8.9';
// Las dos últimas líneas de NUCLEO (1.6.3 a 1.7.0) son Radiolín, el asistente sin conexión (estilos, motor, interfaz, contexto,
// configuración, base, figura y arranque), y el aviso de novedades (novedades.js). La 1.7.2 añade objetivo.js, la 1.7.3 repetidor.js (motor del repetidor) la 1.7.4 antenas.js (ganancia de cada antena hacia el otro extremo, común al enlace A–B y a cada salto del repetidor) la 1.7.5 proyecto.js (proyecto en archivo) la 1.7.7 difraccion.js (difracción de uno o dos obstáculos, UIT-R P.526-16) y la 1.7.8 la búsqueda automática de R (busqueda-r.js, su worker y su interfaz).
const NUCLEO = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/app.js', './js/radio.js', './js/terreno.js', './js/obstaculos.js', './js/entrega.js', './js/modelos.js', './js/mapa.js',
  './js/perfil.js', './js/explicacion.js', './js/ejemplos.js', './js/informe.js', './js/fuentes.js',
  './js/utm.js', './js/planos.js', './js/veredicto.js', './js/itm.js', './js/version.js',
  './js/cobertura.js', './js/cobertura-worker.js', './js/cobertura-ui.js', './js/cobertura-exportar.js',
  './iconos/icono-192.png', './iconos/icono-512.png', './iconos/apple-touch-icon.png', './iconos/favicon-32.png',
  './iconos/icono-maskable-512.png',
  './js/ejercicios.js', './js/ejercicios-ui.js', './js/qr.js', './js/enlace.js',
  './js/catalogo-lineas.js', './js/lineas.js', './js/lineas-ui.js',
  './js/p676.js', './js/p838.js', './js/p530.js', './js/datos-uit.js', './js/disponibilidad.js', './js/disponibilidad-ui.js',
  './datos/uit-espana.json',
  './js/etsi.js', './js/capacidad.js', './js/capacidad-ui.js',
  './js/diagramas.js', './js/diagramas-norma.js', './js/apuntamiento.js', './js/diagramas-ui.js',
  './css/asistente.css', './js/asistente/motor.js', './js/asistente/interfaz.js', './js/asistente/contexto.js', './js/radiolin.config.js',
  './datos/radiolin.json', './iconos/radiolin.svg', './iconos/radiolin-icono.svg', './js/radiolin.js', './js/novedades.js',
  './js/objetivo.js', './js/repetidor.js', './js/antenas.js', './js/proyecto.js', './js/difraccion.js',
  './js/busqueda-r.js', './js/busqueda-r-worker.js', './js/busqueda-r-ui.js', './js/contador.js',
];
const TESELAS = `${VERSION}-teselas`;
const NOVEDADES = 'radioenlace-novedades';  // marca de actualización para el aviso de novedades (1.7.0)
const RELIEVE_APP = 'radioenlace-relieve';   // la gestiona js/terreno.js: se conserva entre versiones
const MAX_TESELAS = 600;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(NUCLEO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Si había una versión anterior, se deja su número en la caché de novedades (la lee js/novedades.js, 1.7.0)
  e.waitUntil(caches.keys().then(async (ks) => {
    const previas = ks.map((k) => k.match(/^radioenlace-v(\d+\.\d+\.\d+)/)?.[1]).filter((v) => v && `radioenlace-v${v}` !== VERSION);
    // Solo cachés propias (prefijo radioenlace-): el sitio jimmy-jdr.github.io lo comparten otras apps (1.8.9)
    await Promise.all(ks.filter((k) => k.startsWith('radioenlace-') && !k.startsWith(VERSION) && k !== RELIEVE_APP && k !== NOVEDADES).map((k) => caches.delete(k)));
    if (previas.length) {
      const num = (v) => v.split('.').reduce((s, x) => s * 1000 + Number(x), 0);
      const ultima = previas.sort((a, b) => num(b) - num(a))[0];
      await (await caches.open(NOVEDADES)).put('./novedades-desde', new Response(ultima));
    }
  }).then(() => self.clients.claim()));
});

async function recortar(nombre, max) {
  const c = await caches.open(nombre);
  const ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Estadísticas (GoatCounter): nunca se guardan en caché; sin conexión, simplemente no se cuentan
  if (/goatcounter\.com$|(^|\.)zgo\.at$/.test(url.hostname)) return;

  // Archivos de la propia app: primero la red (para recibir mejoras), si no, la caché
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r
      // El manual (1.5.1) no está en NUCLEO: se guarda al descargarlo; sin conexión y sin copia, aviso en vez de la página
      || (url.pathname.endsWith('.pdf') ? new Response('El manual se guarda para usarlo sin conexión la primera vez que se descarga con conexión.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } }) : caches.match('./index.html')))));
    return;
  }

  // Teselas de mapa: primero la caché
  if (/wmts|tile\.openstreetmap\.org/.test(url.href)) {
    e.respondWith(caches.open(TESELAS).then(async (c) => {
      const guardada = await c.match(req);
      if (guardada) return guardada;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); recortar(TESELAS, MAX_TESELAS); }
      return r;
    }));
    return;
  }

  // Relieve (IGN y Open-Meteo): pasa directamente; js/terreno.js lo guarda
  // en su propia caché persistente y lo usa sin conexión.
});
