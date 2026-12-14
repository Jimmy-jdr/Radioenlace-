/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0: https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es */
// =====================================================================
// entrega.js — Entrega del ejercicio en PDF (1.8.6; 1.8.7: logotipo, una hoja, todo en negro y cobertura)
// Idea del autor (11-12-2026): el alumno calcula a mano, escribe sus resultados en la app y descarga una hoja
// A4 para entregarla al profesor, que la corrige con el solucionario CSV. Decisiones del autor: la hoja lleva
// solo los valores del alumno (ni la solución ni la corrección ✓/✗ de la app) y la app no recalcula nada con
// ellos. Lleva un código de comprobación (SHA-256 de los datos de la entrega) para notar si alguien cambia
// una cifra del PDF a mano: el mismo ejercicio, alumno y respuestas dan siempre el mismo código.
// 1.8.7 (peticiones del autor, 11-12-2026): logotipo de la app en color como encabezado (dibujado con trazos,
// dentro del cuadrado oscuro del icono); todo el texto y todas las líneas en negro, sin fondos de color (las
// diferencias, solo con negrita y tamaño); una sola hoja: el recuadro del profesor y su nota se reservan juntos
// y, si no cabe, se reducen la letra y los espacios por pasos hasta 8 pt en el cuerpo antes de pasar de hoja.
// También la entrega del ejercicio con el mapa de cobertura (petición del autor, 13-12-2026).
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

async function resumen(datos) {
  const bytes = new TextEncoder().encode(JSON.stringify(datos));
  const h = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  const hex = [...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{4}/g).join('-');
}

/** Código de comprobación: los 12 primeros dígitos hexadecimales del SHA-256 de la entrega, en grupos de 4.
 *  Sin cambios desde la 1.8.6: las entregas descargadas con la 1.8.6 se comprueban igual. */
export async function codigoEntrega(g) {
  const preg = E.preguntasDe(g.n);
  return resumen(['radioenlace-entrega', 1, g.c, g.n, E.normalizarId(g.id), preg.map((p) => [p.clave, valorAlumno(p, g.resp?.[p.clave])])]);
}

const idArchivo = (id) => E.normalizarId(id).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'alumno';
const fechaArchivo = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
export function nombreEntrega(g, fecha = new Date()) {
  return `entrega_${g.c}_nivel${g.n}_${idArchivo(g.id)}_${fechaArchivo(fecha)}.pdf`;
}

// ---------------------------------------------------------------------
// Ejercicio con el mapa de cobertura (1.8.7)
// ---------------------------------------------------------------------
/** Respuesta del alumno en un punto, en palabras (como en el desplegable de la app). */
export function respuestaCob(v) {
  const s = String(v ?? '').trim();
  if (s === '') return '';
  return E.OPCIONES_COB.find((o) => String(o.v) === s)?.texto ?? '';
}
const coord = (x) => (+x).toFixed(5);

/** Código de comprobación de la entrega de cobertura: el ejercicio, el alumno, cada punto (con sus coordenadas)
 *  y la respuesta. Lleva otra etiqueta que la de los niveles, así que nunca coincide con una de ellas. */
export async function codigoEntregaCob(e, pts) {
  return resumen(['radioenlace-entrega-cobertura', 1, e.c, e.modo, E.normalizarId(e.id ?? ''),
    pts.map((p) => [`P${p.k + 1}`, coord(p.lat), coord(p.lon), respuestaCob(e.resp?.[p.k])])]);
}
export function nombreEntregaCob(e, fecha = new Date()) {
  return `entrega_${e.c}_cobertura_${idArchivo(e.id ?? '')}_${fechaArchivo(fecha)}.pdf`;
}

