// Pruebas de la versión 1.8.5: datos importados dañados o malintencionados (node pruebas/prueba-importacion.mjs)
// Proyectos (.radioenlace.json), enlaces compartidos (?e=, ?z=, ?g=) y las funciones que normalizan cada parte del
// estado al leerlo: con valores de tipo cambiado, infinitos (1e309), NaN, textos, listas enormes, objetos vacíos y
// claves «__proto__», ninguna lanza un error, lo que devuelven tiene la forma y los rangos esperados y no se
// contamina el prototipo de los objetos. La comprobación en el navegador (validar() de app.js con el estado entero)
// está en herramientas/prueba_v26.py.
import * as P from '../js/proyecto.js';
import * as DG from '../js/diagramas.js';
import { codificarDatos, decodificarDatos } from '../js/enlace.js';
import { paramAConfig, configAParam, normalizarConfig, normalizarGenerado, normalizarEjCob } from '../js/ejercicios.js';
import { normalizarCobertura, COB_DEFECTO } from '../js/cobertura.js';
import { normalizarRepetidor, REP_DEFECTO } from '../js/repetidor.js';
import { normalizarDisponibilidad } from '../js/disponibilidad.js';
import { normalizarCapacidad } from '../js/capacidad.js';
import { normalizarLinea } from '../js/lineas.js';
import { parametrosITM, ITM_DEFECTO } from '../js/modelos.js';
import { normalizarObjetivo, normalizarF1703, OBJETIVO_MIN, OBJETIVO_MAX } from '../js/objetivo.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const intenta = (fn) => { try { return { v: fn() }; } catch (e) { return { e: e.message }; } };

// Valores raros que se prueban en cada campo
const RAROS = [undefined, null, '', ' ', 'abc', '12', '1e309', true, false, 0, -1, 1e309, -1e309, NaN, 1e300, -0, [], [1, 2], {}, { v: 1 },
  JSON.parse('{"__proto__": {"contaminado": 1}}'), 'x'.repeat(10000)];
const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const limpio = () => ({}).contaminado === undefined && Object.prototype.contaminado === undefined;

// 1. Proyecto en archivo
const base = { formato: P.FORMATO, v: 1, estado: { a: { lat: 40, lon: -4 }, b: { lat: 40.1, lon: -4.1 } } };
const textos = [
  ['vacío', ''], ['solo espacios', '   \n'], ['no JSON', '{"formato":'], ['JSON nulo', 'null'], ['número', '42'], ['lista', '[1,2,3]'],
  ['otra app', JSON.stringify({ ...base, formato: 'otra-app' })], ['versión de formato texto', JSON.stringify({ ...base, v: '1' })],
  ['versión de formato 0', JSON.stringify({ ...base, v: 0 })], ['versión de formato futura', JSON.stringify({ ...base, v: 99 })],
  ['sin estado', JSON.stringify({ ...base, estado: null })], ['estado lista', JSON.stringify({ ...base, estado: [] })],
  ['lat de A en texto', JSON.stringify({ ...base, estado: { ...base.estado, a: { lat: '40', lon: -4 } } })],
  ['lat de B infinita (1e309)', JSON.stringify(base).replace('"lat":40.1', '"lat":1e309')],
  ['__proto__ en el estado', JSON.stringify(base).replace('"estado":{', '"estado":{"__proto__":{"contaminado":1},')],
];
for (const [nombre, t] of textos) {
  const r = intenta(() => P.leerProyecto(t));
  const debeAbrir = nombre === '__proto__ en el estado';
  comprobar(`Proyecto «${nombre}»: ${debeAbrir ? 'se abre sin contaminar el prototipo' : 'no se abre y da un mensaje para el usuario'}`,
    debeAbrir ? r.v && limpio() : typeof r.e === 'string' && r.e.length > 10 && !/undefined|null|TypeError|Cannot/.test(r.e) && limpio(), r.e || '');
}
comprobar('Proyecto demasiado grande (más de 20 MB): no se lee', /demasiado grande/.test(intenta(() => P.leerProyecto(' '.repeat(P.MAX_BYTES + 1))).e || ''));
comprobar('Proyecto que no es texto (Buffer, objeto): mensaje y sin error de JavaScript',
  [Buffer.from('{}'), {}, 5].every((x) => /vacío/.test(intenta(() => P.leerProyecto(x)).e || '')));
