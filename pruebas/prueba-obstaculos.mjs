// Pruebas de la versión 1.8.3: árboles y edificios del LiDAR del IGN (js/obstaculos.js) y su uso en el cálculo,
// el veredicto, los pasos, los planos y el informe.
// Ejecutar con:  node pruebas/prueba-obstaculos.mjs
import * as O from '../js/obstaculos.js';
import * as R from '../js/radio.js';
import * as M from '../js/difraccion.js';
import { puntosPerfil, RED } from '../js/terreno.js';
import { obtenerModelo } from '../js/modelos.js';
import { evaluarEnlace } from '../js/veredicto.js';
import { construirPasos } from '../js/explicacion.js';
import { filasInforme, filasPerfil } from '../js/informe.js';
import { generarPDF, generarDXFPerfil, poligonosObstaculo, poligonosEdificio, textoObstaculosPlano } from '../js/planos.js';
import { escalonesEdificio } from '../js/obstaculos.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const f = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d).replace('.', ','));
const casi = (a, b, t = 1e-9) => Math.abs(a - b) <= t;

// ---------------------------------------------------------------------
// Muestreo y tramos de descarga
// ---------------------------------------------------------------------
const a = { lat: 40, lon: -4 }, b = { lat: 40.09, lon: -4 }, c45 = { lat: 40.06, lon: -3.92 };
const recto = puntosPerfil(a, b, 'ign').puntos, diag = puntosPerfil(a, c45, 'ign').puntos;
const ms = O.muestras(recto);
const pasoMax = Math.max(...ms.slice(1).map((m, i) => R.distanciaKm(m, ms[i]) * 1000));
comprobar(`Muestras cada ${O.PASO_MUESTRA} m como mucho a lo largo del trazado (máximo ${f(pasoMax, 2)} m), de A a B`, pasoMax <= O.PASO_MUESTRA + 0.01
  && casi(ms[0].lat, a.lat) && casi(ms[ms.length - 1].lat, b.lat) && ms[ms.length - 1].punto === recto.length - 1);
comprobar('Cada muestra se asigna al punto del perfil más cercano', ms.every((m) => {
  const d = R.distanciaKm(a, m) * 1000; return Math.abs(recto[m.punto].d - d) <= (recto[1].d - recto[0].d) / 2 + 0.5;
}));
for (const [nom, pts, maxT] of [['norte–sur, 10 km', recto, 6], ['en diagonal, 9,5 km', diag, 60]]) {
  const m = O.muestras(pts), ts = O.tramos(m);
  const alineadas = ts.every((t) => t.caja.every((x) => casi(x / O.CELDA, Math.round(x / O.CELDA), 1e-6)));
  const cubren = ts.every((t) => m.slice(t.desde, t.hasta + 1).every((q) => q.lon > t.caja[0] && q.lon < t.caja[2] && q.lat > t.caja[1] && q.lat < t.caja[3]));
  const seguidos = ts.every((t, i) => (i ? t.desde === ts[i - 1].hasta + 1 : t.desde === 0)) && ts[ts.length - 1].hasta === m.length - 1;
  comprobar(`Tramos ${nom}: ${ts.length} cajas de ≤ ${O.MAX_CELDAS} celdas, alineadas a la malla de ${O.CELDA}° y que cubren sus muestras`,
    ts.length <= maxT && ts.every((t) => O.celdas(t.caja) <= O.MAX_CELDAS) && alineadas && cubren && seguidos, `${ts.length} tramos`);
}
const u = O.urlObstaculos('mdsn_v025', O.tramos(ms)[0].caja);
comprobar('Petición al WCS del MDS del IGN: cobertura, EPSG:4258, ArcGrid y anchura y altura enteras de la caja',
  u.startsWith('https://wcs-mds.idee.es/mds?service=WCS&version=1.0.0&request=GetCoverage&coverage=mdsn_v025&crs=EPSG:4258&bbox=') && /&width=\d+&height=\d+&format=ArcGrid$/.test(u), u);
