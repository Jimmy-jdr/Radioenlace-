/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// ejercicios.js — Ejercicios aleatorios con comprobación (versiones 1.4, 1.5 y 1.5.7)
// Sin DOM: se usa en la página y en las pruebas de Node.
//
// · El enlace de un ejercicio solo lleva su configuración (código, nivel y
//   si se permite ver la solución). Los datos y las soluciones se generan en
//   el dispositivo del alumno a partir de una semilla = código + nivel +
//   identificador del alumno: cada alumno tiene sus datos y salen iguales en
//   cualquier dispositivo.
// · Las soluciones se calculan con las MISMAS funciones que la app
//   (radio.js y terreno.js), con el mismo perfil: lo que se comprueba es
//   exactamente lo que la app muestra al revelar los resultados.
// · Ejercicios con el mapa de cobertura: elección de puntos (aleatorios por
//   alumno o fijos) y corrección de «¿llega la señal?» y de la banda de margen.
// =====================================================================
import * as R from './radio.js';
import { puntosPerfil } from './terreno.js';
import { bandaDe, BANDAS, PIXEL } from './cobertura.js';
import { num } from './informe.js';
import { perdidasLinea, coaxial, rectangular, C0 } from './lineas.js';
import { ke999, alturasMinimasP530, coeficientesC } from './p530.js';
import { calcularDisponibilidad, datosClima } from './disponibilidad.js';
import { coeficientesLluvia } from './p838.js';
import { CLASES, valoresETSI } from './etsi.js';
import { calcularCapacidad, normalizarCapacidad, velocidadBinaria } from './capacidad.js';
import { crearDiagramaNorma, gananciaHacia, sumaGanancias } from './diagramas.js';
import { dlDesdeGanancia, XPD_DEFECTO } from './diagramas-norma.js';
import { geometriaEnlace } from './apuntamiento.js';
import { saltosDesdeEstado, calcularSalto, combinarActivo, normalizarRepetidor } from './repetidor.js';
import { normalizarDisponibilidad } from './disponibilidad.js';

// Emplazamiento de referencia de los ejercicios teóricos (como el ejemplo teórico)
export const A_EJ = { lat: 39.96, lon: -4.832 };

export const NIVELES = {
  1: { titulo: 'Nivel 1 · Presupuesto del enlace', corto: 'presupuesto', texto: 'Pérdidas en espacio libre, potencia recibida y margen (terreno plano).' },
  2: { titulo: 'Nivel 2 · Fresnel y curvatura', corto: 'Fresnel y curvatura', texto: 'Además: r₁ en el punto medio y en el obstáculo, y la flecha de la Tierra en el obstáculo.' },
  3: { titulo: 'Nivel 3 · Obstáculo y difracción', corto: 'difracción', texto: 'Además: altura del obstáculo sobre la línea de visión, ν, J(ν) y margen con difracción (UIT-R P.526).' },
  4: { titulo: 'Nivel 4 · Altura mínima de antena', corto: 'altura mínima', texto: 'Además: altura mínima de la antena B (con A fija) para despejar el 60 % de r₁.' },
  // Versión 1.5: niveles independientes (no acumulan las preguntas de los anteriores)
  5: { titulo: 'Nivel 5 · Línea coaxial', corto: 'línea coaxial', texto: 'Atenuación del cable coaxial (fórmula del fabricante) y de los conectores de cada lado, y presupuesto del enlace con esas pérdidas.' },
  6: { titulo: 'Nivel 6 · Coaxial frente a guía de onda', corto: 'coaxial o guía', texto: 'Bajada larga en A: frecuencia de corte y atenuación del modo TE10 de una guía WR frente a un coaxial, y margen con la guía.' },
  7: { titulo: 'Nivel 7 · Despeje según la UIT-R P.530', corto: 'despeje P.530', texto: 'kₑ del 99,9 %, flechas con k = 4/3 y con kₑ, y altura mínima de B con el criterio completo de la P.530-19 (§ 2.2.2.1).' },
  8: { titulo: 'Nivel 8 · Disponibilidad (UIT-R P.530)', corto: 'disponibilidad', texto: 'Desvanecimiento por multitrayecto (peor mes y año, P.841) y por lluvia (P.838 y P.530), indisponibilidad y tiempo fuera de servicio.' },
  9: { titulo: 'Nivel 9 · Capacidad y modulación adaptativa', corto: 'capacidad', texto: 'Velocidad binaria de tres modulaciones, su margen y su indisponibilidad (P.530), capacidad garantizada y capacidad media.' },
  // Versión 1.5.7: orientación de las antenas (diagrama UIT-R F.1245-3)
  10: { titulo: 'Nivel 10 · Orientación de antenas', corto: 'orientación de antenas', texto: 'Elevación de A hacia B con k = 4/3, ángulo fuera del eje de la antena B mal orientada, su ganancia hacia A con el diagrama de la UIT-R F.1245-3, pérdida por desorientación, potencia recibida y margen.' },
  11: { titulo: 'Nivel 11 · Orientar una antena', corto: 'orientar una antena', texto: 'Enlace de 5,8 GHz: pérdidas en espacio libre, rumbo de B hacia A, grados de desorientación de B, pérdida por desorientación leída en una tabla, potencia recibida y margen.' },
  // ---- Versión 1.7.9 (R9): enlace con repetidor activo ----
  12: { titulo: 'Nivel 12 · Enlace con repetidor', corto: 'repetidor', texto: 'La curvatura de la Tierra tapa el enlace directo: flecha y línea de visión en el punto medio, y presupuesto de los dos saltos de un repetidor activo (pérdidas, potencia recibida y margen de cada salto y del enlace).' },
  13: { titulo: 'Nivel 13 · Cinco nueves con repetidor', corto: 'cinco nueves', texto: 'Repetidor activo: margen e indisponibilidad (UIT-R P.530) de cada salto, suma de las indisponibilidades, minutos de corte al año y si se cumple el objetivo del 99,999 %.' },
};
// Niveles de la vista básica (versión 1.5.7: también el 11)
export const NIVELES_BASICA = [1, 2, 3, 4, 11, 12];

