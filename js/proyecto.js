/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// proyecto.js — Proyecto en archivo (versión 1.7.5): «Guardar proyecto» y «Abrir proyecto…»
// Sin DOM. El archivo (.radioenlace.json, texto JSON legible) lleva TODO el estado de la app tal como
// se guarda en el dispositivo (clave radioenlace-pxp-v1): puntos y nombres, datos, líneas y accesorios,
// diagramas completos (también los de archivo), apuntamiento, repetidor, objetivo, datos climáticos
// propios, capacidad y opciones de la cobertura; y un ejercicio en curso con el identificador y las
// respuestas del alumno (la solución nunca: se genera en el dispositivo). No lleva el relieve (está en
// su propia caché y se vuelve a pedir) ni el mapa de cobertura calculado (se vuelve a calcular).
// Al abrirlo, la app pasa el estado por validar(), como los datos guardados: lo que falte o no valga
// se completa con los valores por defecto. Nada sale del dispositivo.
// =====================================================================

export const FORMATO = 'radioenlace-proyecto';
export const VERSION_FORMATO = 1;
export const MAX_BYTES = 20 * 1024 * 1024;   // un proyecto con varios diagramas de archivo ocupa unos cientos de kB
export const EXTENSION = '.radioenlace.json';

const fechaCorta = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Como en los nombres de los planos y del informe: sin tildes ni paréntesis, hasta tres palabras
const limpiar = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, '')
  .replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).slice(0, 3).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'X';

/** Nombre del archivo: «Nombre de A-Nombre de B_aaaa-mm-dd.radioenlace.json». */
export function nombreProyecto(estado, fecha = new Date()) {
  return `${limpiar(estado?.a?.nombre || 'A')}-${limpiar(estado?.b?.nombre || 'B')}_${fechaCorta(fecha)}${EXTENSION}`;
}

/**
 * Contenido del archivo.
 * @param estado  estado de la app (se copia entero)
 * @param o.app, o.version  nombre y versión de la app; o.vista ('basica' | 'completa'); o.fecha
 */
export function crearProyecto(estado, { app = 'Radioenlace PtP', version = '', vista = 'completa', fecha = new Date() } = {}) {
  const copia = JSON.parse(JSON.stringify(estado));
  return JSON.stringify({
    formato: FORMATO, v: VERSION_FORMATO, app, version, fecha: fecha.toISOString(),
    nota: 'Proyecto de Radioenlace PtP. Ábrelo en la app con «Abrir proyecto…» (pestaña Descargas). No lleva el relieve ni el mapa de cobertura calculado: se vuelven a descargar y a calcular.',
    vista: vista === 'basica' ? 'basica' : 'completa',
    estado: copia,
  }, null, 1);
}

const numero = (x) => typeof x === 'number' && Number.isFinite(x);

/**
 * Lee un archivo de proyecto. Devuelve { estado, vista, version, fecha } o lanza un Error con un mensaje para
 * el usuario. Solo comprueba la forma; validar() de app.js completa y corrige el estado.
 */
export function leerProyecto(texto) {
  if (typeof texto === 'string' && texto.length > MAX_BYTES) throw new Error('el archivo es demasiado grande para ser un proyecto.');
  if (typeof texto !== 'string' || !texto.trim()) throw new Error('el archivo está vacío.');
  let o;
  try { o = JSON.parse(texto.replace(/^﻿/, '')); } catch { throw new Error('no es un proyecto de Radioenlace PtP (el archivo no es JSON válido o está incompleto).'); }
  if (!o || typeof o !== 'object' || o.formato !== FORMATO) throw new Error('no es un proyecto de Radioenlace PtP.');
  if (!Number.isInteger(o.v) || o.v < 1) throw new Error('el proyecto no indica una versión de formato válida.');
  if (o.v > VERSION_FORMATO) throw new Error(`se guardó con una versión más nueva de la app (${o.version || 'desconocida'}): actualiza la app para abrirlo.`);
  const e = o.estado;
  if (!e || typeof e !== 'object' || !e.a || !e.b || !numero(e.a.lat) || !numero(e.a.lon) || !numero(e.b.lat) || !numero(e.b.lon)) {
    throw new Error('el proyecto está dañado: faltan las coordenadas de A o de B.');
  }
  return { estado: e, vista: o.vista === 'basica' ? 'basica' : 'completa', version: typeof o.version === 'string' ? o.version : '', fecha: typeof o.fecha === 'string' ? o.fecha : '' };
}