const malla = { ncols: 4, nrows: 2, x0: 0, y0: 0, dx: 1, dy: 1, nodata: -9999, datos: Float32Array.from([1, 2, 3, 4, 5, 6, 7, -9999]) };
comprobar('celdaDe: celda que contiene el punto (fila 0 al norte), null fuera o sin dato', O.celdaDe(malla, 1.5, 0.5) === 1 && O.celdaDe(malla, 0.5, 2.5) === 7 && O.celdaDe(malla, 0.5, 3.5) === null && O.celdaDe(malla, 2.5, 0.5) === null);

// ---------------------------------------------------------------------
// Descarga (fetch simulado, como el servicio: fuera de los obstáculos, 0)
// ---------------------------------------------------------------------
const obst = (cov, lat, lon) => {
  if (Math.abs(lon + 4) > 0.0008) return 0;
  if (cov === 'mdsn_v025' && lat >= 40.03 && lat <= 40.031) return 18;
  if (cov === 'mdsn_v025' && Math.abs(lat - 40.04501) < O.CELDA / 2) return 12;   // un árbol aislado, de una sola celda
  if (cov === 'mdsn_e025' && lat >= 40.06 && lat <= 40.0603) return 25;
  if (cov === 'mdsn_e025' && lat < 40.00005) return 40;                          // el edificio de A (en el extremo)
  return 0;
};
let peticiones = 0, fallar = false;
globalThis.fetch = async (url) => {
  peticiones++;
  if (fallar) return { ok: false, status: 503, text: async () => '' };
  const q = new URL(url).searchParams;
  const [o, s, e, n] = q.get('bbox').split(',').map(Number), w = +q.get('width'), h = +q.get('height'), dx = (e - o) / w;
  const filas = [];
  for (let r = 0; r < h; r++) { const fila = []; for (let c = 0; c < w; c++) fila.push(obst(q.get('coverage'), n - (r + 0.5) * dx, o + (c + 0.5) * dx).toFixed(3)); filas.push(fila.join(' ')); }
  const t = `ncols ${w}\nnrows ${h}\nxllcorner ${o}\nyllcorner ${s}\ncellsize ${dx}\n${filas.join('\n')}\n`;
  return { ok: true, status: 200, text: async () => t };
};
const pts = puntosPerfil(a, b, 'ign').puntos.map((p) => ({ ...p, z: 300 }));
const r = await O.cargarObstaculos(pts);
const conV = pts.filter((p) => p.veg0 > 0), conE = pts.filter((p) => p.edif > 0);
comprobar(`Descarga: ${r.peticiones} peticiones (dos capas por tramo) y sin errores`, r.peticiones === 2 * O.tramos(O.muestras(pts)).length && !r.errores.length && peticiones === r.peticiones);
comprobar('La franja de árboles de 18 m, entre 40,030° y 40,031° de latitud, en los puntos que le tocan', conV.filter((p) => p.veg0 === 18).every((p) => p.lat > 40.0298 && p.lat < 40.0312) && conV.filter((p) => p.veg0 === 18).length >= 4);
const aislado = conV.filter((p) => p.veg0 === 12);
comprobar('El árbol aislado de una sola celda (2,5 m) no se pierde aunque el perfil vaya cada 25 m', aislado.length === 1 && Math.abs(aislado[0].lat - 40.04501) < 0.00025, aislado.map((p) => p.lat.toFixed(5)).join());
comprobar('Edificios de 25 m: z = zT + edif (obstáculo sólido); la vegetación no entra en z', conE.every((p) => p.edif === 25 && p.z === p.zT + 25) && conV.every((p) => p.z === p.zT));
comprobar('En los extremos no hay obstáculo (el edificio de A no cuenta: la antena se mide desde el suelo)', pts[0].edif === 0 && pts[0].z === 300 && pts[pts.length - 1].edif === 0);
const pts2 = puntosPerfil(a, b, 'ign').puntos.map((p) => ({ ...p, z: 300 }));
await O.cargarObstaculos(pts2);
comprobar('Segunda vez, las mismas peticiones salen de la caché en memoria (sin volver a la red)', peticiones === r.peticiones);
// otro trazado (otras cajas: nada en la caché) junto al anterior, que también cruzaría la franja de árboles
const sinRed = puntosPerfil({ lat: 40, lon: -4.0003 }, { lat: 40.0905, lon: -4.0003 }, 'ign').puntos.map((p) => ({ ...p, z: 300 }));
fallar = true;
const rf = await O.cargarObstaculos(sinRed);
fallar = false;
comprobar('Si el servicio falla: aviso, ningún obstáculo y el perfil del MDT intacto', rf.errores.length > 0 && /No se pudieron descargar los árboles y edificios/.test(rf.avisos[0]) && sinRed.every((p) => p.edif === 0 && p.veg0 === 0 && p.z === 300));