// ---------------------------------------------------------------------
// Logotipo (el de la cabecera de la app, viewBox 48 × 48) dentro del cuadrado oscuro del icono
// ---------------------------------------------------------------------
const LOGO = { fondo: [13, 17, 47], arco: [159, 247, 230], curva: [46, 224, 207], recta: [158, 200, 255], monte: [255, 90, 60] };
const MONTES = [[2, 36], [7, 29], [11, 29], [17.5, 33.5], [24, 26.5], [25.5, 27.8], [29.5, 23.5], [36, 31.5], [40, 29], [42.5, 29], [46.5, 36], [32, 36], [24.3, 30.7], [19.5, 36]];
export function dibujarLogo(L, x, y, lado) {
  const s = lado / 48, P = (u, v) => [x + u * s, y + v * s];
  const r = lado * 0.2, n = 8, esquinas = [[x + lado - r, y + r, -90], [x + lado - r, y + lado - r, 0], [x + r, y + lado - r, 90], [x + r, y + r, 180]];
  const cuadro = [];
  for (const [cx, cy, a0] of esquinas) for (let i = 0; i <= n; i++) { const a = ((a0 + (90 * i) / n) * Math.PI) / 180; cuadro.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  L.ops.push('% logotipo');
  L.color(...LOGO.fondo, true).ruta(cuadro, true, 'f');
  // Arco superior: media elipse de centro (24, 22), semiejes 16 y 9,5 (de (8, 22) a (40, 22) por arriba)
  const arco = [];
  for (let i = 0; i <= 40; i++) { const t = Math.PI - (Math.PI * i) / 40; arco.push(P(24 + 16 * Math.cos(t), 22 - 9.5 * Math.sin(t))); }
  L.ops.push('1 J');
  L.color(...LOGO.arco).grosor(3.4 * s).ruta(arco);
  L.ops.push('0 J');
  // Curva inferior: cuadrática (8, 22) – (24, 37) – (40, 22)
  const curva = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30, u = 1 - t; curva.push(P(u * u * 8 + 2 * u * t * 24 + t * t * 40, u * u * 22 + 2 * u * t * 37 + t * t * 22)); }
  L.color(...LOGO.curva).grosor(1.8 * s).ruta(curva);
  L.color(...LOGO.recta).grosor(0.7 * s).ruta([P(8, 22), P(40, 22)]);
  L.color(...LOGO.monte, true).rect(x + 7.2 * s, y + 23 * s, 1.6 * s, 6 * s, 'f').rect(x + 39.2 * s, y + 23 * s, 1.6 * s, 6 * s, 'f')
    .ruta(MONTES.map(([u, v]) => P(u, v)), true, 'f');
  L.color(...LOGO.arco, true).circulo(...P(8, 22), 2.6 * s, 'f').circulo(...P(40, 22), 2.6 * s, 'f');
  L.ops.push('% fin del logotipo');
  return L;
}

// ---------------------------------------------------------------------
// Maquetación común (A4 vertical, todo en negro)
// ---------------------------------------------------------------------
const W = 210, H = 297, M = 16, ANCHO = W - 2 * M, PIE = H - 14;
const K = 72 / 25.4;
// [letra, espacios]: primero se reducen las dos; con el cuerpo (9,5 pt) ya en 8 pt, solo los espacios
export const ESCALAS = [[1, 1], [0.96, 0.96], [0.92, 0.92], [0.88, 0.88], [0.8421, 0.84], [0.8421, 0.74], [0.8421, 0.64]];

