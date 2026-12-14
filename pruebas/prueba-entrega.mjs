// Pruebas de la entrega en PDF (node pruebas/prueba-entrega.mjs): 1.8.6 y, desde la 1.8.7, logotipo, una hoja, todo en negro
// y entrega del ejercicio de cobertura
// Decisiones del autor (11-12-2026): la hoja lleva solo los valores del alumno (ni la solución ni la corrección de la
// app) y la app no recalcula nada con ellos. Se comprueba en los 13 niveles: PDF válido, datos de la cabecera, valores
// del alumno tal como los escribió, «sin contestar», ningún valor de la solución, código de comprobación estable y
// sensible a cualquier cambio, nombre del archivo y caracteres que Helvetica no tiene.
import * as E from '../js/ejercicios.js';
import { generarEntregaPDF, codigoEntrega, nombreEntrega, textoPDF, valorAlumno, generarEntregaCobPDF, codigoEntregaCob, nombreEntregaCob, respuestaCob, datosMapaCob } from '../js/entrega.js';
import { VERSION } from '../js/version.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const texto = (bytes) => Buffer.from(bytes).toString('latin1');
// Cadena tal como la escribe pdfCadena (Helvetica WinAnsi): «(» «)» «\» escapados y lo no ASCII en octal
const enPDF = (t) => [...String(t)].map((ch) => {
  const c = ch.codePointAt(0);
  return c === 40 || c === 41 || c === 92 ? `\\${ch}` : c < 32 || c > 126 ? `\\${c.toString(8).padStart(3, '0')}` : ch;
}).join('');
const fecha = new Date(2026, 11, 11, 9, 30);
const PERMITIDOS = '–—…‘’“”•€−≥≤→√×₁₂';   // los que convierte planos.js (WINANSI y SUSTITUIR)

let nivelesBien = 0, sinSolucion = 0, sinRaros = 0;
for (let n = 1; n <= 13; n++) {
  const preg = E.preguntasDe(n);
  const resp = {};
  preg.forEach((p, i) => { if (i % 3 !== 1) resp[p.clave] = p.sino ? '1' : `${100 + i},${i}7`; });   // uno de cada tres sin contestar
  const g = { c: 'ABCDEF', n, s: 0, id: '17', resp };
  const { datos, sol } = E.generarDatos(g, g.id);
  const codigo = await codigoEntrega(g);
  const pdf = texto(generarEntregaPDF(g, datos, { fecha, codigo }));
  const valores = preg.filter((p) => resp[p.clave]).every((p) => pdf.includes(`(${enPDF(valorAlumno(p, resp[p.clave]))}) Tj`));
  const vacios = (pdf.match(/\(sin contestar\) Tj/g) || []).length === preg.filter((p) => !resp[p.clave]).length;
  const cab = ['(17) Tj', '(ABCDEF) Tj', `(${n}) Tj`, '(11/12/2026 09:30) Tj', `(Radioenlace PtP ${VERSION}) Tj`, `(${codigo}) Tj`].every((x) => pdf.includes(x));
  if (pdf.startsWith('%PDF-1.4') && pdf.includes('%%EOF') && valores && vacios && cab) nivelesBien++;
  // Ningún valor de la solución, con los decimales con los que la app la enseña
  const solTxt = preg.filter((p) => !p.sino).map((p) => String(sol[p.clave].toFixed(E.decimales(p, sol[p.clave]))).replace('.', ','));
  if (!/Soluci\\363n/.test(pdf) && solTxt.every((t) => !pdf.includes(`(${t}) Tj`))) sinSolucion++;
  const todo = textoPDF([...E.partesEnunciado(datos, n).flatMap((x) => (typeof x === 'string' ? [x] : [x.tabla.titulo, ...x.tabla.cab, ...x.tabla.filas.flat()])), ...preg.map((p) => p.texto + p.unidad), E.NIVELES[n].titulo].join(' '));
  if ([...todo].every((ch) => ch.codePointAt(0) <= 255 || PERMITIDOS.includes(ch))) sinRaros++;
}
comprobar('Los 13 niveles: PDF válido con la cabecera (alumno, código, nivel, fecha, versión, código de comprobación), los valores tal como se escribieron y «sin contestar»', nivelesBien === 13, `${nivelesBien}/13`);
comprobar('Los 13 niveles: ningún valor de la solución ni la palabra «Solución»', sinSolucion === 13, `${sinSolucion}/13`);
comprobar('Los 13 niveles: enunciados y preguntas sin caracteres que Helvetica no tenga (ni «?» de sustitución)', sinRaros === 13, `${sinRaros}/13`);