const vista = intenta(() => P.leerProyecto(JSON.stringify({ ...base, vista: '<img src=x>', version: 7, fecha: {} }))).v;
comprobar('Proyecto con vista, versión y fecha de tipo raro: «completa» y textos vacíos', vista?.vista === 'completa' && vista.version === '' && vista.fecha === '');

// 2. Enlaces compartidos ?e= y ?z=
const q = (o) => new URLSearchParams(o);
const roto = [['e', '%%%'], ['e', 'no-es-base64!'], ['e', btoa('{"a":')], ['z', 'AAAA'], ['z', 'x'.repeat(50)], ['e', '']];
for (const [k, v] of roto) {
  const r = await (async () => { try { return { v: await decodificarDatos(q({ [k]: v })) }; } catch (e) { return { e: e.message }; } })();
  comprobar(`Enlace ?${k}=${v.slice(0, 12)}…: o lanza un error (la app abre los últimos datos con su aviso) o no devuelve nada`, r.e !== undefined || r.v === null, r.e || String(r.v));
}
const ida = await codificarDatos({ a: { lat: 40, lon: -4 }, n: 'Ñandú «x»' });
comprobar('Enlace ?z= bueno: ida y vuelta exacta', JSON.stringify(await decodificarDatos(q({ [ida.clave]: ida.valor }))) === JSON.stringify({ a: { lat: 40, lon: -4 }, n: 'Ñandú «x»' }));
const proto = await decodificarDatos(q({ e: Buffer.from('{"__proto__":{"contaminado":1},"a":1}').toString('base64url') }));
comprobar('Enlace con «__proto__»: JSON.parse lo deja como clave propia, sin contaminar el prototipo', proto?.a === 1 && limpio());

// 3. Ejercicio aleatorio ?g=
const g = configAParam({ c: 'ABCDEF', n: 7, s: 1 });
comprobar('?g= bueno: se lee', JSON.stringify(paramAConfig(g)) === JSON.stringify({ v: 1, c: 'ABCDEF', n: 7, s: 1 }));
const gMalos = ['', '%%', 'abc', btoa('null'), btoa('[]'), btoa('{"c":"ABCDE1","n":3}'), btoa('{"c":"ABCDEI","n":3}'), btoa('{"c":"ABCDEF","n":1e309}'), btoa('{"c":"<b>","n":2}')];
comprobar('?g= dañado: null (la app avisa «El enlace del ejercicio no es válido»)', gMalos.slice(0, 7).concat(gMalos.slice(8)).every((t) => paramAConfig(t) === null), gMalos.map((t) => JSON.stringify(paramAConfig(t))).join(' '));
comprobar('?g= con nivel infinito o fuera de 1–13: nivel 1', paramAConfig(gMalos[7])?.n === 1 && normalizarConfig({ c: 'ABCDEF', n: 14 }).n === 1 && normalizarConfig({ c: 'ABCDEF', n: '13' }).n === 13);
comprobar('Ejercicio en curso dañado: null o identificador y respuestas limpios',
  RAROS.every((x) => intenta(() => normalizarGenerado(x)).v === null)
  && JSON.stringify(normalizarGenerado({ c: 'ABCDEF', n: 2, id: '7', resp: { a: 'x'.repeat(50), '<b>': 1, __proto__: { contaminado: 1 } } }).resp) === JSON.stringify({ a: 'x'.repeat(20) }) && limpio());
const ec = intenta(() => normalizarEjCob({ c: 'ABCDEF', n: 1e309, fijos: [{ lat: 'a' }, { lat: 1e309, lon: 0 }, ...Array(50).fill({ lat: 40, lon: -4 })], bOrig: { lat: 1 } })).v;
comprobar('Ejercicio de cobertura dañado: n entre 3 y 8, como mucho 8 puntos y todos con coordenadas finitas, sin bOrig incompleto',
  ec && ec.n >= 3 && ec.n <= 8 && ec.fijos.length <= 8 && ec.fijos.every((p) => finito(p.lat) && finito(p.lon)) && !ec.bOrig, JSON.stringify(ec)?.slice(0, 120));

// 4. Normalizadores de cada parte del estado: nunca lanzan y devuelven valores con su forma
const sinErrores = (fn) => RAROS.every((x) => !intenta(() => fn(x)).e);
const cob = RAROS.map((x) => normalizarCobertura(x ?? undefined));
comprobar('Cobertura: con cualquier valor, sin errores y con radio, h, g, l y opacidad dentro de sus límites',
  sinErrores((x) => normalizarCobertura(x ?? undefined)) && cob.every((c) => finito(c.radio) && c.h >= 0.5 && c.h <= 500 && c.g >= -10 && c.g <= 70 && c.l >= 0 && c.l <= 100 && c.opacidad >= 10 && c.opacidad <= 100));