class Hoja {
  constructor([s, se], pieDcha) { this.s = s; this.se = se; this.pieDcha = pieDcha; this.hojas = []; this.nueva(); }
  t(base, min = 7) { return Math.max(min, +(base * this.s).toFixed(2)); }        // tamaño de letra
  e(mm) { return mm * this.se; }                                                    // espacio
  negro() { this.L.color(0, 0, 0, true).color(0, 0, 0); return this; }
  mm(t, tam, neg) { return anchoExacto(textoPDF(t), tam, neg) / K; }
  partir(t, tam, maxMm, neg = false) {
    const out = []; let linea = '';
    for (const pal of textoPDF(t).split(/\s+/).filter(Boolean)) {
      const prueba = linea ? `${linea} ${pal}` : pal;
      if (linea && this.mm(prueba, tam, neg) > maxMm) { out.push(linea); linea = pal; } else linea = prueba;
    }
    if (linea) out.push(linea);
    return out.length ? out : [''];
  }
  pie() {
    this.negro().L.texto(M, PIE, textoPDF(`${NOMBRE} ${VERSION} · ${LICENCIA} · Safe Creative ${REGISTRO}`), 7)
      .texto(W - M, PIE, textoPDF(`${this.pieDcha} · página ${this.hojas.length}`), 7, { alin: 'd' });
  }
  nueva() {
    if (this.L) this.pie();
    this.L = new Lienzo(W, H); this.hojas.push(this.L); this.y = M + 2;
    this.negro();
  }
  sitio(alto) { if (this.y + alto > PIE - 6) { this.nueva(); return true; } return false; }
  parrafo(t, base = 9.5, { neg = false, sangria = 0, despues = 1.6, min = 8 } = {}) {
    const tam = this.t(base, min), ls = this.partir(t, tam, ANCHO - sangria, neg), alto = tam * 0.42;
    for (const l of ls) { this.sitio(alto); this.y += alto; this.L.texto(M + sangria, this.y, l, tam, { negrita: neg }); }
    this.y += this.e(despues);
  }
  titulo(t) { this.sitio(this.e(12)); this.y += this.e(5.5); this.L.texto(M, this.y, textoPDF(t), this.t(11, 9), { negrita: true }); this.y += this.e(2.2); }
  // Cabecera: logotipo, título, subtítulo y cuadro de datos
  cabecera(titulo, subtitulo, filas) {
    const lado = 17;
    dibujarLogo(this.L, M, this.y, lado);
    this.negro();
    this.L.texto(M + lado + 5, this.y + 7.5, textoPDF(titulo), this.t(16, 13), { negrita: true })
      .texto(M + lado + 5, this.y + 13.5, textoPDF(subtitulo), this.t(9.5, 8));
    this.y += lado + this.e(4);
    const fila = Math.max(4.4, this.e(5.6)), te = this.t(9, 8), tv = this.t(10, 8.5);
    // Dos columnas (3 + 3 filas) si los valores de la izquierda caben; si no (identificador largo), una sola
    const mitad = Math.ceil(filas.length / 2), X = [[M + 3, M + 58], [M + 93, M + 135]];
    const dos = filas.every(([, v], i) => this.mm(v, tv, true) <= (i < mitad ? X[1][0] - X[0][1] - 3 : W - M - X[1][1] - 2));
    const n = dos ? mitad : filas.length;
    this.L.grosor(0.25).rect(M, this.y, ANCHO, n * fila + this.e(3));
    if (dos) this.L.grosor(0.15).linea(M + 90, this.y + 1, M + 90, this.y + n * fila + this.e(3) - 1);
    const y0 = this.y + this.e(1.5);
    filas.forEach(([c, v], i) => {
      const col = dos && i >= mitad ? 1 : 0, yi = y0 + ((dos ? i % mitad : i) + 1) * fila - 1.4;
      const [xe, xv] = dos ? X[col] : [M + 3, M + 72];
      this.L.texto(xe, yi, textoPDF(c), te).texto(xv, yi, textoPDF(v), tv, { negrita: true });
    });
    this.y = y0 + n * fila + this.e(3);
  }
  // Recuadro del profesor y su nota, reservados juntos (fallo de la 1.8.6: la última línea de la nota saltaba de hoja)
  profesor(nota) {
    const tam = this.t(7.5, 7), ls = this.partir(nota, tam, ANCHO), caja = Math.max(25, this.e(36));
    const alto = this.e(5) + caja + this.e(3) + ls.length * tam * 0.42;
    this.sitio(alto);
    this.y += this.e(5);
    this.L.grosor(0.35).rect(M, this.y, ANCHO, caja);
    this.L.texto(M + 3, this.y + 6, 'Para el profesor', this.t(10, 9), { negrita: true })
      .texto(M + 3, this.y + 13, 'Calificación: ____________', this.t(9.5, 8.5)).texto(M + 3, this.y + 21, 'Observaciones:', this.t(9.5, 8.5));
    this.y += caja + this.e(3);
    for (const l of ls) { this.y += tam * 0.42; this.L.texto(M, this.y, l, tam); }
  }
  // Tabla con cabecera repetida en cada hoja. cols: [{ x, tit, alin, ancho (solo la que parte líneas) }]
  tabla(cols, filas) {
    const tc = this.t(8.5, 8), tf = this.t(9, 8), alto1 = tf * 0.42 + 0.8;
    const cab = () => {
      this.sitio(this.e(8)); this.y += this.e(5);
      this.L.grosor(0.3).linea(M, this.y - this.e(4), W - M, this.y - this.e(4));
      for (const c of cols) this.L.texto(c.x, this.y, textoPDF(c.tit), tc, { negrita: true, alin: c.alin || 'i' });
      this.y += this.e(1.5);
      this.L.grosor(0.3).linea(M, this.y, W - M, this.y);
    };
    cab();
    for (const fila of filas) {
      const partes = cols.map((c, j) => (c.ancho ? this.partir(fila[j].t, tf, c.ancho) : [textoPDF(fila[j].t)]));
      const n = Math.max(...partes.map((p) => p.length)), alto = n * alto1 + this.e(2.4);
      if (this.sitio(alto)) cab();
      const y0 = this.y + this.e(1.2) + tf * 0.42;
      cols.forEach((c, j) => partes[j].forEach((l, i) => this.L.texto(c.x, y0 + i * alto1, l, fila[j].neg ? this.t(10, 8.5) : tf, { negrita: !!fila[j].neg, alin: c.alin || 'i' })));
      this.y += alto;
      this.L.grosor(0.15).linea(M, this.y, W - M, this.y);
    }
    this.y += this.e(2);
  }
  documento(titulo) { this.pie(); return documentoPDF(this.hojas, titulo); }
}

