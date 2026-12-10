/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// contador.js — Estadísticas anónimas con GoatCounter sin cargar código ajeno (versión 1.8.2).
// Hasta la 1.8.1 se cargaba count.js desde gc.zgo.at, el único código de terceros de la app.
// Ahora la app envía ella misma la petición «píxel» del punto /count de GoatCounter
// (https://www.goatcounter.com/help/pixel): una imagen de 1×1 con estos parámetros:
//   p  ruta (solo location.pathname: nunca la consulta, para que no salgan los ?g= ni los ?e=)
//      o, en un evento, su nombre
//   t  título            e  true en los eventos           r  procedencia (solo en la visita)
//   s  pantalla «ancho,alto,escala»                     rnd  número al azar (evita la caché)
// Sin cookies y sin almacenamiento, como antes. No cuenta en local (localhost, 127.x, *.localhost,
// *.local, *.test, file:) ni con navegadores automatizados (navigator.webdriver), y nada si la
// página se está precargando.
// Mantiene la interfaz que usan app.js y radiolin.js: window.goatcounter.count({ path, title, event }).
// Si window.goatcounter.count ya existe (las pruebas lo simulan), se respeta y solo se cuenta la visita.
// =====================================================================
export const DESTINO = 'https://radioenlace.goatcounter.com/count';

export function esLocal(loc) {
  return loc.protocol === 'file:' || /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\]|.*\.(localhost|local|test))$/i.test(loc.hostname);
}

// URL de la petición para una visita (sin argumentos) o un evento ({ path, title, event: true })
export function urlConteo(o, entorno) {
  const { location: loc, document: doc, screen: pan, devicePixelRatio: escala } = entorno;
  const ev = !!(o && o.event);
  const q = new URLSearchParams();
  q.set('p', ev ? String(o.path || '') : loc.pathname);
  q.set('t', String((o && o.title) ?? doc.title ?? ''));
  if (ev) q.set('e', 'true');
  else if (doc.referrer) {
    try { if (new URL(doc.referrer).host !== loc.host) q.set('r', doc.referrer); } catch { /* sin procedencia */ }
  }
  if (pan) q.set('s', `${pan.width},${pan.height},${escala || 1}`);
  q.set('rnd', Math.random().toString(36).slice(2, 8));
  return `${DESTINO}?${q}`;
}

export function enviar(o, entorno = globalThis) {
  if (esLocal(entorno.location) || entorno.navigator?.webdriver) return null;
  if (entorno.document?.visibilityState === 'prerender') return null;
  if (o && o.event && !o.path) return null;
  const url = urlConteo(o, entorno);
  try { const im = new entorno.Image(); im.src = url; } catch { return null; }
  return url;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const gc = window.goatcounter = window.goatcounter || {};
  gc.path = () => location.pathname;
  if (typeof gc.count !== 'function') gc.count = (o) => enviar(o);
  try { gc.count(); } catch { /* sin estadísticas */ }
}