// Versión 1.8.4: una petición que el servidor deja colgada ya no bloquea la descarga (límite de espera y reintentos)
{
  const fetchBueno = globalThis.fetch, esperaAntes = RED.espera;
  RED.espera = 60;
  let colgar = 1, intentos = 0;
  globalThis.fetch = (url, opc = {}) => {
    intentos++;
    if (colgar > 0) {
      colgar--;   // esta no contesta nunca: solo termina si se corta por tiempo
      return new Promise((_, no) => opc.signal?.addEventListener('abort', () => no(new DOMException('Cortada', 'AbortError'))));
    }
    return fetchBueno(url, opc);
  };
  const pc = puntosPerfil({ lat: 40, lon: -4.0006 }, { lat: 40.05, lon: -4.0006 }, 'ign').puntos.map((p) => ({ ...p, z: 300 }));
  const t0 = Date.now();
  const rc = await O.cargarObstaculos(pc);
  comprobar('Una petición colgada se corta por tiempo y se repite: la descarga termina completa y sin errores', !rc.errores.length && intentos === rc.peticiones + 1 && pc.some((p) => p.veg0 === 18), `${intentos} intentos, ${Date.now() - t0} ms`);
  colgar = Infinity; intentos = 0;
  const pd = puntosPerfil({ lat: 40, lon: -4.0007 }, { lat: 40.005, lon: -4.0007 }, 'ign').puntos.map((p) => ({ ...p, z: 300 }));
  const rd = await O.cargarObstaculos(pd);
  comprobar(`Si no contesta nunca: ${RED.intentos} intentos por petición, termina con aviso («no respondió») y el perfil del MDT intacto`,
    rd.errores.length === rd.peticiones && intentos === rd.peticiones * RED.intentos && /no respondió en/.test(rd.errores[0]) && /3 intentos/.test(rd.errores[0]) && pd.every((p) => p.z === 300 && p.edif === 0), rd.errores[0]);
  colgar = 0; intentos = 0;
  const rd2 = await O.cargarObstaculos(pd);
  comprobar('Después, al volver a pedirlo, no se reutiliza la petición fallida: se descarga de nuevo y sale bien', !rd2.errores.length && intentos === rd2.peticiones);
  globalThis.fetch = fetchBueno; RED.espera = esperaAntes;
}

// Crecimiento de la vegetación
O.aplicarCrecimiento(pts, 3);
comprobar('Crecimiento de 3 m: se suma solo donde hay árboles', pts.every((p) => (p.veg0 > 0 ? p.veg === p.veg0 + 3 : p.veg === 0)));
O.aplicarCrecimiento(pts, 99);
comprobar(`Crecimiento limitado a ${O.MAX_CRECIMIENTO} m; con 0, la altura del LiDAR`, Math.max(...pts.map((p) => p.veg)) === 18 + O.MAX_CRECIMIENTO && (O.aplicarCrecimiento(pts, 0), pts.every((p) => p.veg === p.veg0)));
const rs = O.resumenObstaculos(pts);
comprobar('Resumen: altura máxima y número de cotas con árboles y con edificios', rs.veg === 18 && rs.edif === 25 && rs.nVeg === conV.length && rs.nEdif === conE.length);