// Prueba las escalas de mayor a menor y se queda con la primera que cabe en una hoja; si ninguna cabe, la menor.
function maquetar(componer, pieDcha, titulo) {
  let h;
  for (const s of ESCALAS) {
    h = new Hoja(s, pieDcha);
    componer(h);
    if (h.hojas.length === 1) break;
  }
  return h.documento(titulo);
}

const fechaHora = (f) => `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}/${f.getFullYear()} ${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`;
const NOTA_CODIGO = 'El código de comprobación cambia si se modifica una cifra: para comprobarlo, abre el ejercicio con el mismo identificador, escribe las mismas respuestas y vuelve a descargar la entrega.';

/**
 * Hoja de entrega del ejercicio aleatorio (A4 vertical; una hoja salvo enunciados muy largos).
 * @param g        ejercicio en curso (estado.generado: c, n, id, resp)
 * @param datos    datos del enunciado de ese alumno (generarDatos)
 * @param op       { fecha, codigo, cambiado } (cambiado: el alumno tocó datos del enunciado en la app)
 */
export function generarEntregaPDF(g, datos, { fecha = new Date(), codigo = '', cambiado = false } = {}) {
  const preg = E.preguntasDe(g.n);
  const componer = (h) => {
    h.cabecera('Entrega del ejercicio aleatorio', `${NOMBRE} · ${E.NIVELES[g.n].titulo}`, [
      ['Alumno (n.º de lista o identificador)', E.normalizarId(g.id)], ['Código del ejercicio', g.c], ['Nivel', String(g.n)],
      ['Descargada el', fechaHora(fecha)], ['Versión de la app', `${NOMBRE} ${VERSION}`], ['Código de comprobación', codigo || '—']]);
    if (cambiado) h.parrafo('Aviso: el alumno cambió en la app algún dato del enunciado; sus resultados deben calcularse con los datos originales, que son los de abajo.', 8.5, { neg: true });

    h.titulo('Enunciado');
    for (const parte of E.partesEnunciado(datos, g.n)) {
      if (typeof parte === 'string') { h.parrafo(parte); continue; }
      const { titulo: tt, cab: cb, filas } = parte.tabla;
      h.parrafo(tt);
      const colW = Math.min(22, (ANCHO - 48) / Math.max(1, filas.length)), tam = h.t(8.5, 8);
      for (let j = 0; j < cb.length; j++) {
        h.sitio(h.e(4.6)); h.y += h.e(4.4);
        h.L.texto(M + 2, h.y, textoPDF(cb[j]), tam, { negrita: true });
        filas.forEach((fl, i) => h.L.texto(M + 48 + i * colW + colW - 1, h.y, textoPDF(fl[j]), tam, { alin: 'd' }));
      }
      h.y += h.e(2);
    }

    h.titulo('Resultados del alumno');
    h.parrafo('Valores escritos por el alumno en la app, tal como los escribió. La hoja no lleva la solución ni la corrección de la app.', 8.5);
    let sinContestar = 0;
    const filas = preg.map((p, i) => {
      const v = valorAlumno(p, g.resp?.[p.clave]);
      if (!v) sinContestar++;
      return [{ t: String(i + 1) }, { t: p.texto }, v ? { t: v, neg: true } : { t: 'sin contestar' }, { t: p.sino ? '' : p.unidad || '' }];
    });
    h.tabla([{ x: M + 1, tit: 'Nº' }, { x: M + 9, tit: 'Magnitud', ancho: 108 }, { x: M + 150, tit: 'Resultado del alumno', alin: 'd' }, { x: M + 154, tit: 'Unidad' }], filas);
    h.parrafo(`${preg.length - sinContestar} de ${preg.length} resultados contestados.`, 8.5);
    h.profesor(`Para corregir, compara cada valor con la fila del alumno en el solucionario CSV del ejercicio (mismo código y nivel). ${NOTA_CODIGO}`);
  };
  return maquetar(componer, `Ejercicio ${g.c} · ${E.normalizarId(g.id)}`, `Entrega · ejercicio ${g.c} · nivel ${g.n} · ${E.normalizarId(g.id)}`);
}