// Código de comprobación
const g = { c: 'ABCDEF', n: 1, s: 0, id: '7', resp: { perdida: '126,4', prx: '-23,4', margen: '66,6' } };
const c1 = await codigoEntrega(g), c2 = await codigoEntrega(JSON.parse(JSON.stringify(g)));
comprobar('Código: 12 cifras hexadecimales en tres grupos y siempre el mismo para la misma entrega', /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(c1) && c1 === c2, c1);
const cambia = await Promise.all([{ ...g, resp: { ...g.resp, margen: '66,7' } }, { ...g, id: '8' }, { ...g, c: 'ABCDEG' }, { ...g, n: 2 }, { ...g, resp: { ...g.resp, margen: '' } }].map(codigoEntrega));
comprobar('Código: cambia si cambia un valor, el alumno, el código o el nivel, o si se borra una respuesta', cambia.every((x) => x !== c1) && new Set(cambia).size === cambia.length);
comprobar('Código: no cambia con espacios alrededor ni con respuestas que no son de ese nivel', await codigoEntrega({ ...g, resp: { ...g.resp, perdida: ' 126,4 ', J: '5' } }) === c1);

// Nombre, textos y respuestas de sí/no
comprobar('Nombre del archivo: entrega_<código>_nivel<n>_<alumno>_<fecha>.pdf, con el identificador normalizado (como el solucionario)', nombreEntrega({ c: 'ABCDEF', n: 12, id: 'Nº 4 «Ana»' }, fecha) === 'entrega_ABCDEF_nivel12_4ANA_2026-12-11.pdf', nombreEntrega({ c: 'ABCDEF', n: 12, id: 'Nº 4 «Ana»' }, fecha));
comprobar('Textos: superíndices, subíndices y letras griegas con letras', textoPDF('3·10⁸ m/s, 10⁻⁷, r₁, kₑ, ν, ψ, Δ, Ω, ≈ 5 792') === '3·10^8 m/s, 10^-7, r1, ke, nu, psi, Delta, ohm, ~ 5 792', textoPDF('3·10⁸ m/s, 10⁻⁷, r₁, kₑ, ν, ψ, Δ, Ω, ≈ 5 792'));
comprobar('Sí/no: «Sí» y «No»; los valores, tal cual (como mucho 20 caracteres)', valorAlumno({ sino: true }, '1') === 'Sí' && valorAlumno({ sino: true }, '0') === 'No' && valorAlumno({}, ' 12,5 ') === '12,5' && valorAlumno({}, 'x'.repeat(30)).length === 20 && valorAlumno({}, '') === '');
const pdfAviso = texto(generarEntregaPDF(g, E.generarDatos(g, g.id).datos, { fecha, codigo: c1, cambiado: true }));
comprobar('Si el alumno cambió datos del enunciado en la app, la hoja lo avisa', /cambi\\363 en la app alg\\372n dato/.test(pdfAviso));
// 1.8.7: compatibilidad de los códigos (calculados con la 1.8.6 antes de cambiar nada)
comprobar('Código: el de una entrega de la 1.8.6 sigue siendo el mismo (nivel 1 y nivel 13 sin respuestas)', c1 === 'C937-3F8C-8DFE' && await codigoEntrega({ c: 'K7P2QX', n: 13, s: 0, id: 'Nº 4', resp: {} }) === '8888-6044-B04F', c1);

