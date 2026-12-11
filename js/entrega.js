/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// entrega.js — Entrega del ejercicio aleatorio en PDF (versión 1.8.6)
// Idea del autor (11-12-2026): el alumno calcula a mano, escribe sus resultados en la app y descarga una hoja
// A4 para entregarla al profesor, que la corrige con el solucionario CSV. Decisiones del autor: la hoja lleva
// solo los valores del alumno (ni la solución ni la corrección ✓/✗ de la app) y la app no recalcula nada con
// ellos. Lleva un código de comprobación (SHA-256 de los datos de la entrega) para notar si alguien cambia
// una cifra del PDF a mano: el mismo ejercicio, alumno y respuestas dan siempre el mismo código.
// =====================================================================
import { Lienzo, documentoPDF, anchoExacto } from './planos.js';
import * as E from './ejercicios.js';
import { NOMBRE, VERSION, LICENCIA, REGISTRO } from './version.js';

// Caracteres que Helvetica (WinAnsi) no tiene: se escriben con letras (como en los planos)
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+' };
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', '₊': '+', 'ₑ': 'e', 'ₜ': 't', 'ᵢ': 'i' };
const GRIEGAS = { 'α': 'alfa', 'β': 'beta', 'γ': 'gamma', 'Δ': 'Delta', 'ε': 'epsilon', 'η': 'eta', 'θ': 'theta', 'λ': 'lambda', 'μ': 'µ', 'ν': 'nu',
  'π': 'pi', 'σ': 'sigma', 'Σ': 'Suma', 'φ': 'phi', 'ψ': 'psi', 'Ω': 'ohm', '≈': '~', '″': '"', ' ': ' ', ' ': ' ' };