const cobCampos = normalizarCobertura({ radio: '1e309', h: 1e309, g: 'x', l: -1, opacidad: NaN, rx: '<b>', res: '__proto__' });
comprobar('Cobertura con todos los campos dañados: los de por defecto', cobCampos.h === COB_DEFECTO.h && cobCampos.g === COB_DEFECTO.g && cobCampos.l === COB_DEFECTO.l
  && cobCampos.radio === COB_DEFECTO.radio && cobCampos.res === COB_DEFECTO.res && cobCampos.rx === 'b' && cobCampos.opacidad === COB_DEFECTO.opacidad);
const reps = RAROS.map((x) => intenta(() => normalizarRepetidor(x)));
comprobar('Repetidor: sin errores; con datos dañados, inactivo y con los valores por defecto',
  reps.every((r) => r.v && r.v.activo === false && r.v.hA === REP_DEFECTO.hA && r.v.nombre === 'R'));
const rep = normalizarRepetidor({ activo: true, lat: 40, lon: 1e309, hA: -5, gB: '1e309', nombre: { x: 1 }, dA: { v: 1, origen: 'norma', norma: '<img>' }, apA: { modo: 'manual', az: 1e309 } });
comprobar('Repetidor con coordenadas infinitas: sin posición, inactivo; alturas y ganancias fuera de rango, las de por defecto',
  rep.activo === false && rep.lat === null && rep.hA === REP_DEFECTO.hA && rep.gB === REP_DEFECTO.gB && rep.nombre === 'R' && rep.apA.modo === 'auto');
comprobar('Disponibilidad: sin errores; los parámetros propios solo si son números finitos',
  sinErrores(normalizarDisponibilidad) && Object.values(normalizarDisponibilidad({ propios: { R001: '1e309', N0: NaN, dN1: 'x', sa: [] } }).propios).every(finito));
const caps = RAROS.map((x) => intenta(() => normalizarCapacidad(x)));
comprobar('Capacidad: sin errores y con CS, α, r y objetivo finitos y en su rango', caps.every((r) => r.v && finito(r.v.cs) && r.v.alfa >= 0 && r.v.alfa <= 1 && r.v.r > 0 && r.v.objetivo >= 90 && Array.isArray(r.v.sel)));
const lin = normalizarLinea({ modo: 'calculada', elementos: [...Array(500).fill({ tipo: 'accesorio', id: 'conector-n', n: 1e309 }), { tipo: '__proto__' }, null, 7] });
comprobar('Línea de transmisión: como mucho 30 elementos y nada desconocido', sinErrores(normalizarLinea) && lin.elementos.length <= 30 && lin.elementos.every((e) => e && typeof e.tipo === 'string'));
const itms = RAROS.map((x) => intenta(() => parametrosITM(x && typeof x === 'object' ? x : undefined)));
comprobar('Longley–Rice (ITM): sin errores y con clima, N₀, suelo, polarización y tiempo válidos', itms.every((r) => r.v && finito(r.v.clima) && r.v.n0 >= 250 && r.v.n0 <= 400 && ['H', 'V'].includes(r.v.pol) && finito(r.v.tiempo)));
const itmMal = parametrosITM({ clima: 1e309, n0: '1e309', suelo: 'constructor', pol: 'X', tiempo: 'toString' });
comprobar('ITM con nombres de propiedades de Object («constructor», «toString»): los de por defecto', itmMal.suelo === ITM_DEFECTO.suelo && itmMal.clima === ITM_DEFECTO.clima && itmMal.n0 === ITM_DEFECTO.n0 && itmMal.pol === ITM_DEFECTO.pol && itmMal.tiempo === ITM_DEFECTO.tiempo, JSON.stringify(itmMal));
comprobar('Objetivo de disponibilidad: siempre un número entre el mínimo y el máximo', RAROS.every((x) => { const v = normalizarObjetivo(x); return finito(v) && v >= OBJETIVO_MIN && v <= OBJETIVO_MAX; }));
comprobar('Objetivo de la F.1703: tramo conocido y reparto entre 1 y 100', RAROS.every((x) => { const v = normalizarF1703(x); return ['acceso', 'corta', 'larga'].includes(v.tramo) && v.reparto >= 1 && v.reparto <= 100; }));