// 1.8.7: una sola hoja, todo en negro y logotipo
const pagsDe = (pdf) => (pdf.match(/\/Type \/Page\b/g) || []).length;
const sinLogo = (pdf) => pdf.replace(/% logotipo[\s\S]*?% fin del logotipo/g, '');
const colores = (pdf) => [...sinLogo(pdf).matchAll(/([\d.]+) ([\d.]+) ([\d.]+) (rg|RG)/g)].filter((m) => +m[1] || +m[2] || +m[3]);
let unaHoja = 0, negro = 0, logo = 0, sinFondo = 0, letra = 0;
for (let n = 1; n <= 13; n++) {
  const resp = {};
  E.preguntasDe(n).forEach((p, i) => { resp[p.clave] = p.sino ? '0' : `-${1000 + i},${i}75`; });   // todas escritas y largas
  const gg = { c: 'K7P2QX', n, s: 0, id: 'Nº 23 María', resp };
  const pdf = texto(generarEntregaPDF(gg, E.generarDatos(gg, gg.id).datos, { fecha, codigo: await codigoEntrega(gg), cambiado: true }));
  if (pagsDe(pdf) === 1 && (pdf.match(/p\\341gina 1\) Tj/g) || []).length === 1) unaHoja++;
  if (!colores(pdf).length) negro++;
  if ((pdf.match(/% logotipo/g) || []).length === 1 && /% logotipo[\s\S]*0\.051 0\.067 0\.184 rg[\s\S]*% fin del logotipo/.test(pdf)) logo++;
  if (!/ re f\b/.test(sinLogo(pdf))) sinFondo++;
  if ([...sinLogo(pdf).matchAll(/\/F[12] ([\d.]+) Tf/g)].every((m) => +m[1] >= 7)) letra++;
}
comprobar('Los 13 niveles con todas las respuestas escritas (y el aviso de datos cambiados) caben en una sola hoja', unaHoja === 13, `${unaHoja}/13`);
comprobar('Todo el texto y todas las líneas en negro (ningún color fuera del logotipo)', negro === 13, `${negro}/13`);
comprobar('Logotipo en color una vez, dentro del cuadrado oscuro del icono (13, 17, 47)', logo === 13, `${logo}/13`);
comprobar('Sin fondos de color ni rellenos fuera del logotipo', sinFondo === 13, `${sinFondo}/13`);
comprobar('Ningún texto por debajo de 7 pt (el pie; el cuerpo, como poco 8 pt)', letra === 13, `${letra}/13`);
// Si un enunciado no cupiera ni con la letra mínima, pasa de hoja con su pie en cada una (se fuerza con un identificador largo)
const largo = { ...g, n: 13, id: 'x'.repeat(40), resp: {} };
const pdf13 = texto(generarEntregaPDF(largo, E.generarDatos(largo, largo.id).datos, { fecha, codigo: 'X' }));
const paginas = pagsDe(pdf13);
comprobar('Varias páginas si hiciera falta, cada una con su pie «página n»; un identificador largo cabe en la cabecera', paginas >= 1 && (pdf13.match(/p\\341gina \d/g) || []).length === paginas && pdf13.includes(`(${'X'.repeat(40)}) Tj`), `${paginas} páginas`);

