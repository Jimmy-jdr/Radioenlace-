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