const num = (x, d) => (Number.isFinite(+x) ? (+x).toFixed(d).replace('.', ',') : '—');
/** Datos del mapa que se calculó (los del ejercicio), en líneas «campo: valor». */
export function datosMapaCob(params, nombreModelo = '') {
  const rx = params.rx || {};
  return [
    ['Emisor A', `${num(params.a.lat, 5)}°, ${num(params.a.lon, 5)}° · antena a ${num(params.hA, 1)} m del suelo`],
    ['Frecuencia', `${num(params.fMHz, 1)} MHz`],
    ['Transmisor', `${num(params.ptxDbm, 1)} dBm · ganancia de la antena ${num(params.gtx, 1)} dBi · pérdidas ${num(params.ltx, 1)} dB`],
    ['Receptor', `antena a ${num(rx.h, 1)} m · ganancia ${num(rx.g, 1)} dBi · pérdidas ${num(rx.l, 1)} dB`],
    ['Sensibilidad del receptor', `${num(params.sens, 1)} dBm`],
    ['Radio del mapa', `${num(params.radioKm, 1)} km`],
    ['Modelo de propagación', `${nombreModelo || params.modelo || '—'}${params.terreno === 'plano' ? ' · tierra plana (sin relieve)' : ''}`],
  ];
}

/**
 * Hoja de entrega del ejercicio con el mapa de cobertura.
 * @param e    ejercicio (estado.ejcob: c, modo, n, fijos, id, resp)
 * @param pts  puntos del alumno [{ k, lat, lon, dKm }]
 * @param op   { fecha, codigo, params (los del mapa calculado), nombreModelo }
 */
export function generarEntregaCobPDF(e, pts, { fecha = new Date(), codigo = '', params = null, nombreModelo = '' } = {}) {
  const lectura = e.modo === 'lectura', id = E.normalizarId(e.id ?? '') || '—';
  const componer = (h) => {
    h.cabecera('Entrega del ejercicio de cobertura', `${NOMBRE} · ${lectura ? 'lectura del mapa de cobertura' : 'predicción con el perfil del terreno'}`, [
      ['Alumno (n.º de lista o identificador)', id], ['Código del ejercicio', e.c],
      ['Puntos', `${pts.length} (${e.fijos ? 'iguales para todos' : 'propios'})`],
      ['Descargada el', fechaHora(fecha)], ['Versión de la app', `${NOMBRE} ${VERSION}`], ['Código de comprobación', codigo || '—']]);

    h.titulo('Enunciado');
    h.parrafo(lectura
      ? '¿Llega la señal de A a cada punto? Mira los colores del mapa de cobertura (la leyenda indica el margen sobre la sensibilidad) y elige la respuesta de cada punto.'
      : '¿Llega la señal de A a cada punto? Estudia el perfil del terreno desde A hasta cada punto (B en el punto, con la antena receptora del mapa), razona con la línea de visión y Fresnel y elige la respuesta. El mapa se ve al final.');
    if (params) {
      const tam = h.t(9, 8);
      for (const [c, v] of datosMapaCob(params, nombreModelo)) {
        const ls = h.partir(v, tam, ANCHO - 52);
        ls.forEach((l, i) => { h.sitio(tam * 0.42 + 1); h.y += tam * 0.42 + 1; if (!i) h.L.texto(M + 2, h.y, textoPDF(c), tam, { negrita: true }); h.L.texto(M + 52, h.y, l, tam); });
      }
      h.y += h.e(1.5);
    }

    h.titulo('Respuestas del alumno');
    h.parrafo('Respuesta elegida por el alumno en cada punto. La hoja no lleva la solución ni la corrección de la app.', 8.5);
    let sinContestar = 0;
    const filas = pts.map((p) => {
      const v = respuestaCob(e.resp?.[p.k]);
      if (!v) sinContestar++;
      return [{ t: `P${p.k + 1}` }, { t: num(p.lat, 5) }, { t: num(p.lon, 5) }, { t: num(p.dKm, 2) }, v ? { t: v, neg: true } : { t: 'sin contestar' }];
    });
    h.tabla([{ x: M + 1, tit: 'Punto' }, { x: M + 34, tit: 'Latitud (°)', alin: 'd' }, { x: M + 58, tit: 'Longitud (°)', alin: 'd' },
      { x: M + 84, tit: 'Dist. a A (km)', alin: 'd' }, { x: M + 90, tit: 'Respuesta del alumno', ancho: ANCHO - 90 }], filas);
    h.parrafo(`${pts.length - sinContestar} de ${pts.length} puntos contestados.`, 8.5);
    h.profesor(`Para corregir, compara cada punto con las filas del alumno en el solucionario CSV del ejercicio (mismo código; las coordenadas de cada punto deben coincidir). ${NOTA_CODIGO}`);
  };
  return maquetar(componer, `Ejercicio ${e.c} · ${id}`, `Entrega · ejercicio de cobertura ${e.c} · ${id}`);
}