// Preguntas: tolerancia absoluta (abs) o relativa (rel, con mínimo abs)
// Se aceptan c = 3·10⁸ m/s, la constante 32,44 dB, R = 6370 km y redondeos intermedios.
export const PREGUNTAS = [
  { clave: 'perdida', nivel: 1, texto: 'Pérdidas en espacio libre (L)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'prx', nivel: 1, texto: 'Potencia recibida en espacio libre (Prx)', unidad: 'dBm', dec: 2, abs: 0.2 },
  { clave: 'margen', nivel: 1, texto: 'Margen sobre la sensibilidad (M)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'r1Medio', nivel: 2, texto: 'Radio r₁ en el punto medio', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'r1Obs', nivel: 2, texto: 'Radio r₁ en el obstáculo', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'flechaObs', nivel: 2, texto: 'Flecha de la Tierra en el obstáculo', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'hObs', nivel: 3, texto: 'Altura del obstáculo sobre la línea de visión (h)', unidad: 'm', dec: 2, abs: 0.1 },
  { clave: 'nu', nivel: 3, texto: 'Parámetro de difracción ν', unidad: '', dec: 3, abs: 0.02 },
  { clave: 'J', nivel: 3, texto: 'Pérdida por difracción J(ν)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'margenDif', nivel: 3, texto: 'Margen con difracción (Md)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'hBmin', nivel: 4, texto: 'Altura mínima de la antena B (A fija) para despejar el 60 % de r₁', unidad: 'm', dec: 2, rel: 0.01, abs: 0.1 },
  // ---- Versión 1.5 ----
  { clave: 'alfaA', nivel: 5, texto: 'Atenuación del cable de A (dB/100 m)', unidad: 'dB/100 m', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'LA', nivel: 5, texto: 'Pérdidas totales del lado A (cable y conectores)', unidad: 'dB', dec: 2, abs: 0.1 },
  { clave: 'LB', nivel: 5, texto: 'Pérdidas totales del lado B (cable y conectores)', unidad: 'dB', dec: 2, abs: 0.1 },
  { clave: 'perdida', nivel: 5, texto: 'Pérdidas en espacio libre (L)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'prx', nivel: 5, texto: 'Potencia recibida (Prx)', unidad: 'dBm', dec: 2, abs: 0.3 },
  { clave: 'margen', nivel: 5, texto: 'Margen sobre la sensibilidad (M)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'fc', nivel: 6, texto: 'Frecuencia de corte del modo TE10 de la guía', unidad: 'GHz', dec: 3, rel: 0.005, abs: 0.01 },
  { clave: 'alfaCoax', nivel: 6, texto: 'Atenuación del coaxial (dB/100 m)', unidad: 'dB/100 m', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'alfaGuia', nivel: 6, texto: 'Atenuación de la guía, modo TE10 (dB/100 m)', unidad: 'dB/100 m', dec: 2, rel: 0.02, abs: 0.05 },
  { clave: 'LAcoax', nivel: 6, texto: 'Pérdidas del lado A con el coaxial (cable y 2 conectores)', unidad: 'dB', dec: 2, rel: 0.01, abs: 0.1 },
  { clave: 'LAguia', nivel: 6, texto: 'Pérdidas del lado A con la guía (guía y 2 transiciones)', unidad: 'dB', dec: 2, rel: 0.02, abs: 0.1 },
  { clave: 'margen', nivel: 6, texto: 'Margen sobre la sensibilidad con la guía (M)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'ke', nivel: 7, texto: 'Factor kₑ superado el 99,9 % del tiempo (ec. 4)', unidad: '', dec: 4, abs: 0.002 },
  { clave: 'r1Obs', nivel: 7, texto: 'Radio r₁ en el obstáculo', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'flecha43', nivel: 7, texto: 'Flecha en el obstáculo con k = 4/3', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'flechaKe', nivel: 7, texto: 'Flecha en el obstáculo con kₑ', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'hB1', nivel: 7, texto: 'Altura de B del paso 1 (1,0·r₁ con k = 4/3)', unidad: 'm', dec: 2, rel: 0.01, abs: 0.1 },
  { clave: 'hB3', nivel: 7, texto: 'Altura de B del paso 3 (0,0·r₁ con kₑ)', unidad: 'm', dec: 2, rel: 0.01, abs: 0.1 },
  { clave: 'hBmin', nivel: 7, texto: 'Altura mínima de B según la P.530 (la mayor)', unidad: 'm', dec: 2, rel: 0.01, abs: 0.1 },
  { clave: 'margen', nivel: 8, texto: 'Margen frente a desvanecimientos F (espacio libre)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'hc', nivel: 8, texto: 'Despeje medio del trayecto hc (ec. 6)', unidad: 'm', dec: 2, abs: 0.5 },
  { clave: 'pw', nivel: 8, texto: 'Multitrayecto: % del peor mes en que se supera F (ec. 7)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'pMp', nivel: 8, texto: 'Multitrayecto: % del año (P.841-7)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'gammaR', nivel: 8, texto: 'Atenuación específica por lluvia γR', unidad: 'dB/km', dec: 4, rel: 0.02 },
  { clave: 'A001', nivel: 8, texto: 'Atenuación por lluvia superada el 0,01 % (A0,01)', unidad: 'dB', dec: 2, rel: 0.02 },
  { clave: 'pLluvia', nivel: 8, texto: 'Lluvia: % del año en que se supera F (ec. 34)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'U', nivel: 8, texto: 'Indisponibilidad total del año', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'minAno', nivel: 8, texto: 'Tiempo fuera de servicio', unidad: 'min/año', dec: 1, rel: 0.05 },
  { clave: 'rb1', nivel: 9, texto: 'Velocidad binaria con la modulación 1', unidad: 'Mbit/s', dec: 2, rel: 0.005, abs: 0.1 },
  { clave: 'rb2', nivel: 9, texto: 'Velocidad binaria con la modulación 2', unidad: 'Mbit/s', dec: 2, rel: 0.005, abs: 0.1 },
  { clave: 'rb3', nivel: 9, texto: 'Velocidad binaria con la modulación 3', unidad: 'Mbit/s', dec: 2, rel: 0.005, abs: 0.1 },
  { clave: 'm1', nivel: 9, texto: 'Margen con el umbral de la modulación 1', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'm2', nivel: 9, texto: 'Margen con el umbral de la modulación 2', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'm3', nivel: 9, texto: 'Margen con el umbral de la modulación 3', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'u1', nivel: 9, texto: 'Indisponibilidad anual con la modulación 1', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'u2', nivel: 9, texto: 'Indisponibilidad anual con la modulación 2', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'u3', nivel: 9, texto: 'Indisponibilidad anual con la modulación 3', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'garantizada', nivel: 9, texto: 'Capacidad garantizada para el objetivo de disponibilidad', unidad: 'Mbit/s', dec: 2, rel: 0.005, abs: 0.1 },
  { clave: 'media', nivel: 9, texto: 'Capacidad media del año', unidad: 'Mbit/s', dec: 2, rel: 0.005, abs: 0.1 },
  // ---- Versión 1.5.7 ----
  { clave: 'elevA', nivel: 10, texto: 'Elevación de A hacia B (k = 4/3)', unidad: '°', dec: 3, abs: 0.01 },
  { clave: 'psi', nivel: 10, texto: 'Ángulo fuera del eje de la antena B (ψ)', unidad: '°', dec: 3, abs: 0.02, modulo: true },
  { clave: 'dl', nivel: 10, texto: 'Relación D/λ de la antena B (desde su ganancia)', unidad: '', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'gB', nivel: 10, texto: 'Ganancia de B hacia A', unidad: 'dBi', dec: 2, abs: 0.2 },
  { clave: 'ldes', nivel: 10, texto: 'Pérdida por desorientación de B', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'prx', nivel: 10, texto: 'Potencia recibida (Prx)', unidad: 'dBm', dec: 2, abs: 0.3 },
  { clave: 'margen', nivel: 10, texto: 'Margen sobre la sensibilidad (M)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'perdida', nivel: 11, texto: 'Pérdidas en espacio libre (L)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'rumboBA', nivel: 11, texto: 'Rumbo de B hacia A', unidad: '°', dec: 2, abs: 0.5, ang: true },
  { clave: 'psi', nivel: 11, texto: 'Grados de desorientación de la antena B', unidad: '°', dec: 2, abs: 0.3, modulo: true },
  { clave: 'ldes', nivel: 11, texto: 'Pérdida por desorientación (tabla)', unidad: 'dB', dec: 2, abs: 0.25 },
  { clave: 'gB', nivel: 11, texto: 'Ganancia de B hacia A', unidad: 'dBi', dec: 2, abs: 0.25 },
  { clave: 'prx', nivel: 11, texto: 'Potencia recibida (Prx)', unidad: 'dBm', dec: 2, abs: 0.3 },
  { clave: 'margen', nivel: 11, texto: 'Margen sobre la sensibilidad (M)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'funciona', nivel: 11, texto: '¿Funciona el enlace?', unidad: '', dec: 0, sino: true },
  // ---- Versión 1.7.9 ----
  { clave: 'flechaMedio', nivel: 12, texto: 'Flecha de la Tierra en el punto medio de A–B (k = 4/3)', unidad: 'm', dec: 2, rel: 0.01, abs: 0.05 },
  { clave: 'losMedio', nivel: 12, texto: 'Altura de la línea de visión A–B en el punto medio', unidad: 'm', dec: 2, abs: 0.05 },
  { clave: 'vision', nivel: 12, texto: '¿Hay visión directa entre A y B?', unidad: '', dec: 0, sino: true },
  { clave: 'perdida1', nivel: 12, texto: 'Pérdidas en espacio libre del salto 1 (A → R)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'prx1', nivel: 12, texto: 'Potencia recibida en R', unidad: 'dBm', dec: 2, abs: 0.3 },
  { clave: 'margen1', nivel: 12, texto: 'Margen del salto 1', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'perdida2', nivel: 12, texto: 'Pérdidas en espacio libre del salto 2 (R → B)', unidad: 'dB', dec: 2, abs: 0.2 },
  { clave: 'prx2', nivel: 12, texto: 'Potencia recibida en B', unidad: 'dBm', dec: 2, abs: 0.3 },
  { clave: 'margen2', nivel: 12, texto: 'Margen del salto 2', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'margen', nivel: 12, texto: 'Margen del enlace con repetidor (el del peor salto)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'funciona', nivel: 12, texto: '¿Funciona el enlace con el repetidor?', unidad: '', dec: 0, sino: true },
  { clave: 'F1', nivel: 13, texto: 'Margen del salto 1 (F₁)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'F2', nivel: 13, texto: 'Margen del salto 2 (F₂)', unidad: 'dB', dec: 2, abs: 0.3 },
  { clave: 'U1', nivel: 13, texto: 'Indisponibilidad del salto 1 (U₁)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'U2', nivel: 13, texto: 'Indisponibilidad del salto 2 (U₂)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'U', nivel: 13, texto: 'Indisponibilidad del enlace (U = U₁ + U₂)', unidad: '%', dec: 4, sig: 4, rel: 0.05 },
  { clave: 'minAno', nivel: 13, texto: 'Tiempo fuera de servicio del enlace', unidad: 'min/año', dec: 2, rel: 0.05 },
  { clave: 'cumple', nivel: 13, texto: '¿Cumple el objetivo del 99,999 %?', unidad: '', dec: 0, sino: true },
  // Tolerancia relativa al tiempo de corte (la diferencia puede ser casi 0)
  { clave: 'sobran', nivel: 13, texto: 'Minutos al año que sobran (+) o faltan (−) frente al objetivo', unidad: 'min/año', dec: 2, rel: 0.05, relDe: 'minAno', abs: 0.02 },
];
// Niveles 1–4: acumulativos (como en la 1.4). Niveles 5–11: solo sus preguntas.
export const preguntasDe = (nivel) => (nivel <= 4 ? PREGUNTAS.filter((p) => p.nivel <= nivel) : PREGUNTAS.filter((p) => p.nivel === nivel));
// Decimales con que se muestra un valor: los porcentajes pequeños, con 4 cifras significativas
export const decimales = (p, v) => (p.sig && Number.isFinite(v) && v !== 0 ? Math.max(p.dec ?? 0, p.sig - 1 - Math.floor(Math.log10(Math.abs(v)))) : p.dec);
export const tolerancia = (p, sol) => (p.sino ? 0 : Math.max(p.abs ?? 0, (p.rel ?? 0) * Math.abs(sol)));
// Versión 1.7.9: tolerancia de una pregunta con la solución completa (relDe: relativa a otra respuesta)
export const toleranciaDe = (p, sol) => tolerancia(p, p.relDe ? sol[p.relDe] : sol[p.clave]);
// Versión 1.5.7: respuestas de sí/no (1 = sí, 0 = no) y diferencia de ángulos de rumbo (módulo 360°)
export function leerSiNo(t) {
  const s = String(t ?? '').trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/^(1|s|si)$/.test(s)) return 1;
  if (/^(0|n|no)$/.test(s)) return 0;
  return NaN;
}
export const difAngulo = (a, b) => { const x = (((a - b) % 360) + 540) % 360 - 180; return Math.abs(x); };
export const textoSiNo = (v) => (v === 1 ? 'sí' : v === 0 ? 'no' : '—');

// ---------------------------------------------------------------------
// Semillas y números aleatorios reproducibles
// cyrb128 (hash de 128 bits) + sfc32 (Small Fast Counter, PractRand):
// solo operaciones enteras de 32 bits → el mismo resultado en cualquier navegador.
// ---------------------------------------------------------------------
export function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
export function sfc32(a, b, c, d) {
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}
export function aleatorio(semilla) {
  const r = sfc32(...cyrb128(String(semilla)));
  for (let i = 0; i < 12; i++) r();     // descarta los primeros valores
  return r;
}

// Identificador del alumno: sin tildes, sin espacios ni signos y en mayúsculas
// («nº 7», «Nº7» y «n7» dan lo mismo; «07» y «7» también)
export function normalizarId(t) {
  let s = String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  s = s.replace(/^NO?(?=\d)/, '');          // «Nº 7» → «7»
  if (/^\d+$/.test(s)) s = String(Number(s)); // «07» → «7»
  return s;
}

const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin I, O, 0 ni 1
export function nuevoCodigo(rand = Math.random) {
  let c = '';
  for (let i = 0; i < 6; i++) c += ALFABETO_CODIGO[Math.floor(rand() * ALFABETO_CODIGO.length)];
  return c;
}
export const codigoValido = (c) => typeof c === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(c);

// Configuración que viaja en el enlace (?g=…)
export function normalizarConfig(x) {
  if (!x || !codigoValido(x.c)) return null;
  const n = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(+x.n) ? +x.n : 1;
  return { v: 1, c: x.c, n, s: x.s === 0 || x.s === false ? 0 : 1 };
}
export const configAParam = (cfg) => btoa(JSON.stringify({ v: 1, c: cfg.c, n: cfg.n, s: cfg.s ? 1 : 0 })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function paramAConfig(t) {
  try { return normalizarConfig(JSON.parse(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')))); } catch { return null; }
}

// ---------------------------------------------------------------------
// Datos del enunciado
// ---------------------------------------------------------------------
// Bandas habituales de radioenlaces y rangos realistas de ganancia y distancia
export const BANDAS_EJ = [
  { f: 2.4, g: [14, 24], d: [2, 15] },
  { f: 5.8, g: [23, 32], d: [3, 25] },
  { f: 7, g: [30, 38], d: [10, 40] },
  { f: 11, g: [32, 40], d: [8, 30] },
  { f: 13, g: [32, 40], d: [5, 25] },
  { f: 18, g: [32, 41], d: [3, 15] },
  { f: 23, g: [34, 41], d: [2, 10] },
];
const POTENCIAS_W = [0.1, 0.2, 0.25, 0.5, 1, 2];

export function montarEnlace(datos) {
  // B al este de A; en los niveles 10 y 11 (versión 1.5.7), en el rumbo del enunciado
  return { a: { ...A_EJ }, b: R.destino(A_EJ, datos.rumbo ?? 90, datos.d) };
}

// Soluciones, con el mismo camino de cálculo que app.js (espacio libre + P.526)
export function resolver(datos) {
  const { a, b } = montarEnlace(datos);
  const fMHz = R.aMHz(datos.f.v, datos.f.u), ptxDbm = R.potenciaDbm(datos.p.v, datos.p.u), k = R.leerK(datos.k);
  const dKm = R.distanciaKm(a, b);
  const perdida = R.perdidasEspacioLibre(dKm, fMHz);
  const pres = R.presupuesto({ ptxDbm, gtx: datos.a.g, grx: datos.b.g, ltx: datos.a.l, lrx: datos.b.l, perdidaTrayecto: perdida, sensibilidad: datos.sens });
  const base = puntosPerfil(a, b, datos.obst ? 'obstaculo' : 'plano', datos.obst);
  const an = R.analizarPerfil({ perfil: base.puntos, hA: datos.a.h, hB: datos.b.h, fMHz, k });
  const dif = R.difraccionObstaculoPrincipal(an, fMHz);
  const alt = R.alturasMinimas(an);
  const iObs = base.puntos.findIndex((p) => p.origen === 'obstaculo');
  const po = iObs >= 0 ? an.puntos[iObs] : null;
  return {
    perdida, prx: pres.prx, margen: pres.margen, ptxDbm,
    r1Medio: an.r1Medio,
    r1Obs: po?.r1 ?? null, flechaObs: po?.flecha ?? null, hObs: po ? -po.despeje : null, relObs: po?.relacion ?? null,
    nu: dif?.nu ?? null, J: dif?.J ?? 0, margenDif: pres.margen - (dif?.J ?? 0),
    hBmin: alt.b?.h ?? null,
    peorEsObstaculo: !!po && an.peor === po, limitaObstaculo: !!po && alt.b?.punto === po,
    estado: an.estado, an, dif, alt,
  };
}

// Genera los datos de un alumno (determinista)
export function generarDatos(cfg, id) {
  const nivel = cfg.n;
  const rand = aleatorio(`${cfg.c}|${nivel}|${normalizarId(id)}`);
  if (nivel >= 12) return generarDatosRep(nivel, rand);  // versión 1.7.9 (los niveles 1–11 no cambian)
  if (nivel >= 10) return generarDatosAnt(nivel, rand);  // versión 1.5.7 (los niveles 1–9 no cambian)
  if (nivel >= 5) return generarDatos15(nivel, rand);   // versión 1.5 (los niveles 1–4 no cambian)
  const ent = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const elegir = (arr) => arr[Math.floor(rand() * arr.length)];
  const paso = (a, b, s) => +(a + s * ent(0, Math.round((b - a) / s))).toFixed(6);
  const unif = (a, b) => a + (b - a) * rand();
  for (let intento = 0; intento < 5000; intento++) {
    const banda = elegir(BANDAS_EJ);
    const d = paso(banda.d[0], banda.d[1], 0.1);
    const datos = {
      f: { v: banda.f, u: 'GHz' },
      p: rand() < 0.5 ? { v: elegir(POTENCIAS_W), u: 'W' } : { v: ent(10, 30), u: 'dBm' },
      d,
      a: { h: paso(10, 60, 5), g: paso(banda.g[0], banda.g[1], 0.5), l: paso(0.5, 3, 0.5) },
      b: { h: paso(10, 60, 5), g: paso(banda.g[0], banda.g[1], 0.5), l: paso(0.5, 3, 0.5) },
      sens: 0,
      k: nivel >= 3 ? elegir(['4/3', '4/3', '1', '2/3']) : '4/3',
      obst: null,
    };
    // Sensibilidad para un margen en espacio libre entre −5 y 45 dB
    const s0 = resolver({ ...datos, sens: 0 });
    datos.sens = Math.round(s0.prx - unif(-5, 45));
    if (datos.sens < -95 || datos.sens > -55) continue;

    if (nivel === 1) {
      // Terreno plano y antenas que despejan el 60 % (solo se pregunta el presupuesto)
      let s = resolver(datos);
      if (s.estado !== 'despejado') {
        const h = Math.ceil((s.alt.igual.h + 1) / 5) * 5;
        if (h > 100) continue;
        datos.a.h = datos.b.h = h;
        s = resolver(datos);
        if (s.estado !== 'despejado') continue;
      }
      return { datos, sol: s };
    }

    // Niveles 2 a 4: un obstáculo agudo (filo de cuchillo) en el trayecto
    const d1 = paso(Math.ceil(Math.max(0.5, 0.2 * d) * 10) / 10, Math.floor(Math.min(d - 0.5, 0.8 * d) * 10) / 10, 0.1);
    if (!(d1 > 0 && d1 < d)) continue;
    const fMHz = R.aMHz(datos.f.v, datos.f.u), k = R.leerK(datos.k);
    const d1m = d1 * 1000, d2m = (d - d1) * 1000;
    const flecha = R.flechaTierra(d1m, d2m, k), r1 = R.radioFresnel(d1m, d2m, fMHz);
    const los = datos.a.h + ((datos.b.h - datos.a.h) * d1) / d;
    const rho = elegir([[-1.2, -0.15], [0.1, 0.5], [0.7, 1.3]]);
    const z = Math.round(los - flecha - unif(rho[0], rho[1]) * r1);
    if (z < 1) continue;
    datos.obst = { d: d1, z };
    const s = resolver(datos);
    if (!s.peorEsObstaculo || Math.abs(s.relObs - 0.6) < 0.02 || s.flechaObs < 0.1) continue;
    if (nivel >= 3 && (Math.abs(s.nu + 0.78) < 0.02 || s.margenDif < -30 || s.margenDif > 45)) continue;
    if (nivel >= 4 && (!s.limitaObstaculo || !(s.hBmin >= 1 && s.hBmin <= 200))) continue;
    return { datos, sol: s };
  }
  throw new Error('No se pudo generar el ejercicio');
}

// Pasa los datos del enunciado al estado de la app
export function datosAEstado(datos) {
  if (datos.nivel >= 12) return datosAEstadoRep(datos);
  if (datos.nivel >= 10) return datosAEstadoAnt(datos);
  if (datos.nivel >= 5) return datosAEstado15(datos);
  const { a, b } = montarEnlace(datos);
  return {
    terreno: datos.obst ? 'obstaculo' : 'plano',
    obstaculo: datos.obst ? { ...datos.obst } : undefined,
    a: { nombre: 'Extremo A', lat: a.lat, lon: a.lon, h: datos.a.h, g: datos.a.g, l: datos.a.l },
    b: { nombre: 'Extremo B', lat: b.lat, lon: b.lon, h: datos.b.h, g: datos.b.g, l: datos.b.l },
    f: { ...datos.f }, p: { ...datos.p }, sens: datos.sens, k: datos.k, modelo: 'espacio-libre',
  };
}

// ¿El estado sigue teniendo los datos del enunciado? (si el alumno los cambia)
export function estadoCoincide(estado, datos) {
  if (datos.nivel >= 12) return estadoCoincideRep(estado, datos);
  if (datos.nivel >= 10) return estadoCoincideAnt(estado, datos);
  if (datos.nivel >= 5) return estadoCoincide15(estado, datos);
  const e = datosAEstado(datos);
  const igual = (x, y) => Math.abs(Number(x) - Number(y)) < 1e-9;
  return estado.terreno === e.terreno && estado.modelo === 'espacio-libre' && String(estado.k) === String(e.k) &&
    igual(estado.a.lat, e.a.lat) && igual(estado.a.lon, e.a.lon) && igual(estado.b.lat, e.b.lat) && igual(estado.b.lon, e.b.lon) &&
    ['h', 'g', 'l'].every((c) => igual(estado.a[c], e.a[c]) && igual(estado.b[c], e.b[c])) &&
    igual(estado.f.v, e.f.v) && estado.f.u === e.f.u && igual(estado.p.v, e.p.v) && estado.p.u === e.p.u && igual(estado.sens, e.sens) &&
    (!e.obstaculo || (igual(estado.obstaculo?.d, e.obstaculo.d) && igual(estado.obstaculo?.z, e.obstaculo.z)));
}

// Números del enunciado: coma decimal y signo menos tipográfico
export const n = (x, dec = 2) => String(+Number(x).toFixed(dec)).replace('.', ',').replace('-', '−');

// Versión 1.5.7: un párrafo puede ser una tabla { tabla: { titulo, cab: [...], filas: [[...]] } }
export const textoParte = (t) => (typeof t === 'string' ? t
  : `${t.tabla.titulo} ${t.tabla.filas.map((f) => f.join(': ')).join('; ')}.`);
export function enunciado(datos, nivel) { return partesEnunciado(datos, nivel).map(textoParte).join(' '); }

// Párrafos del enunciado (la interfaz los muestra por separado)
export function partesEnunciado(datos, nivel) {
  if (nivel >= 12) return partesEnunciadoRep(datos, nivel);
  if (nivel >= 10) return partesEnunciadoAnt(datos, nivel);
  if (nivel >= 5) return partesEnunciado15(datos, nivel);
  const p = datos.p.u === 'W' ? `${n(datos.p.v)} W` : `${n(datos.p.v)} dBm`;
  const partes = [
    `Radioenlace de ${n(datos.f.v)} GHz entre A y B, separados ${n(datos.d, 1)} km, sobre terreno plano (cota 0 m)` +
      (datos.obst ? ` con un obstáculo agudo («filo de cuchillo») de ${n(datos.obst.z, 0)} m de cota a ${n(datos.obst.d, 1)} km de A.` : '.'),
    `Lado A (transmisor): potencia de ${p}, ${n(datos.a.l)} dB de pérdidas en cables y conectores y antena de ${n(datos.a.g, 1)} dBi a ${n(datos.a.h, 0)} m sobre el suelo.`,
    `Lado B (receptor): antena de ${n(datos.b.g, 1)} dBi a ${n(datos.b.h, 0)} m sobre el suelo, ${n(datos.b.l)} dB de pérdidas y sensibilidad de ${n(datos.sens, 0)} dBm.`,
    nivel >= 2 ? `Factor de radio terrestre equivalente k = ${datos.k}; radio terrestre R = 6371 km.` : '',
    'Toma c = 299\u202f792\u202f458 m/s (con 3·10⁸ m/s el resultado también se acepta).',
    nivel >= 3 ? 'Para la difracción, usa la ecuación del filo de cuchillo de la UIT-R P.526: J(ν) = 6,9 + 20·log(√((ν − 0,1)² + 1) + ν − 0,1) para ν > −0,78 (si no, J = 0).' : '',
    nivel >= 4 ? 'Altura mínima: la línea de visión debe pasar al menos un 60 % de r₁ por encima del obstáculo (más la flecha), con la antena A a la altura del enunciado.' : '',
  ];
  return partes.filter(Boolean);
}

// Corrección de las respuestas: [{ clave, texto, unidad, dec, sol, tol, valor, vacia, ok }]
export function corregir(respuestas, sol, nivel) {
  return preguntasDe(nivel).map((p) => {
    const v = p.sino ? leerSiNo(respuestas?.[p.clave]) : R.leerNumero(respuestas?.[p.clave]);
    const s = sol[p.clave];
    const tol = toleranciaDe(p, sol);
    const vacia = !Number.isFinite(v);
    // ang: rumbos (módulo 360°); modulo: ángulos fuera del eje, que se aceptan también con signo
    const dif = vacia ? Infinity : p.ang ? difAngulo(v, s) : p.modulo ? Math.abs(Math.abs(v) - s) : Math.abs(v - s);
    return { ...p, sol: s, tol, valor: vacia ? null : v, vacia, ok: !vacia && dif <= tol + 1e-9 };
  });
}

// Solucionario para el profesor: una fila por alumno (CSV del formato de la app)
export function filasSolucionario(cfg, ids) {
  if (cfg.n >= 12) return filasSolucionarioRep(cfg, ids);
  if (cfg.n >= 10) return filasSolucionarioAnt(cfg, ids);
  if (cfg.n >= 5) return filasSolucionario15(cfg, ids);
  const preg = preguntasDe(cfg.n);
  const cab = ['identificador', 'identificador normalizado', 'frecuencia (GHz)', 'potencia', 'unidad de potencia', 'distancia (km)',
    'ganancia A (dBi)', 'pérdidas A (dB)', 'altura A (m)', 'ganancia B (dBi)', 'pérdidas B (dB)', 'altura B (m)', 'sensibilidad (dBm)', 'k',
    'obstáculo: distancia a A (km)', 'obstáculo: cota (m)', ...preg.map((p) => `${p.texto}${p.unidad ? ` (${p.unidad})` : ''}`)];
  cab.numericas = [];
  const numericas = [2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, ...preg.map((_, i) => 16 + i)];
  const filas = [cab];
  for (const id of ids) {
    const { datos, sol } = generarDatos(cfg, id);
    const r = [id, normalizarId(id), num(datos.f.v, 1), num(datos.p.v, 2), datos.p.u, num(datos.d, 1),
      num(datos.a.g, 1), num(datos.a.l, 1), num(datos.a.h, 0), num(datos.b.g, 1), num(datos.b.l, 1), num(datos.b.h, 0), num(datos.sens, 0), datos.k,
      datos.obst ? num(datos.obst.d, 1) : '', datos.obst ? num(datos.obst.z, 0) : '', ...preg.map((p) => num(sol[p.clave], p.dec))];
    r.numericas = numericas;
    filas.push(r);
  }
  return filas;
}

// Lista de identificadores del solucionario: líneas de texto o 1…N
export function listaIds(texto, nMax = 30) {
  const ids = String(texto || '').split(/[\r\n;,\t]+/).map((s) => s.trim()).filter((s) => normalizarId(s));
  if (ids.length) {
    const vistos = new Set();
    return ids.filter((s) => { const k = normalizarId(s); if (vistos.has(k)) return false; vistos.add(k); return true; });
  }
  return Array.from({ length: Math.max(1, Math.min(200, nMax | 0)) }, (_, i) => String(i + 1));
}

// ---------------------------------------------------------------------
// Ejercicios con el mapa de cobertura
// ---------------------------------------------------------------------
export const OPCIONES_COB = [
  { v: -1, texto: 'No llega (por debajo de la sensibilidad)' },
  ...BANDAS.map((b, i) => ({ v: i, texto: `Llega con ${b.max === Infinity ? `≥ ${b.min}` : `${b.min}–${b.max}`} dB de margen` })),
];
const LIMITES_BANDA = [0, ...BANDAS.slice(1).map((b) => b.min)];

export function normalizarEjCob(x) {
  if (!x || !codigoValido(x.c)) return null;
  const r = { c: x.c, modo: x.modo === 'lectura' ? 'lectura' : 'prediccion', n: Math.min(8, Math.max(3, Math.round(+x.n) || 5)), s: x.s === 0 || x.s === false ? 0 : 1, fijos: null };
  if (Array.isArray(x.fijos) && x.fijos.length) {
    r.fijos = x.fijos.slice(0, 8).filter((p) => Number.isFinite(+p?.lat) && Number.isFinite(+p?.lon)).map((p) => ({ lat: +(+p.lat).toFixed(6), lon: +(+p.lon).toFixed(6) }));
    if (!r.fijos.length) r.fijos = null;
    else r.n = r.fijos.length;
  }
  // En el dispositivo del alumno (no viajan en el enlace): identificador, respuestas y B original
  if (typeof x.id === 'string' && normalizarId(x.id)) r.id = x.id.slice(0, 40);
  r.resp = limpiarResp(x.resp);
  if (x.corregido) r.corregido = true;
  const b = x.bOrig;
  if (b && ['lat', 'lon', 'h', 'g', 'l'].every((k) => Number.isFinite(+b[k]))) r.bOrig = { lat: +b.lat, lon: +b.lon, h: +b.h, g: +b.g, l: +b.l };
  return r;
}

function limpiarResp(x) {
  const r = {};
  if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (/^\w{1,12}$/.test(k) && v != null) r[k] = String(v).slice(0, 20);
  return r;
}

// Ejercicio aleatorio en curso (estado guardado en el dispositivo del alumno)
export function normalizarGenerado(x) {
  const cfg = normalizarConfig(x);
  if (!cfg || typeof x.id !== 'string' || !normalizarId(x.id)) return null;
  return { ...cfg, id: x.id.slice(0, 40), resp: limpiarResp(x.resp), ...(x.corregido ? { corregido: true } : {}) };
}

// Puntos aleatorios de un alumno a partir del mapa calculado:
// píxeles calculados sin cotas de Copernicus, entre el 10 % y el 95 % del radio
// (y a más de 0,5 km de A), lejos (≥ 1 dB) de los límites de las bandas para que
// no haya dudas; mitad sin señal y mitad con señal (repartidos por bandas) y
// separados entre sí al menos el 15 % del radio (o menos si no caben).
export function elegirPuntos(res, malla, params, ej, id) {
  const N = malla.N;
  if (ej.fijos) {
    return ej.fijos.map((p, k) => {
      const r = Math.floor((malla.norte - p.lat) / malla.dlat), c = Math.floor((p.lon - malla.oeste) / malla.dlon);
      const dentro = r >= 0 && c >= 0 && r < N && c < N;
      return { k, r, c, lat: dentro ? malla.latC[r] : p.lat, lon: dentro ? malla.lonC[c] : p.lon, i: dentro ? r * N + c : -1 };
    });
  }
  const rand = aleatorio(`${ej.c}|cob|${normalizarId(id)}`);
  const dMin = Math.max(0.5, 0.1 * params.radioKm), dMax = 0.95 * params.radioKm;
  const sin = [], con = BANDAS.map(() => []);
  for (let i = 0; i < N * N; i++) {
    if (res.estado[i] !== PIXEL.OK || res.cop[i]) continue;
    const dk = res.dKm[i];
    if (dk < dMin || dk > dMax) continue;
    const m = res.margen[i];
    if (LIMITES_BANDA.some((l) => Math.abs(m - l) < 1)) continue;
    const b = bandaDe(m);
    (b < 0 ? sin : con[b]).push(i);
  }
  const mezclar = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  mezclar(sin); con.forEach(mezclar);
  const nCon0 = Math.ceil(ej.n / 2);
  const hayCon = con.reduce((s, x) => s + x.length, 0);
  let nSin = Math.min(sin.length, ej.n - Math.min(nCon0, hayCon));
  let nCon = Math.min(hayCon, ej.n - nSin);
  const centro = (i) => ({ lat: malla.latC[Math.floor(i / N)], lon: malla.lonC[i % N] });
  const elegidos = [];
  const lejos = (i, sep) => elegidos.every((j) => R.distanciaKm(centro(i), centro(j)) >= sep);
  for (const sep of [0.15 * params.radioKm, 0.075 * params.radioKm, 0]) {
    elegidos.length = 0;
    const cola = [...sin];
    for (const i of cola) { if (elegidos.length >= nSin) break; if (lejos(i, sep)) elegidos.push(i); }
    const colas = con.map((x) => [...x]);
    let hechos = 0;
    for (let vuelta = 0; hechos < nCon && vuelta < 100000; vuelta++) {
      const q = colas[vuelta % colas.length];
      while (q.length) { const i = q.shift(); if (lejos(i, sep)) { elegidos.push(i); hechos++; break; } }
      if (colas.every((x) => !x.length)) break;
    }
    if (elegidos.length >= nSin + nCon) break;
  }
  return mezclar(elegidos).map((i, k) => ({ k, r: Math.floor(i / N), c: i % N, i, lat: centro(i).lat, lon: centro(i).lon }));
}

// Solución de un punto: banda (−1 sin señal) o null si no hay cálculo
export function solucionPunto(res, p) {
  if (p.i < 0 || res.estado[p.i] !== PIXEL.OK) return null;
  return { banda: bandaDe(res.margen[p.i]), margen: res.margen[p.i], prx: res.prx[p.i] };
}

export function corregirPunto(resp, sol) {
  if (!sol) return { cuenta: false };
  const v = resp === '' || resp == null ? null : Number(resp);
  if (v == null || !Number.isFinite(v)) return { cuenta: true, vacia: true, llega: false, banda: false };
  return { cuenta: true, vacia: false, llega: (v >= 0) === (sol.banda >= 0), banda: v === sol.banda };
}

export function filasSolucionarioCob(res, malla, params, ej, ids) {
  const cab = ['identificador', 'identificador normalizado', 'punto', 'latitud (°)', 'longitud (°)', 'distancia a A (km)', 'respuesta correcta', 'margen (dB)', 'nivel recibido (dBm)'];
  cab.numericas = [];
  const filas = [cab];
  const lista = ej.fijos ? ['(todos)'] : ids;
  for (const id of lista) {
    for (const p of elegirPuntos(res, malla, params, ej, id)) {
      const s = solucionPunto(res, p);
      const r = [id, ej.fijos ? '' : normalizarId(id), `P${p.k + 1}`, num(p.lat, 6), num(p.lon, 6), num(R.distanciaKm(params.a, p), 3),
        s ? OPCIONES_COB.find((o) => o.v === s.banda).texto : 'sin cálculo (no cuenta)', s ? num(s.margen, 2) : '', s ? num(s.prx, 2) : ''];
      r.numericas = [3, 4, 5, 7, 8];
      filas.push(r);
    }
  }
  return filas;
}

// =====================================================================
// Versión 1.5: niveles 5 a 9
// Cada nivel tiene su propia rama de generación (los niveles 1–4 no cambian ni
// consumen números distintos del generador). Las soluciones salen del estado que
// se carga en la app y de las MISMAS funciones que usa la app: lineas.js
// (catálogo de Times Microwave y modo TE10 de Pozar), p530.js, disponibilidad.js
// (P.530-19, P.838-3, P.841-7), etsi.js (EN 302 217-2) y capacidad.js.
// =====================================================================
const LMR_EJ = ['LMR-195', 'LMR-240', 'LMR-400', 'LMR-600', 'LMR-900', 'LMR-1200'];
const GUIA_EJ = { 5.8: 'WR-159', 7: 'WR-137' };
// Modulaciones del nivel 9: tres clases crecientes del cuadro 0 de la EN 302 217-2 y separaciones
// de canal del plan de cada banda (en 18 GHz, 13,75/27,5/55 MHz: cuadro E.5b)
const CLASES_EJ = ['2', '3', '4L', '4H', '5L', '5H', '6L', '6H', '7', '8'];
const CS_EJ = (fGHz) => (fGHz === 18 ? [7, 13.75, 27.5, 55] : [7, 14, 28, 56]);
const P841_LIM = (2.85 / 12) ** (1 / 0.13);   // % por debajo del cual Q = 12 (P.841-7, ec. 4)

const tramoCoaxial = (modelo, longitud) => [{ tipo: 'coaxial', modelo, longitud }, { tipo: 'accesorio', id: 'conector', n: 2, valor: null }];
const tramoGuia = (modelo, longitud) => [{ tipo: 'rectangular', modelo, material: 'cobre', longitud }, { tipo: 'accesorio', id: 'transicion', n: 2, valor: null }];
const lineaCalc = (elementos) => ({ modo: 'calculada', elementos });

function datosAEstado15(datos) {
  const { a, b } = montarEnlace(datos);
  const fMHz = R.aMHz(datos.f.v, datos.f.u);
  const lado = (s, nombre, pos) => {
    const x = datos[s];
    const ln = x.cable ? lineaCalc(tramoCoaxial(x.cable, x.long)) : x.guia ? lineaCalc(tramoGuia(x.guia, x.long)) : null;
    const l = ln ? perdidasLinea(ln, fMHz).total : x.l;
    return { nombre, lat: pos.lat, lon: pos.lon, h: x.h, g: x.g, l, linea: ln || { modo: 'manual', elementos: [] } };
  };
  const e = {
    terreno: datos.obst ? 'obstaculo' : 'plano',
    obstaculo: datos.obst ? { ...datos.obst } : undefined,
    a: lado('a', 'Extremo A', a), b: lado('b', 'Extremo B', b),
    f: { ...datos.f }, p: { ...datos.p }, sens: datos.sens, k: datos.k, modelo: 'espacio-libre',
    gases: false,
  };
  if (datos.nivel === 7) e.altcrit = { criterio: 'p530', obstaculo: 'aislado', clima: 'templado' };
  if (datos.clima) {
    e.disp = { nieve: false, propios: { ...datos.clima } };
    e.itm = { pol: datos.pol };
  }
  if (datos.cap) e.cap = { cs: datos.cap.cs, alfa: datos.cap.alfa, r: datos.cap.r, objetivo: datos.cap.objetivo, sel: [...datos.cap.mods], umbrales: {} };
  return e;
}

function estadoCoincide15(estado, datos) {
  const e = datosAEstado15(datos);
  const igual = (x, y) => Math.abs(Number(x) - Number(y)) < 1e-9;
  const mismaLinea = (x, y) => JSON.stringify(x?.modo === 'calculada' ? x.elementos : []) === JSON.stringify(y.modo === 'calculada' ? y.elementos : []) &&
    (x?.modo === 'calculada') === (y.modo === 'calculada');
  let ok = estado.terreno === e.terreno && estado.modelo === 'espacio-libre' && String(estado.k) === String(e.k) && !estado.gases &&
    igual(estado.a.lat, e.a.lat) && igual(estado.a.lon, e.a.lon) && igual(estado.b.lat, e.b.lat) && igual(estado.b.lon, e.b.lon) &&
    ['h', 'g'].every((c) => igual(estado.a[c], e.a[c]) && igual(estado.b[c], e.b[c])) &&
    ['a', 'b'].every((s) => mismaLinea(estado[s].linea, e[s].linea) && (e[s].linea.modo === 'calculada' || igual(estado[s].l, e[s].l))) &&
    igual(estado.f.v, e.f.v) && estado.f.u === e.f.u && igual(estado.p.v, e.p.v) && estado.p.u === e.p.u && igual(estado.sens, e.sens) &&
    (!e.obstaculo || (igual(estado.obstaculo?.d, e.obstaculo.d) && igual(estado.obstaculo?.z, e.obstaculo.z)));
  if (ok && e.altcrit) ok = estado.altcrit?.criterio === 'p530' && estado.altcrit.obstaculo === 'aislado' && estado.altcrit.clima === 'templado';
  if (ok && e.disp) {
    ok = estado.disp?.nieve === false && estado.itm?.pol === e.itm.pol &&
      Object.keys(e.disp.propios).every((k) => igual(estado.disp.propios?.[k], e.disp.propios[k]));
  }
  if (ok && e.cap) {
    const c = estado.cap || {};
    ok = igual(c.cs, e.cap.cs) && igual(c.alfa, e.cap.alfa) && igual(c.r, e.cap.r) && igual(c.objetivo, e.cap.objetivo) &&
      [...(c.sel || [])].sort().join() === [...e.cap.sel].sort().join() && e.cap.sel.every((k) => c.umbrales?.[k] == null);
  }
  return ok;
}

// Soluciones de los niveles 5 a 9 (mismo camino que app.js: aplicarLineas, presupuesto en espacio libre,
// analizarPerfil, alturasMinimasP530, entradaDisponibilidad + calcularDisponibilidad y calcularCapacidad)
export function resolver15(datos) {
  const est = datosAEstado15(datos);
  const fMHz = R.aMHz(est.f.v, est.f.u), fGHz = fMHz / 1000, ptxDbm = R.potenciaDbm(est.p.v, est.p.u), k = R.leerK(est.k);
  const lin = (s) => (est[s].linea.modo === 'calculada' ? perdidasLinea(est[s].linea, fMHz) : null);
  const la = lin('a'), lb = lin('b');
  const dKm = R.distanciaKm(est.a, est.b);
  const perdida = R.perdidasEspacioLibre(dKm, fMHz);
  const pres = R.presupuesto({ ptxDbm, gtx: est.a.g, grx: est.b.g, ltx: est.a.l, lrx: est.b.l, perdidaTrayecto: perdida, sensibilidad: est.sens });
  const base = puntosPerfil(est.a, est.b, est.terreno, est.obstaculo);
  const analizar = (kk) => R.analizarPerfil({ perfil: base.puntos, hA: est.a.h, hB: est.b.h, fMHz, k: kk });
  const an = analizar(k);
  const dif = R.difraccionObstaculoPrincipal(an, fMHz);
  const sol = { perdida, prx: pres.prx, margen: pres.margen, ptxDbm, dKm, estado: an.estado, an, dif, J: dif?.J ?? 0 };

  if (datos.nivel === 5) Object.assign(sol, { alfaA: la.elementos[0].dB100m, LA: la.total, LB: lb.total });
  if (datos.nivel === 6) {
    const coax = perdidasLinea(lineaCalc(tramoCoaxial(datos.coax, datos.a.long)), fMHz);
    Object.assign(sol, {
      fc: la.elementos[0].fc, alfaGuia: la.elementos[0].dB100m, LAguia: la.total,
      alfaCoax: coax.elementos[0].dB100m, LAcoax: coax.total, ahorro: coax.total - la.total,
      margenCoax: pres.margen - (coax.total - la.total),
    });
  }
  const iObs = base.puntos.findIndex((p) => p.origen === 'obstaculo');
  if (datos.nivel === 7 && iObs >= 0) {
    const ke = ke999(dKm);
    const an43 = analizar(4 / 3), anKe = analizar(ke);
    const m1 = R.alturasMinimas(an43, 1.0), m3 = R.alturasMinimas(anKe, 0);
    const p530 = alturasMinimasP530({ dKm, clima: 'templado', obstaculo: 'aislado', analizar, minimas: R.alturasMinimas });
    Object.assign(sol, {
      ke, r1Obs: an43.puntos[iObs].r1, flecha43: an43.puntos[iObs].flecha, flechaKe: anKe.puntos[iObs].flecha,
      hB1: m1.b.h, hB3: m3.b.h, hBmin: p530.b.h, pasoLimita: p530.b.paso,
      limitaObstaculo: m1.b.punto === an43.puntos[iObs] && m3.b.punto === anKe.puntos[iObs],
    });
  }
  if (datos.nivel >= 8) {
    const F = pres.margen - sol.J;
    const ptos = base.puntos.filter((p) => p.z != null);
    const ht = ptos.reduce((s, p) => s + p.z, 0) / ptos.length;
    const clima = datosClima(null, puntoMedio15(est.a, est.b), 0, est.disp.propios);
    const ent = { dKm, fGHz, pol: est.itm.pol, yA: an.yA, yB: an.yB, ht, F, clima, nieve: false };
    const d = calcularDisponibilidad(ent);
    Object.assign(sol, {
      F, ent, disp: d,
      margen: F, hc: d.mp.hc, ep: d.mp.ep, pw: d.mp.pwMes, pMp: d.mp.pAnual, gammaR: d.ll.gammaR, A001: d.ll.A001,
      pLluvia: d.ll.p, U: d.indisp, minAno: d.minAno, k838: d.ll.k, alfa838: d.ll.alfa,
    });
    if (datos.nivel === 9) {
      const cap = normalizarCapacidad(est.cap);
      const c = calcularCapacidad({ fGHz, cap, F, sens: est.sens, dispCon: (FF) => calcularDisponibilidad({ ...ent, F: FF }) });
      sol.capacidad = c;
      c.usadas.forEach((x, i) => { sol[`rb${i + 1}`] = x.Rb; sol[`m${i + 1}`] = x.margen; sol[`u${i + 1}`] = x.indisp; });
      sol.garantizada = c.garantizada ? c.garantizada.Rb : 0;
      sol.media = c.media;
      sol.dispMods = c.usadas.map((x) => calcularDisponibilidad({ ...ent, F: x.margen }));
    }
  }
  return sol;
}
// Punto medio (el mismo de disponibilidad.js; se repite aquí para no depender de la interfaz)
import { puntoMedio as puntoMedio15 } from './disponibilidad.js';

// Comprobaciones de que el ejercicio cae en la zona de validez de las fórmulas del enunciado
function dispValida(d) {
  return d && !d.error && d.mp.aplica && d.mp.profundo && !d.avisos.length && !d.ll.fuera &&
    d.mp.pAnual > P841_LIM * 1.01 && d.mp.pAnual < 3 && d.ll.p >= 0.001 && d.ll.p <= 1;
}

function generarDatos15(nivel, rand) {
  const ent = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const elegir = (arr) => arr[Math.floor(rand() * arr.length)];
  const paso = (a, b, s) => +(a + s * ent(0, Math.round((b - a) / s))).toFixed(6);
  const unif = (a, b) => a + (b - a) * rand();
  const bandas = { 5: [2.4, 5.8], 6: [5.8, 7], 7: BANDAS_EJ.map((b) => b.f), 8: [11, 13, 18, 23], 9: [11, 13, 18, 23] }[nivel];
  for (let intento = 0; intento < 5000; intento++) {
    const fb = elegir(bandas), banda = BANDAS_EJ.find((b) => b.f === fb);
    const dmin = nivel >= 8 ? Math.max(7.5, banda.d[0]) : banda.d[0], dmax = nivel >= 8 ? Math.min(30, banda.d[1]) : banda.d[1];
    if (dmin > dmax) continue;
    const d = paso(dmin, dmax, 0.1);
    const hMin = nivel >= 8 ? 20 : 10, hMax = nivel >= 8 ? 80 : 60;
    const datos = {
      nivel,
      f: { v: banda.f, u: 'GHz' },
      p: rand() < 0.5 ? { v: elegir(POTENCIAS_W), u: 'W' } : { v: ent(10, 30), u: 'dBm' },
      d,
      a: { h: paso(hMin, hMax, 5), g: paso(banda.g[0], banda.g[1], 0.5), l: paso(0.5, 3, 0.5) },
      b: { h: paso(hMin, hMax, 5), g: paso(banda.g[0], banda.g[1], 0.5), l: paso(0.5, 3, 0.5) },
      sens: 0, k: '4/3', obst: null,
    };
    const fMHz = banda.f * 1000;
    if (nivel === 5) {
      const cables = LMR_EJ.filter((m) => coaxial(m).banda[1] >= fMHz);
      for (const s of ['a', 'b']) { delete datos[s].l; datos[s].cable = elegir(cables); datos[s].long = ent(5, 40); }
    }
    if (nivel === 6) {
      delete datos.a.l;
      datos.a.guia = GUIA_EJ[banda.f]; datos.a.long = ent(20, 80);
      datos.coax = elegir(['LMR-400', 'LMR-600']);
    }
    if (nivel >= 8) {
      datos.pol = elegir(['V', 'H']);
      datos.logK = paso(-5, -3.8, 0.05);
      datos.clima = {
        K: 10 ** datos.logK, dN75: ent(20, 60), R001: ent(20, 60),
        P0: paso(2, 8, 0.01), h0: paso(2.5, 3.5, 0.001),
      };
    }
    if (nivel === 9) {
      const i1 = ent(0, 5), i2 = i1 + ent(1, 2), i3 = i2 + ent(1, 2);
      const mods = [i1, i2, i3].map((i) => CLASES_EJ[i]);
      // Solo separaciones de canal que estén en el cuadro para las tres clases (umbral no derivado)
      const validos = CS_EJ(banda.f).filter((c) => mods.every((m) => valoresETSI(banda.f, m, c)?.derivado === false));
      if (!validos.length) continue;
      const cs = elegir(validos);
      const umb = mods.map((m) => valoresETSI(banda.f, m, cs));
      datos.cap = { cs, alfa: elegir([0.2, 0.25, 0.3, 0.35]), r: elegir([0.8, 0.85, 0.9, 0.95]), objetivo: elegir([99.99, 99.995, 99.999]), mods, umbrales: umb.map((u) => u.rsl), tablas: umb.map((u) => u.tabla) };
    }

    // Sensibilidad: margen en espacio libre entre −5 y 45 dB (niveles 5–7) o entre 15 y 50 dB (nivel 8).
    // Nivel 9: la sensibilidad es el umbral de la modulación 1 (se ajusta después la potencia).
    if (nivel === 9) datos.sens = datos.cap.umbrales[0];
    else {
      const s0 = resolver15({ ...datos, sens: 0 });
      datos.sens = Math.round(s0.prx - (nivel === 8 ? unif(15, 50) : unif(-5, 45)));
      if (datos.sens < -95 || datos.sens > -55) continue;
    }

    if (nivel !== 7) {
      // Terreno plano y antenas que despejan el 60 % de r₁ (J = 0)
      let s = resolver15(datos);
      if (s.estado !== 'despejado') {
        const h = Math.ceil((s.an && R.alturasMinimas(s.an).igual.h + 1) / 5) * 5;
        if (!(h <= 100)) continue;
        datos.a.h = datos.b.h = h;
        s = resolver15(datos);
        if (s.estado !== 'despejado') continue;
      }
      if (s.J !== 0) continue;
      if (nivel === 9) {
        // Potencia (dBm entera) para que la modulación más alta quede en la zona de desvanecimiento
        // profundo de la ec. (7) (margen ≥ At, ec. 12) con una holgura aleatoria
        const At = s.disp?.mp?.At;
        if (!Number.isFinite(At)) continue;
        const ptx = Math.round(unif(At + 0.5, At + 15) + (datos.cap.umbrales[2] - datos.cap.umbrales[0]) - s.margen + s.ptxDbm);
        if (ptx < 0 || ptx > 33) continue;
        datos.p = { v: ptx, u: 'dBm' };
        s = resolver15(datos);
      }
      if (nivel === 5 && !(s.LA > 0 && s.LB > 0)) continue;
      if (nivel === 6 && !(s.ahorro > 0.5 && s.margen > -10 && s.margen < 45)) continue;
      if (nivel === 8 && !dispValida(s.disp)) continue;
      if (nivel === 9) {
        if (!s.dispMods || !s.dispMods.every(dispValida)) continue;
        const Uobj = 100 - datos.cap.objetivo;
        if (!(s.u1 <= Uobj && s.u3 > Uobj)) continue;
        if ([s.u1, s.u2, s.u3].some((u) => Math.abs(u - Uobj) / Uobj < 0.15)) continue;
      }
      return { datos, sol: s };
    }

    // Nivel 7: obstáculo agudo que limita la altura de B en los dos pasos del criterio
    const d1 = paso(Math.ceil(Math.max(0.5, 0.2 * d) * 10) / 10, Math.floor(Math.min(d - 0.5, 0.8 * d) * 10) / 10, 0.1);
    if (!(d1 > 0 && d1 < d)) continue;
    const d1m = d1 * 1000, d2m = (d - d1) * 1000;
    const flecha = R.flechaTierra(d1m, d2m, 4 / 3), r1 = R.radioFresnel(d1m, d2m, fMHz);
    const los = datos.a.h + ((datos.b.h - datos.a.h) * d1) / d;
    const z = Math.round(los - flecha - unif(-0.6, 1.2) * r1);
    if (z < 1) continue;
    datos.obst = { d: d1, z };
    const s = resolver15(datos);
    if (!s.limitaObstaculo || !(s.hB1 >= 1 && s.hB3 >= 1 && s.hBmin <= 200) || Math.abs(s.hB1 - s.hB3) < 0.5 || s.flecha43 < 0.1) continue;
    return { datos, sol: s };
  }
  throw new Error('No se pudo generar el ejercicio');
}

// ---------- Enunciados de los niveles 5 a 9 ----------
const POL_TXT = { V: 'vertical', H: 'horizontal' };
const nomMod = (clase) => CLASES.find((c) => c.clase === clase)?.nombre || clase;
function partesEnunciado15(datos, nivel) {
  const p = datos.p.u === 'W' ? `${n(datos.p.v)} W` : `${n(datos.p.v)} dBm`;
  const ant = (x) => `antena de ${n(x.g, 1)} dBi a ${n(x.h, 0)} m sobre el suelo`;
  const cab = (s) => coaxial(s);
  const fCoax = (ids) => `Atenuación del cable según el fabricante (Times Microwave): α (dB/100 ft) = k₁·√f + k₂·f, con f en MHz; ` +
    [...new Set(ids)].map((id) => `${id}: k₁ = ${n(cab(id).k1, 8)} y k₂ = ${n(cab(id).k2, 8)}`).join('; ') + '. 1 ft = 0,3048 m.';
  const conector = 'Pérdida de cada conector coaxial: 0,05·√f dB, con f en GHz.';
  const enlace = `Radioenlace de ${n(datos.f.v)} GHz entre A y B, separados ${n(datos.d, 1)} km, sobre terreno plano (cota 0 m)` +
    (datos.obst ? ` con un obstáculo agudo («filo de cuchillo») de ${n(datos.obst.z, 0)} m de cota a ${n(datos.obst.d, 1)} km de A` : '') +
    (datos.pol ? `, con polarización ${POL_TXT[datos.pol]}.` : '.');
  const cte = 'Toma c = 299 792 458 m/s (con 3·10⁸ m/s el resultado también se acepta).';
  const partes = [enlace];

  if (nivel === 5) {
    partes.push(
      `Lado A (transmisor): potencia de ${p}, ${ant(datos.a)} y bajada de ${n(datos.a.long, 0)} m de cable coaxial ${datos.a.cable} con un conector en cada extremo.`,
      `Lado B (receptor): ${ant(datos.b)}, bajada de ${n(datos.b.long, 0)} m de cable coaxial ${datos.b.cable} con un conector en cada extremo y sensibilidad de ${n(datos.sens, 0)} dBm.`,
      fCoax([datos.a.cable, datos.b.cable]), conector,
      'El trayecto está despejado (k = 4/3; la línea de visión libra el 60 % de r₁): solo hay pérdidas en espacio libre.', cte);
  } else if (nivel === 6) {
    const g = rectangular(datos.a.guia), mm = (x) => n(x * 25.4, 2);
    partes.push(
      `Lado A (transmisor): potencia de ${p}, ${ant(datos.a)} y bajada de ${n(datos.a.long, 0)} m entre el equipo y la antena. ` +
        `Se comparan dos soluciones: guía de onda rectangular ${g.id} de cobre con una transición guía–coaxial en cada extremo (la que se instala) o cable coaxial ${datos.coax} con un conector en cada extremo.`,
      `Lado B (receptor): ${ant(datos.b)}, ${n(datos.b.l)} dB de pérdidas en cables y conectores y sensibilidad de ${n(datos.sens, 0)} dBm.`,
      `Guía ${g.id} (EIA RS-261): a = ${n(g.a, 3)}″ (${mm(g.a)} mm) y b = ${n(g.b, 3)}″ (${mm(g.b)} mm). Cobre: σ = 1/(1,7241·10⁻⁸ Ω·m) ≈ 5,800·10⁷ S/m; μ₀ = 4π·10⁻⁷ H/m; η = 376,73 Ω.`,
      'Modo TE10 (D. M. Pozar, Microwave Engineering, ec. 3.96): fc = c/(2a); k = 2πf/c; β = √(k² − (π/a)²); Rs = √(2πf·μ₀/(2σ)); αc = Rs·(2bπ² + a³k²)/(a³·b·β·k·η) Np/m; 1 Np = 8,686 dB. Pérdida de cada transición guía–coaxial: 0,25 dB.',
      fCoax([datos.coax]), conector,
      'El trayecto está despejado (k = 4/3; la línea de visión libra el 60 % de r₁): solo hay pérdidas en espacio libre.', cte);
  } else {
    const sensTxt = nivel === 9 ? `sensibilidad de ${n(datos.sens, 0)} dBm (umbral de la modulación 1)` : `sensibilidad de ${n(datos.sens, 0)} dBm`;
    partes.push(
      `Lado A (transmisor): potencia de ${p}, ${n(datos.a.l)} dB de pérdidas en cables y conectores y ${ant(datos.a)}.`,
      `Lado B (receptor): ${ant(datos.b)}, ${n(datos.b.l)} dB de pérdidas y ${sensTxt}.`);
    if (nivel === 7) {
      partes.push(
        'Radio terrestre R = 6371 km; flecha = d₁·d₂/(2·k·R).',
        'Criterio de despeje de la UIT-R P.530-19 (§ 2.2.2.1) para clima templado y obstáculo aislado: paso 1, despejar 1,0·r₁ con k = 4/3; ' +
          'paso 3, despejar 0,0·r₁ (rozando) con kₑ, el valor de k superado el 99,9 % del tiempo: kₑ = 157/(144 + 2670/d), con d en km (ec. 4). ' +
          'La altura mínima de B (con A a la altura del enunciado) es la mayor de las dos.', cte);
    } else {
      const s = resolver15(datos), c = datos.clima;
      partes.push(
        `Clima del punto medio (valores locales): factor geoclimático K = 10^(${n(datos.logK, 2)}), dN₇₅ = ${n(c.dN75, 0)} N e intensidad de lluvia R₀,₀₁ = ${n(c.R001, 0)} mm/h. ` +
          `(P₀ = ${n(c.P0, 2)} % e isoterma de 0 °C h₀ = ${n(c.h0, 3)} km solo intervienen en el método de lluvia y nieve húmeda del § 2.4.2, que no se aplica en este ejercicio.)`,
        `Coeficientes de la UIT-R P.838-3 para ${n(datos.f.v)} GHz y polarización ${POL_TXT[datos.pol]}: k = ${n(s.k838, 5)} y α = ${n(s.alfa838, 4)}.`,
        `${nivel === 9 ? 'Margen de cada modulación: Fᵢ = Prx − umbralᵢ' : 'Margen F = Prx − sensibilidad'}, con pérdidas en espacio libre (el trayecto está despejado con k = 4/3: J = 0).`,
        'Multitrayecto (UIT-R P.530-19, § 2.3.1, con he y hr las cotas de las antenas y ht = 0): εp = |hr − he|/d (mrad); hc = (hr + he)/2 − d²/102 − ht (m); hL = mín(he, hr); ' +
          'vsr = mín[(dN₇₅/50)^1,8·e^(−hc/(2,5·√d)); dN₇₅·d^1,5·f^0,5/24730]; ' +
          'pw = K·d^3,51·(f² + 13)^0,447·10^(−0,376·tanh((hc − 147)/125) − 0,334·εp^0,39 − 0,00027·hL + 17,85·vsr − F/10) % del peor mes (ec. 7; F supera At = 25 + 1,2·log p₀, ec. 12, donde p₀ es pw con F = 0).',
        'Paso al año medio (P.530-19, ec. 24, con la P.841-7, ec. 4: Q₁ = 2,85 y β = 0,13): p = pw/Q con Q = 2,85·p^(−0,13), es decir, p = (pw/2,85)^(1/0,87) %.',
        'Lluvia (P.530-19, § 2.4.1): γR = k·R₀,₀₁^α; r = 1/(0,477·d^0,633·R₀,₀₁^(0,073·α)·f^0,123 − 10,579·(1 − e^(−0,024·d))); A₀,₀₁ = γR·d·r; ' +
          'Ap = A₀,₀₁·C₁·p^(−(C₂ + C₃·log p)), con C₀ = 0,12 + 0,4·[log(f/10)]^0,8 (f ≥ 10 GHz), C₁ = 0,07^C₀·0,12^(1 − C₀), C₂ = 0,855·C₀ + 0,546·(1 − C₀) y C₃ = 0,139·C₀ + 0,043·(1 − C₀). ' +
          'El porcentaje de lluvia es el p para el que Ap = F (raíz de una ecuación de 2.º grado en log p).',
        'Indisponibilidad del año: U = p(multitrayecto) + p(lluvia) (§ 7); año medio de 365,25 días.');
      if (nivel === 9) {
        const cp = datos.cap;
        partes.push(
          `Equipo: separación de canal CS = ${n(cp.cs, 2)} MHz, factor de caída (roll-off) ${n(cp.alfa, 2)} y rendimiento del código r = ${n(cp.r, 2)}: Rb = CS/(1 + roll-off)·log₂M·r.`,
          'Modulaciones (umbral para BER ≤ 10⁻⁶ de la ETSI EN 302 217-2 V3.4.1): ' +
            cp.mods.map((m, i) => `${i + 1}) ${nomMod(m)} (clase ${m}): ${n(cp.umbrales[i], 1)} dBm, cuadro ${cp.tablas[i]}`).join('; ') + '.',
          `Objetivo de disponibilidad: ${n(cp.objetivo, 3)} % del año. Capacidad garantizada: la Rb de la modulación más alta que cumple el objetivo. ` +
            'Capacidad media con modulación adaptativa: Σ Rbᵢ·(Uᵢ₊₁ − Uᵢ), con las U en tanto por uno y U = 1 después de la modulación 3.');
      }
    }
  }
  return partes;
}

// ---------- Solucionario de los niveles 5 a 9 ----------
function filasSolucionario15(cfg, ids) {
  const preg = preguntasDe(cfg.n), nv = cfg.n;
  const comunes = [['frecuencia (GHz)', (d) => num(d.f.v, 1)], ['potencia', (d) => num(d.p.v, 2)], ['unidad de potencia', (d) => d.p.u, false], ['distancia (km)', (d) => num(d.d, 1)],
    ['ganancia A (dBi)', (d) => num(d.a.g, 1)], ['altura A (m)', (d) => num(d.a.h, 0)], ['ganancia B (dBi)', (d) => num(d.b.g, 1)], ['altura B (m)', (d) => num(d.b.h, 0)],
    ['sensibilidad (dBm)', (d) => num(d.sens, 1)]];
  const lA = ['pérdidas A (dB)', (d) => num(d.a.l, 1)], lB = ['pérdidas B (dB)', (d) => num(d.b.l, 1)];
  const clima = [['polarización', (d) => d.pol, false], ['log K', (d) => num(d.logK, 2)], ['dN75 (N)', (d) => num(d.clima.dN75, 0)], ['R0,01 (mm/h)', (d) => num(d.clima.R001, 0)],
    ['P0 (%)', (d) => num(d.clima.P0, 2)], ['h0 (km)', (d) => num(d.clima.h0, 3)], ['k (P.838)', (d, s) => num(s.k838, 5)], ['α (P.838)', (d, s) => num(s.alfa838, 4)]];
  const extra = {
    5: [['cable A', (d) => d.a.cable, false], ['longitud A (m)', (d) => num(d.a.long, 0)], ['cable B', (d) => d.b.cable, false], ['longitud B (m)', (d) => num(d.b.long, 0)]],
    6: [['guía A', (d) => d.a.guia, false], ['longitud de la bajada A (m)', (d) => num(d.a.long, 0)], ['coaxial comparado', (d) => d.coax, false], lB],
    7: [lA, lB, ['obstáculo: distancia a A (km)', (d) => num(d.obst.d, 1)], ['obstáculo: cota (m)', (d) => num(d.obst.z, 0)]],
    8: [lA, lB, ...clima],
    9: [lA, lB, ...clima, ['CS (MHz)', (d) => num(d.cap.cs, 2)], ['roll-off', (d) => num(d.cap.alfa, 2)], ['rendimiento r', (d) => num(d.cap.r, 2)], ['objetivo (%)', (d) => num(d.cap.objetivo, 3)],
      ...[0, 1, 2].flatMap((i) => [[`modulación ${i + 1}`, (d) => nomMod(d.cap.mods[i]), false], [`umbral ${i + 1} (dBm)`, (d) => num(d.cap.umbrales[i], 1)]])],
  }[nv];
  const cols = [...comunes, ...extra];
  const cab = ['identificador', 'identificador normalizado', ...cols.map((c) => c[0]), ...preg.map((p) => `${p.texto}${p.unidad ? ` (${p.unidad})` : ''}`)];
  cab.numericas = [];
  const numericas = [...cols.map((c, i) => (c[2] === false ? -1 : 2 + i)).filter((i) => i >= 0), ...preg.map((_, i) => 2 + cols.length + i)];
  const filas = [cab];
  for (const id of ids) {
    const { datos, sol } = generarDatos(cfg, id);
    const r = [id, normalizarId(id), ...cols.map((c) => c[1](datos, sol)), ...preg.map((p) => num(sol[p.clave], decimales(p, sol[p.clave])))];
    r.numericas = numericas;
    filas.push(r);
  }
  return filas;
}

// =====================================================================
// Versión 1.5.7: niveles 10 y 11 — orientación de las antenas
// Las dos antenas son parábolas con el diagrama medio de la UIT-R F.1245-3 (D/λ desde la
// ganancia, nota 2: 20·log(D/λ) ≈ Gmáx − 7,7); A apunta al otro extremo y B está mal
// orientada (acimut y elevación mecánicos escritos a mano). Las soluciones salen del estado
// que se carga en la app y de las MISMAS funciones que usa antenasActuales() de app.js:
// geometriaEnlace (apuntamiento.js), gananciaHacia y sumaGanancias (diagramas.js).
// Cada enunciado se resuelve además «a mano» (fórmulas del enunciado y datos tal como se
// escriben) y solo se acepta si esa resolución cae dentro de la mitad de cada tolerancia.
//  · Nivel 10 (vista completa): relieve «pendiente uniforme» entre las cotas de A y B.
//  · Nivel 11 (vista básica): 5,8 GHz, terreno plano, antenas a la misma altura y una
//    tabla de pérdida según los grados fuera del eje, redondeada a 0,1 dB.
// =====================================================================
const BANDAS_10 = [5.8, 7, 11, 13, 18, 23];
const RAD_EJ = Math.PI / 180, DEG_EJ = 180 / Math.PI;
const mod360 = (x) => ((x % 360) + 360) % 360;
const red = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
export const L_POL_11 = 24;                                  // dato redondeado del nivel 11 (la app: 27 − 10·log 2)
const diagramaEj = () => crearDiagramaNorma({ norma: 'F.1245', fuenteDl: 'ganancia' });
// Límite del lóbulo principal de la F.1245-3 (vale para cualquier D/λ; los lóbulos laterales sí dependen de D/λ): φm = (20/(D/λ))·√(Gmáx − G1), G1 = 2 + 15·log(D/λ)
export const phiMEj = (g) => { const dl = dlDesdeGanancia(g); return (20 / dl) * Math.sqrt(Math.max(0, g - (2 + 15 * Math.log10(dl)))); };

// Tabla del nivel 11: pérdida de la antena B según los grados fuera del eje (0° a 6°), del diagrama de la app
export function tablaDesorientacion(g, fMHz = 5800) {
  const d = { ...diagramaEj(), xpd: XPD_DEFECTO };
  return [0, 1, 2, 3, 4, 5, 6].map((psi) => ({ psi, L: red(g - gananciaHacia(d, fMHz, g, { phi: psi, theta: 0, psi }, 'V', XPD_DEFECTO).co, 1) + 0 }));
}

function datosAEstadoAnt(datos) {
  const { a, b } = montarEnlace(datos);
  const e = {
    terreno: datos.nivel === 10 ? 'pendiente' : 'plano',
    a: { nombre: 'Extremo A', lat: a.lat, lon: a.lon, h: datos.a.h, g: datos.a.g, l: datos.a.l, diag: diagramaEj(), apunt: { modo: 'auto' } },
    // Acimut normalizado como en validar() de app.js (((az % 360) + 360) % 360, idempotente): así el estado
    // cargado en la app es bit a bit el que se resuelve aquí
    b: { nombre: 'Extremo B', lat: b.lat, lon: b.lon, h: datos.b.h, g: datos.b.g, l: datos.b.l, diag: diagramaEj(), apunt: { modo: 'manual', az: ((datos.apB.az % 360) + 360) % 360, el: datos.apB.el } },
    f: { ...datos.f }, p: { ...datos.p }, sens: datos.sens, k: '4/3', modelo: 'espacio-libre', gases: false,
    girada: !!datos.girada, xpd: XPD_DEFECTO, verHaz: false,
  };
  if (datos.nivel === 10) e.pendiente = { a: datos.z.a, b: datos.z.b };
  return e;
}

function estadoCoincideAnt(estado, datos) {
  const e = datosAEstadoAnt(datos);
  const igual = (x, y) => Math.abs(Number(x) - Number(y)) < 1e-9;
  const diagOk = (d) => d?.origen === 'norma' && d.norma === 'F.1245' && (d.params?.fuenteDl || 'ganancia') === 'ganancia' && igual(d.xpd ?? XPD_DEFECTO, XPD_DEFECTO);
  let ok = estado.terreno === e.terreno && estado.modelo === 'espacio-libre' && String(estado.k) === '4/3' && !estado.gases &&
    igual(estado.a.lat, e.a.lat) && igual(estado.a.lon, e.a.lon) && igual(estado.b.lat, e.b.lat) && igual(estado.b.lon, e.b.lon) &&
    ['h', 'g', 'l'].every((c) => igual(estado.a[c], e.a[c]) && igual(estado.b[c], e.b[c])) &&
    igual(estado.f.v, e.f.v) && estado.f.u === e.f.u && igual(estado.p.v, e.p.v) && estado.p.u === e.p.u && igual(estado.sens, e.sens) &&
    diagOk(estado.a.diag) && diagOk(estado.b.diag) && estado.a.apunt?.modo !== 'manual' &&
    estado.b.apunt?.modo === 'manual' && igual(estado.b.apunt.az, e.b.apunt.az) && igual(estado.b.apunt.el, e.b.apunt.el) &&
    !!estado.girada === e.girada && igual(estado.xpd, XPD_DEFECTO);
  if (ok && e.pendiente) ok = estado.pendiente && igual(estado.pendiente.a, e.pendiente.a) && igual(estado.pendiente.b, e.pendiente.b);
  return !!ok;
}

// Soluciones de los niveles 10 y 11: mismo camino que app.js (aplicarDiagramas no cambia nada con diagramas de
// norma; antenasActuales con las cotas de los extremos del perfil; presupuesto con L_pol sumada al trayecto)
export function resolverAnt(datos) {
  const est = datosAEstadoAnt(datos);
  const fMHz = R.aMHz(est.f.v, est.f.u), ptxDbm = R.potenciaDbm(est.p.v, est.p.u), k = R.leerK(est.k);
  const dKm = R.distanciaKm(est.a, est.b);
  const perdida = R.perdidasEspacioLibre(dKm, fMHz);
  const pts = puntosPerfil(est.a, est.b, est.terreno, null, est.pendiente).puntos;
  const an = R.analizarPerfil({ perfil: pts, hA: est.a.h, hB: est.b.h, fMHz, k });
  const dif = R.difraccionObstaculoPrincipal(an, fMHz);
  const zA = pts.find((p) => p.z != null)?.z ?? 0, zB = [...pts].reverse().find((p) => p.z != null)?.z ?? 0;
  const geo = geometriaEnlace({ lat: est.a.lat, lon: est.a.lon, cota: zA, h: est.a.h }, { lat: est.b.lat, lon: est.b.lon, cota: zB, h: est.b.h },
    k, est.a.apunt, est.b.apunt);
  const xpd = est.xpd;
  const ga = gananciaHacia({ ...est.a.diag, xpd }, fMHz, est.a.g, geo.dirA, 'V', xpd);
  const gb = gananciaHacia({ ...est.b.diag, xpd }, fMHz, est.b.g, geo.dirB, est.girada ? 'H' : 'V', xpd);
  const lpol = ga.co + gb.co - sumaGanancias(ga, gb, est.girada);
  const pres = R.presupuesto({ ptxDbm, gtx: ga.co, grx: gb.co, ltx: est.a.l, lrx: est.b.l, perdidaTrayecto: perdida + 0 + lpol, sensibilidad: est.sens });
  return {
    perdida, prx: pres.prx, margen: pres.margen, ptxDbm, dKm, estado: an.estado, an, dif, J: dif?.J ?? 0, geo, lpol, gA: ga.co,
    elevA: geo.elAB, elevB: geo.elBA, rumboAB: geo.azAB, rumboBA: geo.azBA,
    psi: geo.dirB.psi, dl: dlDesdeGanancia(est.b.g), gB: gb.co, ldes: est.b.g - gb.co, phiM: phiMEj(est.b.g),
    funciona: pres.margen >= 0 ? 1 : 0,
  };
}

// Resolución «a mano» con las fórmulas del enunciado y los datos tal como se escriben en él
export function resolverAntAMano(datos) {
  const fMHz = R.aMHz(datos.f.v, datos.f.u), P = R.potenciaDbm(datos.p.v, datos.p.u);
  const L = 32.45 + 20 * Math.log10(fMHz) + 20 * Math.log10(datos.d);
  if (datos.nivel === 11) {
    const rumboBA = mod360(datos.rumbo + 180);
    const psi = difAngulo(datos.apB.az, rumboBA);
    const ldes = datos.tabla.find((t) => t.psi === Math.round(psi)).L;
    const gB = datos.b.g - ldes;
    const prx = P - datos.a.l + datos.a.g - L + gB - datos.b.l - (datos.girada ? L_POL_11 : 0);
    const margen = prx - datos.sens;
    return { perdida: L, rumboBA, psi, ldes, gB, prx, margen, funciona: margen >= 0 ? 1 : 0 };
  }
  const HA = datos.z.a + datos.a.h, HB = datos.z.b + datos.b.h, dm = datos.d * 1000, Re = (4 / 3) * R.R_TIERRA_KM * 1000;
  const elevA = ((HB - HA) / dm - dm / (2 * Re)) * DEG_EJ;
  const elevB = ((HA - HB) / dm - dm / (2 * Re)) * DEG_EJ;
  const t1 = datos.apB.el * RAD_EJ, t2 = elevB * RAD_EJ, dphi = (datos.apB.az - datos.rumboBA) * RAD_EJ;
  const psi = Math.acos(Math.min(1, Math.sin(t1) * Math.sin(t2) + Math.cos(t1) * Math.cos(t2) * Math.cos(dphi))) * DEG_EJ;
  const dl = 10 ** ((datos.b.g - 7.7) / 20);
  const gB = datos.b.g - 2.5e-3 * (dl * psi) ** 2;
  const ldes = datos.b.g - gB;
  const lpol = datos.girada ? 27 - 10 * Math.log10(2) : 0;
  const prx = P - datos.a.l + datos.a.g - L + gB - datos.b.l - lpol;
  return { elevA, elevB, psi, dl, gB, ldes, prx, margen: prx - datos.sens, perdida: L };
}

// ¿Se aceptan las respuestas «a mano» con holgura (dentro de la mitad de cada tolerancia)?
function aManoAceptada(datos, sol) {
  const m = resolverAntAMano(datos);
  return preguntasDe(datos.nivel).every((p) => {
    if (p.sino) return m[p.clave] === sol[p.clave];
    const dif = p.ang ? difAngulo(m[p.clave], sol[p.clave]) : Math.abs(m[p.clave] - sol[p.clave]);
    return Number.isFinite(dif) && dif <= 0.5 * tolerancia(p, sol[p.clave]);
  });
}

function generarDatosAnt(nivel, rand) {
  const ent = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const elegir = (arr) => arr[Math.floor(rand() * arr.length)];
  const paso = (a, b, s) => +(a + s * ent(0, Math.round((b - a) / s))).toFixed(6);
  const unif = (a, b) => a + (b - a) * rand();
  for (let intento = 0; intento < 5000; intento++) {
    let datos, margenObj;
    if (nivel === 10) {
      const fb = elegir(BANDAS_10), banda = BANDAS_EJ.find((b) => b.f === fb);
      const d = paso(banda.d[0], banda.d[1], 0.1);
      const g0 = Math.max(25, banda.g[0]), g1 = Math.min(38, banda.g[1]);
      datos = {
        nivel, f: { v: fb, u: 'GHz' },
        p: rand() < 0.5 ? { v: elegir(POTENCIAS_W), u: 'W' } : { v: ent(10, 30), u: 'dBm' },
        d, rumbo: ent(0, 359),
        a: { h: paso(10, 60, 5), g: paso(g0, g1, 0.5), l: paso(0.5, 3, 0.5) },
        b: { h: paso(10, 60, 5), g: paso(g0, g1, 0.5), l: paso(0.5, 3, 0.5) },
        sens: 0, apB: { az: 0, el: 0 },
      };
      // Cotas: pendiente media de hasta el 4 % (elevaciones de unos pocos grados)
      const dz = Math.floor(0.04 * d * 1000);
      const za = ent(50, 900), zb = za + ent(-dz, dz);
      datos.z = { a: za, b: zb };
      datos.modo = elegir(['az', 'el', 'ambos']);
      datos.sg = [rand() < 0.5 ? -1 : 1, rand() < 0.5 ? -1 : 1];
      datos.u = unif(0.3, 0.8); datos.t = unif(0.25, 0.75);
      datos.girada = rand() < 0.25;
      margenObj = unif(-5, 40);
      if (zb < 0) continue;
    } else {
      const banda = BANDAS_EJ.find((b) => b.f === 5.8);
      const h = paso(10, 40, 5);
      datos = {
        nivel, f: { v: 5.8, u: 'GHz' }, p: { v: ent(10, 25), u: 'dBm' },
        d: paso(banda.d[0], banda.d[1], 0.1), rumbo: ent(0, 359),
        a: { h, g: ent(24, 30), l: paso(0.5, 3, 0.5) },
        b: { h, g: ent(24, 30), l: paso(0.5, 3, 0.5) },
        sens: 0,
      };
      datos.dev = ent(1, 5) * (rand() < 0.5 ? -1 : 1);
      datos.apB = { az: mod360(datos.rumbo + 180 + datos.dev), el: 0 };
      datos.girada = rand() < 0.25;
      datos.tabla = tablaDesorientacion(datos.b.g);
      margenObj = unif(-10, 25);
    }
    // Trayecto despejado (60 % de r₁ con k = 4/3): si no, se suben los dos mástiles a la vez
    let s = resolverAnt(datos);
    if (s.estado !== 'despejado') {
      const h = Math.ceil((R.alturasMinimas(s.an).igual.h + 1) / 5) * 5;
      if (!(h <= 100)) continue;
      datos.a.h = datos.b.h = h;
      s = resolverAnt(datos);
      if (s.estado !== 'despejado') continue;
    }
    if (s.J !== 0) continue;
    if (nivel === 10) {
      // Rumbo de B hacia A (2 decimales) y orientación de B: dentro del lóbulo principal (30–80 % de φm)
      datos.rumboBA = red(s.rumboBA, 2);
      const psiT = datos.u * s.phiM, c = Math.cos((datos.t * Math.PI) / 2), sn = Math.sin((datos.t * Math.PI) / 2);
      const daz = datos.modo === 'el' ? 0 : datos.sg[0] * Math.max(0.2, red(datos.modo === 'az' ? psiT : psiT * c, 1));
      const del = datos.modo === 'az' ? 0 : datos.sg[1] * Math.max(0.2, red(datos.modo === 'el' ? psiT : psiT * sn, 1));
      datos.apB = { az: red(mod360(datos.rumboBA + daz), 2), el: red(s.elevB + del, 2) };
      delete datos.u; delete datos.t; delete datos.sg; delete datos.modo;
      s = resolverAnt(datos);
    }
    datos.sens = Math.round(s.prx - margenObj);
    if (datos.sens < -95 || datos.sens > -50) continue;
    s = resolverAnt(datos);
    if (nivel === 10 && !(s.psi >= 0.15 && s.psi < 0.85 * s.phiM)) continue;
    if (nivel === 11 && (Math.abs(s.margen) < 1 || difAngulo(s.rumboBA, mod360(datos.rumbo + 180)) > 0.25)) continue;
    if (!aManoAceptada(datos, s)) continue;
    return { datos, sol: s };
  }
  throw new Error('No se pudo generar el ejercicio');
}

// ---------- Enunciados de los niveles 10 y 11 ----------
const gr = (x, dec = 2) => `${n(x, dec)}°`;
function partesEnunciadoAnt(datos, nivel) {
  const p = datos.p.u === 'W' ? `${n(datos.p.v)} W` : `${n(datos.p.v)} dBm`;
  const fspl = 'Pérdidas en espacio libre: L = 32,45 + 20·log f(MHz) + 20·log d(km).';
  if (nivel === 11) {
    const t = datos.tabla;
    return [
      `Radioenlace de ${n(datos.f.v)} GHz entre A y B, separados ${n(datos.d, 1)} km, sobre terreno plano. Las dos antenas están a ${n(datos.a.h, 0)} m de altura y el trayecto está despejado: solo hay pérdidas en espacio libre.`,
      `Lado A (transmisor): potencia de ${p}, ${n(datos.a.l)} dB de pérdidas en el cable y antena parabólica de ${n(datos.a.g, 0)} dBi, bien orientada hacia B.`,
      `Lado B (receptor): antena parabólica de ${n(datos.b.g, 0)} dBi, ${n(datos.b.l)} dB de pérdidas en el cable y sensibilidad de ${n(datos.sens, 0)} dBm.`,
      `El rumbo de A hacia B es ${gr(datos.rumbo, 0)}. La antena B no está bien orientada: apunta al acimut ${gr(datos.apB.az, 0)} (en horizontal).` +
        (datos.girada ? ' Además, la antena B está girada 90° respecto a la de A (polarización cruzada): eso añade unos 24 dB de pérdida.' : ''),
      fspl,
      'El rumbo de B hacia A es el rumbo inverso: el de A hacia B más o menos 180°. Los grados de desorientación son la diferencia entre el acimut al que apunta B y el rumbo de B hacia A.',
      { tabla: { titulo: `Pérdida de la antena B (${n(datos.b.g, 0)} dBi) según los grados que se aparta de la dirección buena (diagrama de la UIT-R F.1245-3):`,
        cab: ['Grados', 'Pérdida (dB)'], filas: t.map((x) => [`${x.psi}°`, x.L.toFixed(1).replace('.', ',')]) } },
      'Ganancia de B hacia A = ganancia de B − pérdida por desorientación. Potencia recibida = potencia − pérdidas de A + ganancia de A − pérdidas en espacio libre + ganancia de B hacia A − pérdidas de B' +
        (datos.girada ? ' − pérdida por polarización cruzada' : '') + '. Margen = potencia recibida − sensibilidad: el enlace funciona si el margen es positivo.',
    ];
  }
  const ant = (x) => `antena parabólica de ${n(x.g, 1)} dBi en un mástil de ${n(x.h, 0)} m`;
  const partes = [
    `Radioenlace de ${n(datos.f.v)} GHz entre A y B, separados ${n(datos.d, 1)} km. El terreno sube o baja con pendiente uniforme desde la cota de A, ${n(datos.z.a, 0)} m, hasta la de B, ${n(datos.z.b, 0)} m (relieve «Pendiente uniforme» de la app).`,
    `Lado A (transmisor): potencia de ${p}, ${n(datos.a.l)} dB de pérdidas en cables y conectores y ${ant(datos.a)}. La antena A está bien orientada: apunta exactamente a B.`,
    `Lado B (receptor): ${ant(datos.b)}, ${n(datos.b.l)} dB de pérdidas y sensibilidad de ${n(datos.sens, 0)} dBm.`,
    `Rumbos: de A hacia B, ${gr(datos.rumbo, 0)}; de B hacia A, ${gr(datos.rumboBA)} (no son exactamente opuestos por la convergencia de los meridianos). ` +
      `La antena B está mal orientada: su eje apunta al acimut ${gr(datos.apB.az)} y a la elevación ${gr(datos.apB.el)} (positiva hacia arriba).` +
      (datos.girada ? ' Además, la antena B está girada 90° respecto a la de A (polarización cruzada).' : ''),
    'Elevación con que se ve el otro extremo (Tierra de radio efectivo k·R con k = 4/3 y R = 6371 km): θ ≈ Δh/d − d/(2·k·R) en radianes, donde Δh es la altitud de la antena del otro extremo (cota + mástil) menos la de la propia.',
    'Ángulo fuera del eje entre el eje de B (acimut φ₁, elevación θ₁) y la dirección de A (φ₂, θ₂): ψ = arccos(sen θ₁·sen θ₂ + cos θ₁·cos θ₂·cos(φ₁ − φ₂)).',
    'Diagrama de las dos parábolas (UIT-R F.1245-3, lóbulo principal): G(ψ) = Gmáx − 2,5·10⁻³·(D·ψ/λ)², con ψ en grados y D/λ deducido de la ganancia: 20·log(D/λ) ≈ Gmáx − 7,7. La pérdida por desorientación es Gmáx − G(ψ).',
    `${fspl} El trayecto está despejado (k = 4/3; la línea de visión libra el 60 % de r₁): no hay pérdida por difracción.`,
  ];
  if (datos.girada) partes.push('Polarización cruzada (UIT-R F.699-9, rec. 7.1) con una discriminación XPD = 27 dB en las dos antenas: L_pol = −10·log(10^(−XPD/10) + 10^(−XPD/10)) = XPD − 10·log 2.');
  return partes;
}

// ---------- Solucionario de los niveles 10 y 11 ----------
function filasSolucionarioAnt(cfg, ids) {
  const preg = preguntasDe(cfg.n);
  const cols = cfg.n === 10
    ? [['frecuencia (GHz)', (d) => num(d.f.v, 1)], ['potencia', (d) => num(d.p.v, 2)], ['unidad de potencia', (d) => d.p.u, false], ['distancia (km)', (d) => num(d.d, 1)],
      ['cota A (m)', (d) => num(d.z.a, 0)], ['mástil A (m)', (d) => num(d.a.h, 0)], ['ganancia A (dBi)', (d) => num(d.a.g, 1)], ['pérdidas A (dB)', (d) => num(d.a.l, 1)],
      ['cota B (m)', (d) => num(d.z.b, 0)], ['mástil B (m)', (d) => num(d.b.h, 0)], ['ganancia B (dBi)', (d) => num(d.b.g, 1)], ['pérdidas B (dB)', (d) => num(d.b.l, 1)],
      ['sensibilidad (dBm)', (d) => num(d.sens, 0)], ['rumbo A→B (°)', (d) => num(d.rumbo, 0)], ['rumbo B→A (°)', (d) => num(d.rumboBA, 2)],
      ['acimut de B (°)', (d) => num(d.apB.az, 2)], ['elevación de B (°)', (d) => num(d.apB.el, 2)], ['B girada 90°', (d) => (d.girada ? 'sí' : 'no'), false]]
    : [['frecuencia (GHz)', (d) => num(d.f.v, 1)], ['potencia (dBm)', (d) => num(d.p.v, 0)], ['distancia (km)', (d) => num(d.d, 1)], ['altura de las antenas (m)', (d) => num(d.a.h, 0)],
      ['ganancia A (dBi)', (d) => num(d.a.g, 0)], ['pérdidas A (dB)', (d) => num(d.a.l, 1)], ['ganancia B (dBi)', (d) => num(d.b.g, 0)], ['pérdidas B (dB)', (d) => num(d.b.l, 1)],
      ['sensibilidad (dBm)', (d) => num(d.sens, 0)], ['rumbo A→B (°)', (d) => num(d.rumbo, 0)], ['acimut de B (°)', (d) => num(d.apB.az, 0)],
      ['B girada 90°', (d) => (d.girada ? 'sí' : 'no'), false]];
  const cab = ['identificador', 'identificador normalizado', ...cols.map((c) => c[0]), ...preg.map((p) => `${p.texto}${p.unidad ? ` (${p.unidad})` : ''}`)];
  cab.numericas = [];
  const numericas = [...cols.map((c, i) => (c[2] === false ? -1 : 2 + i)).filter((i) => i >= 0),
    ...preg.map((p, i) => (p.sino ? -1 : 2 + cols.length + i)).filter((i) => i >= 0)];
  const filas = [cab];
  for (const id of ids) {
    const { datos, sol } = generarDatos(cfg, id);
    const r = [id, normalizarId(id), ...cols.map((c) => c[1](datos, sol)), ...preg.map((p) => (p.sino ? textoSiNo(sol[p.clave]) : num(sol[p.clave], decimales(p, sol[p.clave]))))];
    r.numericas = numericas;
    filas.push(r);
  }
  return filas;
}

// =====================================================================
// Versión 1.7.9 (R9): niveles 12 y 13, enlace con repetidor activo A–R–B.
// Terreno plano y R en la recta A–B (a d₁ km de A y d₂ de B), con un mástil para sus dos antenas. R transmite con la
// potencia de A, a la misma frecuencia, y recibe con la sensibilidad del enunciado (como el repetidor de la vista básica).
// Nivel 12 (vistas básica y completa): la curvatura de la Tierra tapa el enlace directo (o invade el 60 % de r₁) y se
// calcula el presupuesto de los dos saltos. Nivel 13 (vista completa): margen e indisponibilidad de la P.530 de cada
// salto (como el nivel 8), U = U₁ + U₂, minutos al año y el objetivo del 99,999 %.
// Las soluciones salen por el camino de la app (saltosDesdeEstado, calcularSalto y combinarActivo).
// =====================================================================
export const OBJETIVO_13 = 99.999;
export const MARGEN_13 = [30, 55];
const K_EJ = 4 / 3;
const fmtEj = (x, d = 1) => Number(x).toFixed(d).replace('.', ',');

function posicionR(datos) { return R.destino(A_EJ, 90, datos.d1); }

function datosAEstadoRep(datos) {
  const { a, b } = montarEnlace(datos), r = posicionR(datos);
  const e = {
    terreno: 'plano',
    a: { nombre: 'Extremo A', lat: a.lat, lon: a.lon, h: datos.a.h, g: datos.a.g, l: datos.a.l },
    b: { nombre: 'Extremo B', lat: b.lat, lon: b.lon, h: datos.b.h, g: datos.b.g, l: datos.b.l },
    f: { ...datos.f }, p: { ...datos.p }, sens: datos.sens, k: '4/3', modelo: 'espacio-libre', gases: false,
    r: { activo: true, tipo: 'activo', nombre: 'Repetidor R', lat: r.lat, lon: r.lon, hA: datos.r.h, hB: datos.r.h,
      gA: datos.r.gA, gB: datos.r.gB, lA: datos.r.lA, lB: datos.r.lB, p: null, sens: null, f2: null, ver: 1 },
  };
  if (datos.clima) {
    e.disp = { nieve: false, propios: { ...datos.clima }, objetivo: OBJETIVO_13 };
    e.itm = { pol: datos.pol };
  }
  return e;
}

// La casilla «Con repetidor R» se puede desmarcar para ver el enlace directo: no cuenta como cambio de datos
function estadoCoincideRep(estado, datos) {
  const e = datosAEstadoRep(datos);
  const igual = (x, y) => Math.abs(Number(x) - Number(y)) < 1e-9;
  const r = estado.r || {};
  let ok = estado.terreno === 'plano' && estado.modelo === 'espacio-libre' && String(estado.k) === '4/3' && !estado.gases &&
    ['a', 'b'].every((s) => ['lat', 'lon', 'h', 'g', 'l'].every((c) => igual(estado[s][c], e[s][c])) && !estado[s].diag && estado[s].linea?.modo !== 'calculada') &&
    !estado.girada &&
    igual(estado.f.v, e.f.v) && estado.f.u === e.f.u && igual(estado.p.v, e.p.v) && estado.p.u === e.p.u && igual(estado.sens, e.sens) &&
    r.tipo !== 'pasivo' && ['lat', 'lon', 'hA', 'hB', 'gA', 'gB', 'lA', 'lB'].every((c) => igual(r[c], e.r[c])) &&
    r.p == null && r.sens == null && r.f2 == null && !r.dA && !r.dB;
  if (ok && e.disp) {
    const o = estado.disp?.objetivo;
    ok = estado.disp?.nieve === false && estado.itm?.pol === e.itm.pol && (o == null || igual(o, OBJETIVO_13)) &&
      Object.keys(e.disp.propios).every((k) => igual(estado.disp.propios?.[k], e.disp.propios[k]));
  }
  return ok;
}

// Soluciones por el camino de app.js (recalcularRep): mismos saltos, mismas opciones y el mismo objetivo
export function resolverRep(datos) {
  const est = datosAEstadoRep(datos);
  const rep = normalizarRepetidor(est.r);
  const saltos = saltosDesdeEstado(est, rep);
  const puntos = saltos.map((s) => puntosPerfil(s.a, s.b, 'plano').puntos);
  const opc = { k: K_EJ, modelo: 'espacio-libre', itm: { pol: est.itm?.pol ?? 'V' }, gases: false, datos: null,
    disp: normalizarDisponibilidad(est.disp), antenas: true, p530: null, f: fmtEj };
  const h = saltos.map((s, i) => calcularSalto(s, { ...opc, puntos: puntos[i] }));
  const c = combinarActivo(h[0], h[1], { objetivo: OBJETIVO_13 });
  // Enlace directo A–B (sin repetidor), para la flecha y la visión directa
  const fMHz = R.aMHz(est.f.v, est.f.u);
  const base = puntosPerfil(est.a, est.b, 'plano');
  const an = R.analizarPerfil({ perfil: base.puntos, hA: est.a.h, hB: est.b.h, fMHz, k: K_EJ });
  const dm = (datos.d * 1000) / 2;
  const flechaMedio = R.flechaTierra(dm, dm, K_EJ), losMedio = (datos.a.h + datos.b.h) / 2;
  const sol = {
    est, saltos: h, rep: c, directo: an,
    flechaMedio, losMedio, vision: losMedio > flechaMedio ? 1 : 0,
    perdida1: h[0].resModelo.perdida, prx1: h[0].pres.prx, margen1: h[0].margen,
    perdida2: h[1].resModelo.perdida, prx2: h[1].pres.prx, margen2: h[1].margen,
    margen: c.margen, funciona: c.margen > 0 ? 1 : 0,
    estados: h.map((x) => x.an.estado), J: Math.max(h[0].dif?.J ?? 0, h[1].dif?.J ?? 0),
  };
  if (datos.clima) {
    const o = c.objetivo;
    Object.assign(sol, {
      F1: h[0].ent.F, F2: h[1].ent.F, U1: h[0].disp.indisp, U2: h[1].disp.indisp, U: c.U, minAno: c.min,
      cumple: o.cumple ? 1 : 0, minObj: o.minObj, sobran: o.minObj - c.min, objetivo: o,
      disp: h.map((x) => x.disp), k838: h.map((x) => x.disp.ll.k), alfa838: h.map((x) => x.disp.ll.alfa),
    });
  }
  return sol;
}

// Zona de validez del nivel 13: la del nivel 8, salvo la lluvia por debajo del 0,001 % (extrapolación de la ec. 34,
// inevitable con el 99,999 %: se dice en el enunciado y la app lo avisa)
// y que la ecuación de 2.º grado de la lluvia tenga raíz (con márgenes muy grandes Ap no llega a F: la app toma el vértice)
function dispValida13(d, fGHz) {
  if (!(d && !d.error && d.mp.aplica && d.mp.profundo && d.mp.pAnual > P841_LIM * 1.01 && d.mp.pAnual < 3 &&
    d.ll.p > 0 && d.ll.p <= 1 && d.ll.fuera !== 'alto' && d.ll.fuera !== 'margen' &&
    d.avisos.every((t) => t.startsWith('El margen es tan amplio que la lluvia')))) return false;
  const { C1, C2, C3 } = coeficientesC(fGHz);
  return C2 * C2 - 4 * C3 * Math.log10(d.F / (d.ll.A001 * C1)) > 1e-6;
}

function generarDatosRep(nivel, rand) {
  const ent = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const elegir = (arr) => arr[Math.floor(rand() * arr.length)];
  const paso = (a, b, s) => +(a + s * ent(0, Math.round((b - a) / s))).toFixed(6);
  const unif = (a, b) => a + (b - a) * rand();
  // Nivel 12: enlace directo tapado por la Tierra en el punto medio (3 de cada 4) o con visión directa en todo el
  // trayecto pero sin el 60 % de r₁ libre (1 de cada 4, con antenas más altas). Se decide antes de los intentos.
  const sinVision = nivel === 12 && rand() < 0.75;
  // Nivel 13: la banda y si cumple el objetivo se deciden antes de los intentos, para que salgan unas y otras por igual
  // (con 23 GHz y saltos de 7,5 a 10 km no se puede cumplir sin salir de la rama central de la P.841: no se usa)
  const banda13 = nivel === 13 ? elegir([11, 13, 18]) : null, cumple13 = nivel === 13 && rand() < 0.5;
  for (let intento = 0; intento < 5000; intento++) {
    const fb = banda13 ?? elegir([5.8, 7, 11, 13]), banda = BANDAS_EJ.find((b) => b.f === fb);
    const ant = (h0, h1) => ({ h: paso(h0, h1, 5), g: paso(banda.g[0], banda.g[1], 0.5), l: paso(0.5, 3, 0.5) });
    const [h0, h1] = nivel === 13 ? [20, 80] : sinVision ? [10, 40] : [25, 60];
    let d, d1;
    if (nivel === 12) {
      d = paso(35, 70, 0.1);
      d1 = paso(Math.ceil(0.35 * d * 10) / 10, Math.floor(0.65 * d * 10) / 10, 0.1);
    } else {
      const dmin = Math.max(7.5, banda.d[0]), dmax = Math.min(30, banda.d[1]);
      d1 = paso(dmin, dmax, 0.1);
      d = +(d1 + paso(dmin, dmax, 0.1)).toFixed(1);
    }
    const datos = {
      nivel, f: { v: fb, u: 'GHz' },
      p: rand() < 0.5 ? { v: elegir(POTENCIAS_W), u: 'W' } : { v: ent(10, 30), u: 'dBm' },
      d, d1, d2: +(d - d1).toFixed(1),
      a: ant(h0, h1), b: ant(h0, h1),
      r: { h: 0, gA: paso(banda.g[0], banda.g[1], 0.5), gB: paso(banda.g[0], banda.g[1], 0.5), lA: paso(0.5, 3, 0.5), lB: paso(0.5, 3, 0.5) },
      sens: 0,
    };
    if (nivel === 12) {
      // Lejos del límite, para que la respuesta no dependa de redondeos
      const s0 = resolverRep({ ...datos, r: { ...datos.r, h: 100 } });
      const libre = Math.min(...s0.directo.puntos.slice(1, -1).map((p) => p.despeje));   // línea de visión − (cota + flecha)
      if (sinVision ? !(s0.losMedio - s0.flechaMedio <= -3) : !(libre >= 3 && s0.directo.estado === 'fresnel')) continue;
      datos.r.h = paso(0, 10, 5);   // margen sobre la altura mínima de R (se suma abajo)
    } else {
      datos.pol = elegir(['V', 'H']);
      datos.logK = paso(-5, -3.8, 0.05);
      datos.clima = { K: 10 ** datos.logK, dN75: ent(20, 60), R001: ent(20, 60), P0: paso(2, 8, 0.01), h0: paso(2.5, 3.5, 0.001) };
      datos.r.h = paso(20, 80, 5);
    }
    // Mástil de R: el que despeja el 60 % de r₁ en los dos saltos (redondeado a 5 m), más lo elegido
    const sR = resolverRep({ ...datos, r: { ...datos.r, h: 0 } });
    const hMin = Math.max(R.alturasMinimas(sR.saltos[0].an).b.h, R.alturasMinimas(sR.saltos[1].an).a.h);
    if (nivel === 12) datos.r.h = Math.max(10, Math.ceil((hMin + 1) / 5) * 5) + datos.r.h;
    else if (datos.r.h < hMin + 1) datos.r.h = Math.ceil((hMin + 1) / 5) * 5;
    if (!(datos.r.h <= 100)) continue;
    let s = resolverRep(datos);
    if (s.estados.some((x) => x !== 'despejado')) {
      if (nivel === 12) continue;
      // Nivel 13: se suben los mástiles de A y B (como el nivel 8)
      const h = Math.ceil((Math.max(...s.saltos.map((x) => R.alturasMinimas(x.an).igual.h)) + 1) / 5) * 5;
      if (!(h <= 100)) continue;
      datos.a.h = Math.max(datos.a.h, h); datos.b.h = Math.max(datos.b.h, h); datos.r.h = Math.max(datos.r.h, h);
      s = resolverRep(datos);
      if (s.estados.some((x) => x !== 'despejado')) continue;
    }
    if (s.J !== 0) continue;
    // Sensibilidad: margen del peor salto entre −8 y 25 dB (nivel 12) o entre 25 y 55 dB (nivel 13)
    const prx = Math.min(s.prx1, s.prx2);
    datos.sens = Math.round(prx - (nivel === 12 ? unif(-12, 18) : unif(MARGEN_13[0], MARGEN_13[1])));
    if (datos.sens < -95 || datos.sens > -50) continue;
    s = resolverRep(datos);
    if (nivel === 12) {
      if (Math.abs(s.margen) < 1 || s.vision !== (sinVision ? 0 : 1)) continue;
      return { datos, sol: s };
    }
    if (!s.disp.every((x) => dispValida13(x, fb))) continue;
    // Lejos del límite del objetivo (las U se aceptan con un 5 %)
    if (Math.abs(s.sobran) < 0.15 * s.minAno + 0.1 || !!s.cumple !== cumple13) continue;
    return { datos, sol: s };
  }
  throw new Error('No se pudo generar el ejercicio');
}

// ---------- Enunciados de los niveles 12 y 13 ----------
function partesEnunciadoRep(datos, nivel) {
  const s = resolverRep(datos);
  const p = datos.p.u === 'W' ? `${n(datos.p.v)} W` : `${n(datos.p.v)} dBm`;
  const ant = (x) => `antena de ${n(x.g, 1)} dBi a ${n(x.h, 0)} m sobre el suelo`;
  const r = datos.r;
  const partes = [
    `Radioenlace de ${n(datos.f.v)} GHz entre A y B, separados ${n(datos.d, 1)} km, sobre terreno plano (cota 0 m)${datos.pol ? `, con polarización ${POL_TXT[datos.pol]}` : ''}.`,
    `Lado A (transmisor): potencia de ${p}, ${n(datos.a.l)} dB de pérdidas en cables y conectores y ${ant(datos.a)}.`,
    `Lado B (receptor): ${ant(datos.b)}, ${n(datos.b.l)} dB de pérdidas y sensibilidad de ${n(datos.sens, 0)} dBm.`,
    `${nivel === 12 ? 'El enlace directo A–B no cumple el despeje (el 60 % de r₁ libre): se' : 'Se'} pone un repetidor activo R en la recta A–B, a ${n(datos.d1, 1)} km de A y ${n(datos.d2, 1)} km de B. ` +
      `R tiene dos antenas en un mástil de ${n(r.h, 0)} m: la que mira a A, de ${n(r.gA, 1)} dBi con ${n(r.lA)} dB de pérdidas, y la que mira a B, de ${n(r.gB, 1)} dBi con ${n(r.lB)} dB de pérdidas. ` +
      'R recibe con la misma sensibilidad que B, regenera la señal y la vuelve a transmitir con la misma potencia que A y a la misma frecuencia.',
  ];
  if (nivel === 12) {
    partes.push(
      'Factor de radio terrestre equivalente k = 4/3; radio de la Tierra 6371 km. Flecha de la Tierra en un punto a d₁ y d₂ de los extremos: f = d₁·d₂/(2·k·Rₜ). ' +
        'En el punto medio, la línea de visión entre las antenas está a la media de sus dos alturas. Hay visión directa si la línea de visión pasa por encima de la Tierra (compruébalo en el punto medio).',
      'Los dos saltos del repetidor (A → R y R → B) están despejados (60 % de r₁ libre con k = 4/3): solo tienen pérdidas en espacio libre, L = 32,45 + 20·log f(MHz) + 20·log d(km).',
      'Margen de cada salto = potencia recibida − sensibilidad. El enlace con repetidor funciona si funcionan los dos saltos: su margen es el menor de los dos.',
      'Toma c = 299 792 458 m/s (con 3·10⁸ m/s el resultado también se acepta).');
    return partes;
  }
  const c = datos.clima;
  const k838 = s.k838.map((x) => n(x, 5)), a838 = s.alfa838.map((x) => n(x, 4));
  const coef = k838[0] === k838[1] && a838[0] === a838[1]
    ? `k = ${k838[0]} y α = ${a838[0]}`
    : `salto 1, k = ${k838[0]} y α = ${a838[0]}; salto 2, k = ${k838[1]} y α = ${a838[1]}`;
  partes.push(
    `Clima de la zona (valores locales, los mismos en los dos saltos): factor geoclimático K = 10^(${n(datos.logK, 2)}), dN₇₅ = ${n(c.dN75, 0)} N e intensidad de lluvia R₀,₀₁ = ${n(c.R001, 0)} mm/h. ` +
      `(P₀ = ${n(c.P0, 2)} % e isoterma de 0 °C h₀ = ${n(c.h0, 3)} km solo intervienen en el método de lluvia y nieve húmeda del § 2.4.2, que no se aplica en este ejercicio.)`,
    `Coeficientes de la UIT-R P.838-3 para ${n(datos.f.v)} GHz y polarización ${POL_TXT[datos.pol]}: ${coef}.`,
    'Margen de cada salto: Fᵢ = Prx − sensibilidad, con pérdidas en espacio libre (los dos saltos están despejados con k = 4/3: J = 0).',
    'Multitrayecto de cada salto (UIT-R P.530-19, § 2.3.1, con d, he y hr las de ese salto: he y hr son las cotas de sus antenas, y ht = 0): εp = |hr − he|/d (mrad); hc = (hr + he)/2 − d²/102 − ht (m); hL = mín(he, hr); ' +
      'vsr = mín[(dN₇₅/50)^1,8·e^(−hc/(2,5·√d)); dN₇₅·d^1,5·f^0,5/24730]; ' +
      'pw = K·d^3,51·(f² + 13)^0,447·10^(−0,376·tanh((hc − 147)/125) − 0,334·εp^0,39 − 0,00027·hL + 17,85·vsr − F/10) % del peor mes (ec. 7; F supera At = 25 + 1,2·log p₀, ec. 12, donde p₀ es pw con F = 0).',
    'Paso al año medio (P.530-19, ec. 24, con la P.841-7, ec. 4: Q₁ = 2,85 y β = 0,13): p = pw/Q con Q = 2,85·p^(−0,13), es decir, p = (pw/2,85)^(1/0,87) %.',
    'Lluvia de cada salto (P.530-19, § 2.4.1): γR = k·R₀,₀₁^α; r = 1/(0,477·d^0,633·R₀,₀₁^(0,073·α)·f^0,123 − 10,579·(1 − e^(−0,024·d))); A₀,₀₁ = γR·d·r; ' +
      'Ap = A₀,₀₁·C₁·p^(−(C₂ + C₃·log p)), con C₀ = 0,12 + 0,4·[log(f/10)]^0,8 (f ≥ 10 GHz), C₁ = 0,07^C₀·0,12^(1 − C₀), C₂ = 0,855·C₀ + 0,546·(1 − C₀) y C₃ = 0,139·C₀ + 0,043·(1 − C₀). ' +
      'El porcentaje de lluvia es el p para el que Ap = F (raíz de una ecuación de 2.º grado en log p). Si sale por debajo del 0,001 %, usa la misma fórmula: la ec. (34) solo está validada hasta el 0,001 %, así que es una extrapolación (la app también lo avisa).',
    'Indisponibilidad de cada salto: Uᵢ = p(multitrayecto) + p(lluvia) (§ 7). El enlace con repetidor se corta si se corta cualquiera de los dos saltos: U = U₁ + U₂. ' +
      `Año medio de 365,25 días (525 960 min). Objetivo: disponibilidad del ${n(OBJETIVO_13, 3)} % («cinco nueves»), es decir, ${n(s.minObj, 2)} min de corte al año como mucho.`);
  return partes;
}

// ---------- Solucionario de los niveles 12 y 13 ----------
function filasSolucionarioRep(cfg, ids) {
  const preg = preguntasDe(cfg.n);
  const cols = [['frecuencia (GHz)', (d) => num(d.f.v, 1)], ['potencia', (d) => num(d.p.v, 2)], ['unidad de potencia', (d) => d.p.u, false],
    ['distancia A–B (km)', (d) => num(d.d, 1)], ['R: distancia a A (km)', (d) => num(d.d1, 1)], ['R: distancia a B (km)', (d) => num(d.d2, 1)],
    ['altura A (m)', (d) => num(d.a.h, 0)], ['ganancia A (dBi)', (d) => num(d.a.g, 1)], ['pérdidas A (dB)', (d) => num(d.a.l, 1)],
    ['altura B (m)', (d) => num(d.b.h, 0)], ['ganancia B (dBi)', (d) => num(d.b.g, 1)], ['pérdidas B (dB)', (d) => num(d.b.l, 1)],
    ['sensibilidad (dBm)', (d) => num(d.sens, 0)], ['mástil de R (m)', (d) => num(d.r.h, 0)],
    ['R hacia A: ganancia (dBi)', (d) => num(d.r.gA, 1)], ['R hacia A: pérdidas (dB)', (d) => num(d.r.lA, 1)],
    ['R hacia B: ganancia (dBi)', (d) => num(d.r.gB, 1)], ['R hacia B: pérdidas (dB)', (d) => num(d.r.lB, 1)]];
  if (cfg.n === 13) cols.push(['polarización', (d) => d.pol, false], ['log K', (d) => num(d.logK, 2)], ['dN75 (N)', (d) => num(d.clima.dN75, 0)], ['R0,01 (mm/h)', (d) => num(d.clima.R001, 0)]);
  const cab = ['identificador', 'identificador normalizado', ...cols.map((c) => c[0]), ...preg.map((p) => `${p.texto}${p.unidad ? ` (${p.unidad})` : ''}`)];
  cab.numericas = [];
  const numericas = [...cols.map((c, i) => (c[2] === false ? -1 : 2 + i)).filter((i) => i >= 0),
    ...preg.map((p, i) => (p.sino ? -1 : 2 + cols.length + i)).filter((i) => i >= 0)];
  const filas = [cab];
  for (const id of ids) {
    const { datos, sol } = generarDatos(cfg, id);
    const r = [id, normalizarId(id), ...cols.map((c) => c[1](datos)), ...preg.map((p) => (p.sino ? textoSiNo(sol[p.clave]) : num(sol[p.clave], decimales(p, sol[p.clave]))))];
    r.numericas = numericas;
    filas.push(r);
  }
  return filas;
}