// ---------------------------------------------------------------------
// Análisis: los árboles cuentan en el despeje; la difracción no los ve; los edificios, en todo
// ---------------------------------------------------------------------
const base = { hA: 15, hB: 15, fMHz: 5800, k: 4 / 3 };
const soloArboles = pts.map((p) => ({ ...p, edif: 0, z: p.zT }));
const an = R.analizarPerfil({ perfil: soloArboles, ...base }), anSin = R.analizarPerfil({ perfil: soloArboles, ...base, conVegetacion: false });
const mdt = R.analizarPerfil({ perfil: soloArboles.map((p) => ({ d: p.d, lat: p.lat, lon: p.lon, z: p.zT })), ...base });
comprobar('Con árboles de 18 m (antenas a 15 m), el peor punto son los árboles y el trayecto queda obstruido', an.estado === 'obstruido' && an.peor.causa === 'vegetacion' && an.peor.veg === 18, `${an.estado} · ${an.peor.causa}`);
comprobar('zEf = max(z, zT + veg) + flecha y zSuelo = zT + flecha', an.puntos.every((p, i) => casi(p.zEf, Math.max(soloArboles[i].z, soloArboles[i].zT + (soloArboles[i].veg || 0)) + p.flecha, 1e-9) && casi(p.zSuelo, soloArboles[i].zT + p.flecha, 1e-9)));
comprobar('Sin vegetación, el análisis coincide con el del MDT solo (mismo despeje en todos los puntos)', anSin.estado === mdt.estado && anSin.puntos.every((p, i) => casi(p.despeje, mdt.puntos[i].despeje, 1e-9)));
const difSin = M.difraccionMultiobstaculo(anSin, 5800), difMdt = M.difraccionMultiobstaculo(mdt, 5800);
comprobar('Difracción: la de los árboles (sin vegetación) es la misma que la del MDT: los árboles no suman pérdida', casi(difSin.J, difMdt.J, 1e-9), `${f(difSin.J)} dB`);
const alt = R.alturasMinimas(an), altMdt = R.alturasMinimas(mdt);
comprobar('La altura mínima de las antenas sí tiene en cuenta los árboles (es mayor que con el MDT solo)', alt.igual.h > altMdt.igual.h + 10, `${f(alt.igual.h, 1)} m frente a ${f(altMdt.igual.h, 1)} m`);
const conEdif = pts.map((p) => ({ ...p, veg: 0 }));
const anE = R.analizarPerfil({ perfil: conEdif, ...base });
const difE = M.difraccionMultiobstaculo(anE, 5800);
comprobar('Edificios: el peor punto es el edificio y su difracción sí resta (obstáculo sólido)', anE.peor.causa === 'edificio' && difE.J > difMdt.J + 5, `J = ${f(difE.J)} dB`);
comprobar('Los extremos usan la cota del terreno: y_A = zT(A) + hA', casi(an.yA, 300 + 15) && casi(an.zA, 300));

// Veredicto
const pres = { margen: 20 };
const v1 = evaluarEnlace(pres, an, difSin, f);
comprobar('Veredicto con árboles: «Dudoso: árboles en la línea de visión», sin sumar su pérdida', v1.nivel === 'aviso' && v1.titulo === 'Dudoso: árboles en la línea de visión' && /no calcula la atenuación de los árboles/.test(v1.texto) && /UIT-R P.833-10/.test(v1.texto) && v1.margenCorregido === 20 - difSin.J, v1.titulo);
const v2 = evaluarEnlace({ margen: -5 }, an, difSin, f);
comprobar('Sin margen ni contando sin la vegetación: «Enlace no viable»', v2.nivel === 'mal' && /Incluso sin contar la vegetación/.test(v2.texto));
const v3 = evaluarEnlace(pres, anE, difE, f);
comprobar('Con un edificio, el veredicto de siempre (difracción restada)', v3.titulo !== 'Dudoso: árboles en la línea de visión' && v3.J === difE.J);

