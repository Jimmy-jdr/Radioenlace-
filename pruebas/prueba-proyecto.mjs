// Pruebas del proyecto en archivo (versión 1.7.5): node pruebas/prueba-proyecto.mjs
// Nombre del archivo; el contenido lleva el estado entero (también diagramas de archivo completos, el repetidor y un
// ejercicio a medias sin la solución) y se lee igual; archivos que no se abren (vacío, no JSON, de otra app, de una versión
// más nueva, dañado, demasiado grande) con su mensaje; BOM y archivos antiguos con pocos datos.
import * as P from '../js/proyecto.js';
import * as DG from '../js/diagramas.js';
import { normalizarRepetidor } from '../js/repetidor.js';
import { EJEMPLOS } from '../js/ejemplos.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const falla = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

// 1. Nombre del archivo
const f = new Date(2026, 11, 7, 20, 0);
const tal = { a: EJEMPLOS.talavera.a, b: EJEMPLOS.talavera.b };
comprobar('Nombre: nombres de A y B sin tildes ni paréntesis (como los planos), fecha y .radioenlace.json',
  P.nombreProyecto(tal, f) === 'TalaveraDeLa-CerroCruces_2026-12-07.radioenlace.json', P.nombreProyecto(tal, f));
comprobar('Nombre: sin nombre, «A»; sin caracteres raros y hasta tres palabras', P.nombreProyecto({ a: { nombre: '' }, b: { nombre: 'Torre «Ñ» nº 3' } }, f) === 'A-TorreNN_2026-12-07.radioenlace.json',
  P.nombreProyecto({ a: { nombre: '' }, b: { nombre: 'Torre «Ñ» nº 3' } }, f));

// 2. Ida y vuelta con un estado completo
const csv = 'NOMBRE;Parábola prueba\nGANANCIA;31,2\nFRECUENCIA;5800\nCORTE;H\n-180;-40\n0;0\n10;-3,5\n180;-40\nCORTE;V\n0;0\n5;-3\n';
const dArch = DG.leerDiagrama(csv, 'prueba.csv');
const rep = normalizarRepetidor({ activo: true, lat: 40.05, lon: -4.8, hA: 25, gB: 34, f2: 7500, ver: 2 });
rep.dA = DG.crearDiagramaNorma({ norma: 'F.1245', xpd: 27 });
const estado = {
  ejemplo: 'talavera', terreno: 'ign', a: { ...EJEMPLOS.talavera.a, diag: dArch, apunt: { modo: 'manual', az: 12.5, el: -0.3 }, linea: { modo: 'manual', elementos: [] } },
  b: { ...EJEMPLOS.talavera.b, nombre: 'Mi torre', diag: null, apunt: { modo: 'auto' } }, f: { v: 5.8, u: 'GHz' }, p: { v: 0.5, u: 'W' }, sens: -80, k: '4/3',
  modelo: 'longley-rice', itm: { clima: 5, n0: 301, suelo: 'medio', pol: 'H', tiempo: 99 }, r: rep, girada: true, xpd: 25,
  disp: { nieve: true, propios: { R001: 33 }, objetivo: 'f1703', f1703: { tramo: 'corta', reparto: 60 } }, cap: { cs: 56, alfa: 0.25, r: 0.9, objetivo: 99.99, sel: ['4', '6'], umbrales: { 6: -70 } },
  ejercicio: true, generado: { c: 'K7M2QX', n: 2, s: 1, id: '12', resp: { L: '126,4', prx: '-23,4' }, corregido: false },
};
const texto = P.crearProyecto(estado, { app: 'Radioenlace PtP', version: '1.7.5', vista: 'basica', fecha: f });
const o = JSON.parse(texto);
comprobar('Contenido: formato, versión del formato y de la app, fecha y vista', o.formato === P.FORMATO && o.v === 1 && o.version === '1.7.5' && o.fecha === f.toISOString() && o.vista === 'basica');
const r = P.leerProyecto(texto);
comprobar('Ida y vuelta: el estado se recupera idéntico (JSON)', JSON.stringify(r.estado) === JSON.stringify(estado) && r.vista === 'basica' && r.version === '1.7.5');
comprobar('El diagrama de archivo va completo (sus cortes), no como ganancia fija', r.estado.a.diag.origen === 'archivo' && r.estado.a.diag.v === 1 && JSON.stringify(r.estado.a.diag) === JSON.stringify(dArch));
const vuelta = DG.normalizarDiagrama(r.estado.a.diag);
comprobar('…y se puede volver a usar: misma ganancia hacia una dirección', vuelta && DG.gananciaHacia(vuelta, 5800, 31.2, { phi: 5, theta: 0, psi: 5 }, 'V', 27).co === DG.gananciaHacia(dArch, 5800, 31.2, { phi: 5, theta: 0, psi: 5 }, 'V', 27).co);
comprobar('El repetidor, sus diagramas y el salto que se ve viajan', r.estado.r.activo && r.estado.r.dA.norma === 'F.1245' && r.estado.r.f2 === 7500 && r.estado.r.ver === 2);
const g = r.estado.generado;
comprobar('Ejercicio a medias: código, nivel, identificador y respuestas; nada de la solución', g.c === 'K7M2QX' && g.id === '12' && g.resp.prx === '-23,4'
  && Object.keys(g).every((k) => ['v', 'c', 'n', 's', 'id', 'resp', 'corregido'].includes(k)) && !/solucion|"sol"/i.test(texto));
