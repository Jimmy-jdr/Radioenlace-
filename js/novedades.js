/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// novedades.js — Aviso de versión nueva (1.7.0).
// Cuando el service worker de una versión nueva se activa y encuentra la
// caché de una versión anterior, deja una marca con esa versión en la
// caché «radioenlace-novedades» (sw.js). Este módulo la lee al abrir la
// app (y cuando el service worker nuevo toma el control), muestra una
// sola vez qué ha cambiado desde entonces y borra la marca. Quien
// instala la app por primera vez no lo ve. No se guarda nada más ni se
// envía nada a ningún sitio.
// =====================================================================
import { VERSION } from './version.js';

export const NOVEDADES = [
  {
    version: '1.7.0',
    puntos: [
      'Radiolín, el asistente de la app: pregúntale cómo se usa o qué significa un resultado, un término o un aviso. Funciona sin conexión y tus preguntas no salen del dispositivo.',
      'Con «Llévame ahí» te lleva al apartado de la app del que habla.',
      'Respeta la vista básica y el modo ejercicio: explica conceptos, fórmulas y pasos, pero no da los resultados de tu enlace.',
      'Manual reimpreso con el anexo E (Radiolín) y la tabla de tolerancias de cada pregunta de los ejercicios.',
    ],
  },
];

const num = (v) => v.split('.').map(Number);
export const posterior = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };

/** Novedades de las versiones posteriores a «desde» (hasta la actual). */
export const novedadesDesde = (desde, actual = VERSION) => NOVEDADES.filter((n) => posterior(n.version, desde) && !posterior(n.version, actual));

function mostrar(lista) {
  const hoja = document.createElement('div');
  hoja.className = 'hoja novedades';
  hoja.id = 'novedades';
  const caja = document.createElement('div');
  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-labelledby', 'novedades-tit');
  const h = document.createElement('h3'); h.id = 'novedades-tit'; h.textContent = `Novedades de la versión ${VERSION}`;
  const ul = document.createElement('ul');
  for (const n of lista) for (const p of n.puntos) { const li = document.createElement('li'); li.textContent = p; ul.append(li); }
  const botones = document.createElement('div'); botones.className = 'botones-exportar';
  const cerrar = () => hoja.remove();
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'boton'; ok.textContent = 'Entendido'; ok.addEventListener('click', cerrar);
  botones.append(ok);
  if (window.radiolin && lista.some((n) => n.version === '1.7.0')) {
    const r = document.createElement('button'); r.type = 'button'; r.className = 'boton secundario'; r.textContent = 'Abrir Radiolín';
    r.addEventListener('click', () => { cerrar(); window.radiolin.abrir(); });
    botones.append(r);
  }
  caja.append(h, ul, botones);
  hoja.append(caja);
  hoja.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  hoja.addEventListener('click', (e) => { if (e.target === hoja) cerrar(); });
  document.body.append(hoja);
  ok.focus();
}

const CACHE = 'radioenlace-novedades', MARCA = './novedades-desde';
let mostrado = false;
async function revisar() {
  try {
    if (mostrado || !('caches' in window) || !(await caches.has(CACHE))) return;
    const c = await caches.open(CACHE);
    const r = await c.match(MARCA);
    if (!r) return;
    const desde = (await r.text()).trim();
    await c.delete(MARCA);
    const lista = novedadesDesde(desde);
    if (lista.length) { mostrado = true; setTimeout(() => mostrar(lista), 600); }   // tras el arranque de la app y de Radiolín
  } catch { /* sin caché: sin aviso */ }
}
revisar();
navigator.serviceWorker?.addEventListener('controllerchange', revisar);