// ---------------------------------------------------------------------
// Pasos, planos e informe
// ---------------------------------------------------------------------
const e = { fValor: 5.8, fUnidad: 'GHz', fMHz: 5800, pValor: 20, pUnidad: 'dBm', ptxDbm: 20, gtx: 30, grx: 30, ltx: 1, lrx: 1, sens: -80, hA: 15, hB: 15, k: 4 / 3 };
const dKm = R.distanciaKm(a, b), modelo = obtenerModelo('espacio-libre'), resModelo = modelo.calcular({ dKm, fMHz: 5800, perfil: pts, hA: 15, hB: 15 });
const perfil = { puntos: pts, fuente: { id: 'mdt25', nombre: 'IGN/CNIG · MDT25 (WCS INSPIRE de la IDEE)', resolucion: 'malla de 25 m' }, paso: 25, avisos: [], faltan: 0, porFuente: { mdt25: pts.length }, lidar: { peticiones: r.peticiones, errores: 0 } };
const anC = R.analizarPerfil({ perfil: pts, ...base });
const c = { e, a: { ...a, nombre: 'A' }, b: { ...b, nombre: 'B' }, dKm, modelo, resModelo, pres: R.presupuesto({ ptxDbm: 20, gtx: 30, grx: 30, ltx: 1, lrx: 1, perdidaTrayecto: resModelo.perdida, sensibilidad: -80 }),
  an: anC, dif: M.difraccionMultiobstaculo(R.analizarPerfil({ perfil: pts, ...base, conVegetacion: false }), 5800), perfil };
c.pasos = construirPasos(c, f);
const paso = c.pasos.find((p) => p.id === 'peor');
comprobar('Paso «Despeje en el punto más comprometido»: c = y_LOS − (z + o + h) con la altura del obstáculo', /z \+ o \+ h/.test(paso.formula) && / o = /.test(paso.sustitucion) && /(árboles|edificio) de o = /.test(paso.datos), paso.datos.slice(0, 120));
const poli = poligonosObstaculo(anC.puntos, (p) => p.veg || 0, (x) => x, (y) => y);
comprobar('Planos: un polígono por tramo seguido de árboles (la franja y el árbol aislado)', poli.length === 2 && poli.every((q) => q.length >= 4));
// Versión 1.8.5: los edificios, en escalones (techo plano y paredes verticales); el cálculo no cambia
const tr0 = [{ d: 0, s: 100, e: 0 }, { d: 25, s: 102, e: 10 }, { d: 50, s: 104, e: 12 }, { d: 75, s: 106, e: 0 }];
const esc = escalonesEdificio(tr0, (p) => p.e, (p) => p.s);
comprobar('Escalones: un polígono con techo plano en cada cota (de mitad a mitad entre cotas) y paredes verticales',
  esc.length === 1 && JSON.stringify(esc[0]) === JSON.stringify([[12.5, 101], [12.5, 112], [37.5, 112], [37.5, 116], [62.5, 116], [62.5, 105], [50, 104], [25, 102]]), JSON.stringify(esc));
const esc1 = escalonesEdificio([{ d: 0, s: 50, e: 0 }, { d: 25, s: 50, e: 15 }, { d: 50, s: 50, e: 0 }], (p) => p.e, (p) => p.s);
comprobar('Escalones: un edificio en una sola cota ocupa su tramo entero (25 m), no un pico de 2 m',
  esc1.length === 1 && Math.max(...esc1[0].map((q) => q[0])) - Math.min(...esc1[0].map((q) => q[0])) === 25 && esc1[0].filter((q) => q[1] === 65).length === 2);
