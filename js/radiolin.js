/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// radiolin.js — Arranque de Radiolín en Radioenlace PtP (1.7.0).
// Une la configuración con la interfaz común y cuenta en GoatCounter
// tres eventos SIN el texto de la pregunta (privacidad, principio 3):
//   radiolin-abierto       una vez por sesión del navegador
//   radiolin-sin-respuesta cada pregunta que no encuentra respuesta
//   radiolin-llevame       cada uso de «Llévame ahí»
// Solo se envía el nombre del evento (la ruta), como en el resto de la app.
// =====================================================================
import cfg from './radiolin.config.js';
import { iniciarAsistente } from './asistente/interfaz.js';

function contar(evento, titulo) {
  let intentos = 0;
  const enviar = () => {
    const gc = window.goatcounter;
    if (gc && typeof gc.count === 'function') {
      try { gc.count({ path: evento, title: titulo, event: true }); } catch { /* sin estadísticas */ }
      return true;
    }
    return false;
  };
  if (enviar()) return;
  const t = setInterval(() => { if (enviar() || ++intentos > 40) clearInterval(t); }, 250);
}

const radiolin = iniciarAsistente(cfg);
window.radiolin = radiolin;
const E = cfg.eventos;
radiolin.panel.addEventListener('asistente:abierto', () => {
  let ya = false;
  try { ya = sessionStorage.getItem(E.claveSesion) === '1'; sessionStorage.setItem(E.claveSesion, '1'); } catch { /* sin almacenamiento */ }
  if (!ya) contar(E.abierto, 'Radiolín abierto');
});
radiolin.panel.addEventListener('asistente:respuesta', (e) => { if (e.detail?.tipo === 'sin-respuesta') contar(E.sinRespuesta, 'Radiolín sin respuesta'); });
radiolin.panel.addEventListener('asistente:llevame', () => contar(E.llevame, 'Radiolín: «Llévame ahí»'));

// ---------------------------------------------------------------------
// Versión 1.8.5: la primera vez que se abre la app en este dispositivo, Radiolín se presenta solo, para que
// quien empieza sepa que tiene ayuda (idea del autor). Se guarda una marca propia en localStorage (no toca los
// datos de la app) en cuanto se presenta o cuando no hace falta:
//   · si al arrancar aparece el aviso de novedades, quien abre ya usaba la app (se actualizó): no se abre y se
//     marca como presentado (las novedades de la 1.8.5 ofrecen su propio botón «Abrir Radiolín»);
//   · en un ejercicio compartido (?g=), en modo ejercicio o con otra hoja abierta no se abre ni se marca: se
//     presentará la próxima vez que se abra la app de forma normal;
//   · sin almacenamiento (modo privado estricto) no se abre, para no repetirse en cada visita.
const PV = cfg.primeraVez;
const busquedaInicial = location.search;   // app.js la quita de la barra de direcciones al arrancar
function presentar() {
  let marca = null;
  try { marca = localStorage.getItem(PV.clave); } catch { return; }
  if (marca) return;
  const marcar = (v) => { try { localStorage.setItem(PV.clave, v); } catch { /* sin almacenamiento */ } };
  if (document.getElementById('novedades')) { marcar('actualizacion'); return; }
  const otraHoja = [...document.querySelectorAll('.hoja')].some((h) => !h.hidden && h.getClientRects().length);
  if (new URLSearchParams(busquedaInicial || location.search).has('g') || radiolin.contexto.estado().ejercicio || otraHoja || radiolin.abierto) return;
  marcar('presentado');
  radiolin.abrir({ auto: true });
  contar('radiolin-presentado', 'Radiolín: presentación de la primera vez');
}
if (PV) {
  const empezar = () => setTimeout(presentar, PV.espera);
  if (document.readyState === 'complete') empezar(); else addEventListener('load', empezar, { once: true });
}
