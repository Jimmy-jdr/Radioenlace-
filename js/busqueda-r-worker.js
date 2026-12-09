/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// busqueda-r-worker.js — Búsqueda automática de R en segundo plano (versión 1.7.8, R6)
// Recibe el contexto del enlace, el relieve ya descargado y las posiciones que le tocan; evalúa cada una con
// el mismo código que la página (busqueda-r.js) y envía los resultados por tandas. Se cancela terminando el worker.
// =====================================================================
import { evaluarCandidato } from './busqueda-r.js';
import { almacenDeMensaje } from './cobertura.js';

self.onmessage = (e) => {
  const { ctx, alm, candidatos, tanda = 8 } = e.data;
  try {
    const c = { ...ctx, alm: almacenDeMensaje(alm) };
    let lote = [];
    for (const x of candidatos) {
      lote.push({ i: x.i, r: evaluarCandidato(x, c) });
      if (lote.length >= tanda) { self.postMessage({ tipo: 'lote', lote }); lote = []; }
    }
    if (lote.length) self.postMessage({ tipo: 'lote', lote });
    self.postMessage({ tipo: 'fin' });
  } catch (err) {
    self.postMessage({ tipo: 'error', mensaje: err?.message || String(err) });
  }
};