// 1.8.7: entrega del ejercicio de cobertura
const params = { a: { lat: 39.96321, lon: -4.83012 }, hA: 30, fMHz: 98.5, ptxDbm: 50, gtx: 6, ltx: 2, rx: { h: 10, g: 0, l: 1 }, sens: -60, radioKm: 25, modelo: 'longley-rice', terreno: 'ign' };
const pts = Array.from({ length: 8 }, (_, k) => ({ k, lat: 39.9 + k * 0.013, lon: -4.9 + k * 0.021, dKm: 3.2 + k * 2.4 }));
const ec = { c: 'Q4M7RT', modo: 'prediccion', n: 8, fijos: null, id: 'Nº 23 María', resp: { 0: '-1', 1: '0', 2: '3', 4: '1', 5: '2', 6: '-1', 7: '2' } };
const cc = await codigoEntregaCob(ec, pts);
const pdfc = texto(generarEntregaCobPDF(ec, pts, { fecha, codigo: cc, params, nombreModelo: 'Longley–Rice (ITM 1.2.2, punto a punto)' }));
const respOk = (pdfc.match(/\/F2 [\d.]+ Tf [\d. ]+ Td \((?:No llega|Llega con)/g) || []).length === Object.keys(ec.resp).length;
comprobar('Cobertura: PDF válido de una hoja con el alumno, el código, la fecha, la versión y el código de comprobación',
  pdfc.startsWith('%PDF-1.4') && pagsDe(pdfc) === 1 && ['(23MARIA) Tj', '(Q4M7RT) Tj', '(13/12/2026 09:30) Tj'.replace('13/12', '11/12'), `(Radioenlace PtP ${VERSION}) Tj`, `(${cc}) Tj`].every((x) => pdfc.includes(x)));
comprobar('Cobertura: cada punto con sus coordenadas (5 decimales, coma) y su distancia a A', pts.every((p) => pdfc.includes(`(P${p.k + 1}) Tj`) && pdfc.includes(`(${p.lat.toFixed(5).replace('.', ',')}) Tj`) && pdfc.includes(`(${p.lon.toFixed(5).replace('.', ',')}) Tj`) && pdfc.includes(`(${p.dKm.toFixed(2).replace('.', ',')}) Tj`)));
comprobar('Cobertura: las respuestas en palabras (en negrita) y «sin contestar» en la que falta', respOk && (pdfc.match(/\(sin contestar\) Tj/g) || []).length === 1 && pdfc.includes('(No llega \\(por debajo de la sensibilidad\\)) Tj'));
comprobar('Cobertura: datos del mapa (frecuencia, receptor, sensibilidad, radio y modelo)', ['(98,5 MHz) Tj', '(-60,0 dBm) Tj', '(25,0 km) Tj'].every((x) => pdfc.includes(x)) && /Longley/.test(pdfc) && datosMapaCob(params).length === 7);
comprobar('Cobertura: sin la palabra «Solución», todo en negro y con el logotipo', !/Soluci\\363n/.test(pdfc) && !colores(pdfc).length && (pdfc.match(/% logotipo/g) || []).length === 1);
const cambiaC = await Promise.all([{ ...ec, resp: { ...ec.resp, 0: '0' } }, { ...ec, id: '24' }, { ...ec, c: 'Q4M7RS' }, { ...ec, modo: 'lectura' }].map((x) => codigoEntregaCob(x, pts)));
const otroPunto = await codigoEntregaCob(ec, pts.map((p, k) => (k ? p : { ...p, lat: p.lat + 0.0001 })));
comprobar('Cobertura: el código es estable y cambia con una respuesta, el alumno, el código, el modo o las coordenadas de un punto',
  cc === await codigoEntregaCob(JSON.parse(JSON.stringify(ec)), pts) && /^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(cc) && [...cambiaC, otroPunto].every((x) => x !== cc) && new Set([...cambiaC, otroPunto]).size === 5, cc);
comprobar('Cobertura: nunca coincide con el código de un nivel con los mismos datos (otra etiqueta)', cc !== await codigoEntrega({ c: 'Q4M7RT', n: 1, id: 'Nº 23 María', resp: {} }));
comprobar('Cobertura: nombre entrega_<código>_cobertura_<alumno>_<fecha>.pdf', nombreEntregaCob(ec, fecha) === 'entrega_Q4M7RT_cobertura_23MARIA_2026-12-11.pdf', nombreEntregaCob(ec, fecha));
comprobar('Cobertura: respuestas en palabras como en el desplegable; vacías o raras, sin texto', respuestaCob('-1') === E.OPCIONES_COB[0].texto && respuestaCob('2') === E.OPCIONES_COB[3].texto && respuestaCob('') === '' && respuestaCob('9') === '' && respuestaCob(undefined) === '');

console.log(`\n${ok} de ${ok + mal} correctas${mal ? ` · ${mal} FALLOS` : ' · Todas las pruebas de la entrega superadas'}`);
process.exit(mal ? 1 : 0);