comprobar('El archivo no se ve afectado si después cambia el estado (es una copia)', (() => { const t2 = P.crearProyecto(estado); estado.a.h = 999; const ok2 = !t2.includes('999'); estado.a.h = EJEMPLOS.talavera.a.h; return ok2; })());
comprobar('Texto legible (JSON con sangría) con una nota para quien lo abra', texto.includes('\n "formato"') && /Abrir proyecto/.test(o.nota));

// 3. Archivos que no se abren
comprobar('Vacío', /vacío/.test(falla(() => P.leerProyecto('  '))));
comprobar('No es JSON (o está cortado)', /no es un proyecto/.test(falla(() => P.leerProyecto(texto.slice(0, 200)))));
comprobar('JSON de otra cosa (p. ej. un diagrama o datos sin formato)', /no es un proyecto/.test(falla(() => P.leerProyecto('{"a":{"lat":1}}'))));
comprobar('Versión de formato no válida', /versión de formato/.test(falla(() => P.leerProyecto(JSON.stringify({ ...o, v: 'x' })))));
comprobar('De una versión más nueva de la app: pide actualizarla', /más nueva de la app \(1\.9\.0\): actualiza/.test(falla(() => P.leerProyecto(JSON.stringify({ ...o, v: 2, version: '1.9.0' })))));
comprobar('Dañado: sin coordenadas de B', /dañado/.test(falla(() => P.leerProyecto(JSON.stringify({ ...o, estado: { ...estado, b: { nombre: 'B' } } })))));
comprobar('Demasiado grande', /demasiado grande/.test(falla(() => P.leerProyecto(' '.repeat(P.MAX_BYTES + 1)))));
// 4. Lo que sí se abre
comprobar('Con BOM al principio (editado en el Bloc de notas)', P.leerProyecto('﻿' + texto).estado.a.lat === estado.a.lat);
const minimo = JSON.stringify({ formato: P.FORMATO, v: 1, estado: { a: { lat: 40, lon: -4 }, b: { lat: 40.1, lon: -4 } } });
const m = P.leerProyecto(minimo);
comprobar('Proyecto antiguo o con pocos datos: se abre (validar() de la app completa el resto) y vista completa', m.estado.a.lat === 40 && m.vista === 'completa' && m.version === '');

console.log(mal ? `\n${ok} de ${ok + mal} correctas · ${mal} FALLOS` : `\nTodas las pruebas del proyecto superadas (${ok})`);
process.exit(mal ? 1 : 0);
