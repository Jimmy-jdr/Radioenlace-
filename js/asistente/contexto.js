/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// asistente/contexto.js — Lo que el asistente sabe de la app en cada
// momento, leído del DOM sin tocar el código de la app (común a los
// asistentes; los selectores van en la configuración de cada app):
//   · pestaña activa y los id de lo que contiene (para preferir las
//     respuestas que llevan a esa pestaña);
//   · vista básica y modo ejercicio (también cuando la app se abre
//     desde un enlace o un QR con «vista=basica» o un ejercicio);
//   · los últimos avisos que la app ha MOSTRADO (solo los visibles:
//     nunca lo que el modo ejercicio oculta). Se guardan en memoria,
//     como mucho 8 y durante 10 minutos; no salen del dispositivo.
// No lee ningún resultado numérico del enlace.
// =====================================================================
const MAX_AVISOS = 8;
const VIDA_AVISO = 10 * 60 * 1000;

/** ¿Lo ve el usuario ahora mismo? (ni oculto por la app ni por el modo ejercicio) */
export function seVe(el) {
  if (!el?.isConnected || !el.getClientRects().length) return false;
  if (el.closest('[hidden], .oculta, [aria-hidden="true"]')) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
}

export function crearContexto(cfg) {
  const C = cfg.contexto ?? {};
  const vistas = cfg.vistas ?? [];
  const avisos = [];                 // { texto, t } del más antiguo al más reciente
  const vistos = new Map();          // elemento → último texto visto (para no repetir)

  const pestana = () => vistas.find((v) => document.getElementById(`t-${v}`)?.getAttribute('aria-selected') === 'true') ?? vistas[0];

  /** Estado para el motor: vista, modo ejercicio, pestaña y destinos de esa pestaña. */
  function estado() {
    const p = pestana();
    const panel = document.getElementById(`v-${p}`);
    const destinos = new Set([p]);
    if (panel) for (const el of panel.querySelectorAll('[id]')) destinos.add(el.id);
    return {
      vista: document.body.classList.contains(C.claseBasica ?? 'basica') ? 'basica' : 'completa',
      ejercicio: !!document.querySelector(C.selectorEjercicio ?? '#app.ejercicio'),
      pestana: p,
      destinos,
    };
  }

  // ---------------------------------------------------------- Avisos mostrados
  function revisar() {
    pendiente = 0;
    const ahora = Date.now();
    for (const el of document.querySelectorAll((C.avisos ?? []).join(','))) {
      if (el.closest(C.excluir ?? '.rl-panel')) continue;
      const texto = seVe(el) ? el.textContent.replace(/\s+/g, ' ').trim() : '';
      if (texto && vistos.get(el) !== texto) {
        const i = avisos.findIndex((a) => a.texto === texto);
        if (i >= 0) avisos.splice(i, 1);
        avisos.push({ texto, t: ahora });
        if (avisos.length > MAX_AVISOS) avisos.shift();
      }
      vistos.set(el, texto);
    }
  }
  let pendiente = 0;
  const pedir = () => { if (!pendiente) pendiente = setTimeout(revisar, 120); };
  const obs = new MutationObserver(pedir);
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'aria-invalid'] });
  revisar();

  /**
   * El aviso más reciente que el motor sabe explicar (en los últimos 10 minutos).
   * Devuelve la explicación de la base, nunca el texto del aviso.
   */
  function ultimoAviso(motor, ctx = estado()) {
    revisar();
    const limite = Date.now() - VIDA_AVISO;
    for (let i = avisos.length - 1; i >= 0; i--) {
      const a = avisos[i];
      if (a.t < limite) break;
      // Un mismo elemento puede juntar varios avisos: se prueba el texto entero y cada frase
      const trozos = [a.texto, ...(a.texto.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim())];   // sin lookbehind: Safari antiguo
      for (const t of trozos) { const r = motor.explicarAviso(t, ctx); if (r) return r; }
    }
    return null;
  }

  return { estado, pestana, ultimoAviso, olvidar: () => { avisos.length = 0; }, get avisos() { return avisos.length; } };
}