comprobar('Escalones: en los extremos del tramo el borde es la propia cota; sin edificios, ningún polígono',
  escalonesEdificio([{ d: 0, s: 0, e: 5 }, { d: 10, s: 0, e: 0 }], (p) => p.e, (p) => p.s)[0][0][0] === 0 && escalonesEdificio(tr0.map((p) => ({ ...p, e: 0 })), (p) => p.e, (p) => p.s).length === 0);
const pe = poligonosEdificio(anC.puntos, (x) => x, (y) => y);
const paredes = pe.reduce((n, q) => n + q.filter((v, i) => i && Math.abs(v[0] - q[i - 1][0]) < 1e-9 && Math.abs(v[1] - q[i - 1][1]) > 1).length, 0);
comprobar('Planos: el bloque de edificios en escalones (con paredes verticales); los árboles siguen en pico', pe.length >= 1 && paredes >= 2 && poli.every((q) => q.every((v, i) => !i || Math.abs(v[0] - q[i - 1][0]) > 1e-9 || Math.abs(v[1] - q[i - 1][1]) < 1e-9 || i === q.length / 2)), `${pe.length} polígonos, ${paredes} paredes`);
const dxf = generarDXFPerfil(c, 10);
comprobar('DXF del perfil: capas VEGETACION y EDIFICIOS declaradas y con polilíneas cerradas', ['VEGETACION', 'EDIFICIOS'].every((k) => dxf.includes(`LAYER\n2\n${k}\n`) && dxf.includes(`POLYLINE\n8\n${k}\n66\n1\n10\n0\n20\n0\n30\n0\n70\n1\n`)));
const pdf = Buffer.from(generarPDF(c, { fecha: new Date(2026, 11, 10) })).toString('latin1');
comprobar('PDF del perfil: rellenos verde y gris de árboles y edificios y la fila del resumen', pdf.includes('0.247 0.608 0.310 rg') && pdf.includes('0.490 0.529 0.565 rg') && pdf.includes('(\\301rboles y edificios) Tj'), '');
comprobar('PDF (1.8.6): la fila «Árboles y edificios» se parte en dos líneas y no se corta con «…»', !pdf.includes('\\205') && /\(LiDAR IGN 2008\\2262015 \\267 [^)]*\) Tj/.test(pdf) && /\([^)]*en el punto cr\\355tico, un edificio\) Tj/.test(pdf));
comprobar('Fila del resumen: alturas máximas y qué hay en el punto crítico', textoObstaculosPlano(pts, anC.peor) === 'LiDAR IGN 2008–2015 · árboles hasta 18,0 m · edificios hasta 25,0 m · en el punto crítico, un edificio', textoObstaculosPlano(pts, anC.peor));
const fp = filasPerfil(anC, perfil);
const iv = fp[0].indexOf('vegetación sobre el suelo (m)'), ie = fp[0].indexOf('edificios sobre el suelo (m)');
comprobar('Informe CSV del perfil: dos columnas más (vegetación y edificios), sin mover las de siempre', iv === 14 && ie === 15 && fp[0][4] === 'cota del terreno (m)'
  && fp.slice(1).some((x) => x[iv] === '18,00') && fp.slice(1).some((x) => x[ie] === '25,00'));
const fpSin = filasPerfil(mdt, { ...perfil, lidar: undefined });
comprobar('Sin árboles ni edificios, las columnas de siempre (14)', fpSin[0].length === 14);
const fi = filasInforme(c).map((x) => x.join(' | '));
comprobar('Informe: fila «Árboles y edificios» con la fuente y el despeje sobre el obstáculo', fi.some((x) => x.includes('Árboles y edificios') && x.includes('LiDAR del IGN')) && fi.some((x) => x.includes('Despeje sobre el obstáculo (c)')));

console.log(`\n${ok} de ${ok + mal} correctas${mal ? ` · ${mal} FALLOS` : ' · Todas las pruebas de árboles y edificios superadas'}`);
process.exit(mal ? 1 : 0);