export function textoPDF(t) {
  return String(t ?? '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, (m) => (m.length === 1 && '¹²³'.includes(m) ? m : `^${[...m].map((c) => SUP[c]).join('')}`))
    .replace(/[₀-₉₊ₑₜᵢ]/g, (c) => SUB[c])
    .replace(/[αβγΔεηθλμνπσΣφψΩ≈″  ]/g, (c) => GRIEGAS[c]);
}

// Respuesta tal como la escribió el alumno (las de sí/no, en palabras)
export function valorAlumno(p, v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (p.sino) return s === '1' ? 'Sí' : s === '0' ? 'No' : s;
  return s.slice(0, 20);
}

/** Código de comprobación: los 12 primeros dígitos hexadecimales del SHA-256 de la entrega, en grupos de 4. */
export async function codigoEntrega(g) {
  const preg = E.preguntasDe(g.n);
  const datos = ['radioenlace-entrega', 1, g.c, g.n, E.normalizarId(g.id), preg.map((p) => [p.clave, valorAlumno(p, g.resp?.[p.clave])])];
  const bytes = new TextEncoder().encode(JSON.stringify(datos));
  const h = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  const hex = [...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{4}/g).join('-');
}

export function nombreEntrega(g, fecha = new Date()) {
  const id = E.normalizarId(g.id).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'alumno';
  const d = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  return `entrega_${g.c}_nivel${g.n}_${id}_${d}.pdf`;
}

/**
 * Hoja de entrega (A4 vertical; una o más páginas).
 * @param g        ejercicio en curso (estado.generado: c, n, id, resp)
 * @param datos    datos del enunciado de ese alumno (generarDatos)
 * @param op       { fecha, codigo, cambiado } (cambiado: el alumno tocó datos del enunciado en la app)
 */
export function generarEntregaPDF(g, datos, { fecha = new Date(), codigo = '', cambiado = false } = {}) {
  const W = 210, H = 297, M = 16, ANCHO = W - 2 * M, PIE = H - 14;
  const hojas = [];
  let L, y;
  const k = 72 / 25.4;
  const mm = (t, tam, neg) => anchoExacto(textoPDF(t), tam, neg) / k;
  const partir = (t, tam, maxMm, neg = false) => {
    const out = []; let linea = '';
    for (const pal of textoPDF(t).split(/\s+/).filter(Boolean)) {
      const prueba = linea ? `${linea} ${pal}` : pal;
      if (linea && mm(prueba, tam, neg) > maxMm) { out.push(linea); linea = pal; } else linea = prueba;
    }
    if (linea) out.push(linea);
    return out.length ? out : [''];
  };
  const pie = () => {
    L.color(110, 120, 128, true).texto(M, PIE, `${NOMBRE} ${VERSION} · ${LICENCIA} · Safe Creative ${REGISTRO}`, 7)
      .texto(W - M, PIE, `Ejercicio ${g.c} · ${E.normalizarId(g.id)} · página ${hojas.length}`, 7, { alin: 'd' });
  };
  const nuevaHoja = () => {
    if (L) pie();
    L = new Lienzo(W, H); hojas.push(L); y = M + 4;
  };
  const sitio = (alto) => { if (y + alto > PIE - 8) { nuevaHoja(); return true; } return false; };
  const parrafo = (t, tam = 9.5, { neg = false, col = [20, 33, 42], sangria = 0, despues = 1.6 } = {}) => {
    const ls = partir(t, tam, ANCHO - sangria, neg), alto = tam * 0.42;
    for (const l of ls) { sitio(alto); y += alto; L.color(...col, true).texto(M + sangria, y, l, tam, { negrita: neg }); }
    y += despues;
  };
  const titulo = (t) => { sitio(12); y += 6; L.color(15, 110, 86, true).texto(M, y, textoPDF(t), 11, { negrita: true }); y += 2.5; };

  nuevaHoja();
  // Cabecera
  L.color(20, 33, 42, true).texto(M, y + 6, 'Entrega del ejercicio aleatorio', 16, { negrita: true });
  L.color(90, 100, 108, true).texto(M, y + 12, textoPDF(`${NOMBRE} · ${E.NIVELES[g.n].titulo}`), 9.5);
  y += 18;
  const fechaTxt = `${String(fecha.getDate()).padStart(2, '0')}/${String(fecha.getMonth() + 1).padStart(2, '0')}/${fecha.getFullYear()} ${String(fecha.getHours()).padStart(2, '0')}:${String(fecha.getMinutes()).padStart(2, '0')}`;
  const cab = [['Alumno (número de lista o identificador)', E.normalizarId(g.id)], ['Código del ejercicio', g.c], ['Nivel', String(g.n)],
    ['Fecha y hora de la descarga', fechaTxt], ['Versión de la app', `${NOMBRE} ${VERSION}`], ['Código de comprobación', codigo || '—']];
  L.color(200, 208, 214).grosor(0.25).rect(M, y, ANCHO, cab.length * 6 + 3);
  y += 1.5;
  for (const [c, v] of cab) {
    y += 6;
    L.color(90, 100, 108, true).texto(M + 3, y - 1.4, c, 9);
    L.color(20, 33, 42, true).texto(M + 70, y - 1.4, textoPDF(v), 10, { negrita: true });
  }
  y += 3;
  if (cambiado) parrafo('Aviso: el alumno cambió en la app algún dato del enunciado; sus resultados deben calcularse con los datos originales, que son los de abajo.', 8.5, { col: [176, 96, 0] });

  // Enunciado
  titulo('Enunciado');
  for (const parte of E.partesEnunciado(datos, g.n)) {
    if (typeof parte === 'string') { parrafo(parte); continue; }
    const { titulo: tt, cab: cb, filas } = parte.tabla;
    parrafo(tt);
    const colW = Math.min(22, (ANCHO - 48) / Math.max(1, filas.length));
    for (let j = 0; j < cb.length; j++) {
      sitio(5); y += 4.6;
      L.color(90, 100, 108, true).texto(M + 2, y, textoPDF(cb[j]), 8.5, { negrita: true });
      filas.forEach((fl, i) => L.color(20, 33, 42, true).texto(M + 48 + i * colW + colW - 1, y, textoPDF(fl[j]), 8.5, { alin: 'd' }));
    }
    y += 2;
  }

  // Resultados del alumno
  titulo('Resultados del alumno');
  parrafo('Valores escritos por el alumno en la app, tal como los escribió. La hoja no lleva la solución ni la corrección de la app.', 8.5, { col: [90, 100, 108] });
  const preg = E.preguntasDe(g.n);
  const cx = [M, M + 9, M + 120, M + 154];   // nº, magnitud, valor (a la derecha), unidad
  const filaCab = () => {
    sitio(8); y += 5;
    L.color(232, 238, 241, true).rect(M, y - 4, ANCHO, 6, 'f');
    L.color(20, 33, 42, true).texto(cx[0] + 1, y, 'Nº', 8.5, { negrita: true }).texto(cx[1], y, 'Magnitud', 8.5, { negrita: true })
      .texto(cx[2] + 30, y, 'Resultado del alumno', 8.5, { negrita: true, alin: 'd' }).texto(cx[3], y, 'Unidad', 8.5, { negrita: true });
    y += 2;
  };
  filaCab();
  let sinContestar = 0;
  preg.forEach((p, i) => {
    const ls = partir(p.texto, 9, 108), alto = ls.length * 4 + 2.4;
    if (sitio(alto)) filaCab();
    const v = valorAlumno(p, g.resp?.[p.clave]);
    if (!v) sinContestar++;
    const y0 = y + 4;
    L.color(20, 33, 42, true).texto(cx[0] + 1, y0, String(i + 1), 9);
    ls.forEach((l, j) => L.texto(cx[1], y0 + j * 4, l, 9));
    if (v) L.color(20, 33, 42, true).texto(cx[2] + 30, y0, textoPDF(v), 10, { negrita: true, alin: 'd' });
    else L.color(150, 158, 164, true).texto(cx[2] + 30, y0, 'sin contestar', 9, { alin: 'd' });
    L.color(20, 33, 42, true).texto(cx[3], y0, textoPDF(p.sino ? '' : p.unidad || ''), 9);
    y += alto;
    L.color(220, 226, 230).grosor(0.2).linea(M, y, W - M, y);
  });
  y += 2;
  parrafo(`${preg.length - sinContestar} de ${preg.length} resultados contestados.`, 8.5, { col: [90, 100, 108] });

  // Recuadro del profesor
  sitio(46);
  y += 6;
  L.color(20, 33, 42).grosor(0.35).rect(M, y, ANCHO, 38);
  L.color(20, 33, 42, true).texto(M + 3, y + 6, 'Para el profesor', 10, { negrita: true })
    .texto(M + 3, y + 13, 'Calificación: ____________', 9.5).texto(M + 3, y + 21, 'Observaciones:', 9.5);
  y += 40;
  parrafo('Para corregir, compara cada valor con la fila del alumno en el solucionario CSV del ejercicio (mismo código y nivel). El código de comprobación cambia si se modifica una cifra: para comprobarlo, abre el ejercicio con el mismo identificador, escribe los mismos valores y vuelve a descargar la entrega.', 7.5, { col: [110, 120, 128] });
  pie();
  return documentoPDF(hojas, `Entrega · ejercicio ${g.c} · nivel ${g.n} · ${E.normalizarId(g.id)}`);
}