// 5. Diagramas de radiación importados en un proyecto (origen «archivo»): los dañados no se usan
const csv = 'NOMBRE;Parábola prueba\nGANANCIA;31,2\nFRECUENCIA;5800\nCORTE;H\n-180;-40\n0;0\n10;-3,5\n180;-40\nCORTE;V\n0;0\n5;-3\n';
const bueno = DG.leerDiagrama(csv, 'prueba.csv');
const dMalos = [
  { v: 1, origen: 'archivo', frecuencias: [{}] },
  { v: 1, origen: 'archivo', frecuencias: [null] },
  { v: 1, origen: 'archivo', frecuencias: [{ fMHz: 'x', cortes: { H: { co: 'x' } } }] },
  { v: 1, origen: 'archivo', frecuencias: [{ fMHz: 5800, cortes: { H: { co: [[0, 'a']] }, V: { co: [] } } }] },
  { v: 1, origen: 'archivo', frecuencias: [{ fMHz: 5800, cortesPol: { V: 7 } }] },
  { v: 1, origen: 'fijo', co: 1e309, x: 0 },
  { v: 1, origen: 'norma', norma: 'constructor', params: '<b>' },
];
for (const [i, d] of dMalos.entries()) {
  const r = intenta(() => { const n = DG.normalizarDiagrama(d); return n ? DG.gananciaHacia(n, 5800, 30, { phi: 10, theta: 1 }, 'V') : null; });
  comprobar(`Diagrama dañado n.º ${i + 1}: no se usa (null) o, si se usa, da una ganancia finita, sin errores`, !r.e && (r.v === null || finito(r.v?.co ?? r.v)), r.e || JSON.stringify(r.v));
}
const gBueno = DG.gananciaHacia(DG.normalizarDiagrama(JSON.parse(JSON.stringify(bueno))), 5800, 31.2, { phi: 0, theta: 0 }, 'V');
comprobar('Diagrama de archivo bueno guardado en un proyecto: se sigue leyendo igual', finito(gBueno?.co ?? gBueno) && DG.archivoValido(JSON.parse(JSON.stringify(bueno))));
// Diagramas de los cuatro formatos leídos y guardados: siguen siendo válidos (no se rechaza ninguno bueno)
import { readFileSync, existsSync } from 'node:fs';
const msi = `NAME Prueba MSI\nFREQUENCY 5800\nGAIN 30 dBi\nHORIZONTAL 360\n${Array.from({ length: 360 }, (_, i) => `${i} ${Math.min(40, (i > 180 ? 360 - i : i) / 3).toFixed(1)}`).join('\n')}\nVERTICAL 360\n${Array.from({ length: 360 }, (_, i) => `${i} ${Math.min(40, (i > 180 ? 360 - i : i) / 2).toFixed(1)}`).join('\n')}\n`;
const ant = Array.from({ length: 720 }, (_, i) => (-Math.min(40, ((i % 360) > 180 ? 360 - (i % 360) : (i % 360)) / 3)).toFixed(1)).join('\n');
const reales = [['msi', msi, 'p.msi'], ['ant', ant, 'p.ant'], ['csv', csv, 'p.csv']];
const adf = new URL('../../verificacion/datos-diagramas/nsma_wg16_99_050_anexo_c.adf', import.meta.url);
if (existsSync(adf)) reales.push(['adf', readFileSync(adf, 'utf8'), 'p.adf']);
const leidos = reales.map(([f, t, n]) => [f, intenta(() => DG.leerDiagrama(t, n))]);
comprobar(`Diagramas leídos de archivo (${leidos.map(([f]) => f).join(', ')}): todos válidos al guardarlos y volver a leerlos`,
  leidos.every(([, r]) => r.v && DG.normalizarDiagrama(JSON.parse(JSON.stringify(r.v))) !== null), leidos.map(([f, r]) => `${f}:${r.e || (DG.archivoValido(JSON.parse(JSON.stringify(r.v))) ? 'ok' : 'NO')}`).join(' '));

comprobar('Al terminar, el prototipo de Object sigue limpio', limpio());
console.log(`\n${ok} de ${ok + mal} correctas${mal ? ` · ${mal} FALLOS` : ' · Todas las pruebas de importación superadas'}`);
process.exit(mal ? 1 : 0);
