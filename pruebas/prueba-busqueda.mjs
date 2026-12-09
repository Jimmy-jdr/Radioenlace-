// Pruebas de la búsqueda automática de R (versión 1.7.8, R6): node pruebas/prueba-busqueda.mjs
// Red simulada (WCS del IGN y Open-Meteo), como la cobertura. Comprueba:
//  1. La malla: elipse con focos A y B (d₁ + d₂ ≤ 1,3·d), ningún salto < 10 % de d, unas 600 posiciones, paso ≥ 100 m,
//     coordenadas con 6 decimales.
//  2. Cada posición = el cálculo de la app con R en ese punto (===): perfiles de los dos saltos por obtenerPerfil()
//     (el camino de descargarPerfilesR) y el enlace por saltosDesdeEstado/calcularSalto/combinarActivo.
//  3. Alturas mínimas: las de radio.alturasMinimas() (60 %) o alturasMinimasP530() (§ 2.2.2.1), redondeadas hacia
//     arriba al decímetro; con ellas se cumple el despeje y con un decímetro menos, no.
//  4. Mástil máximo, saltos de más de 80 km, posiciones sin relieve, terreno plano.
//  5. Orden por cada criterio (y paso al margen sin los mapas de la UIT); recuento; huella.
//  6. Pasivo: desvío en R (desvioEnR) y Nota 1 de la P.530-19 § 2.4.6.4.1 por encima de 5°.
//  7. El relieve pasa al worker (almacenAMensaje → structuredClone → almacenDeMensaje) sin cambiar nada; velocidad.
import fs from 'fs';
import * as R from '../js/radio.js';
import { obtenerPerfil } from '../js/terreno.js';
import * as C from '../js/cobertura.js';
import * as B from '../js/busqueda-r.js';
import * as RP from '../js/repetidor.js';
import { alturasMinimasP530 } from '../js/p530.js';
import { instalarRedSimulada } from './red-simulada.mjs';
instalarRedSimulada();

let fallos = 0, total = 0;
const ok = (n, c, extra = '') => { total++; if (!c) fallos++; console.log(`${c ? 'OK   ' : 'FALLO'} ${n}${extra ? ` (${extra})` : ''}`); };
const datos = JSON.parse(fs.readFileSync(new URL('../datos/uit-espana.json', import.meta.url)));

const EST = {
  a: { nombre: 'Norte', lat: 40.0, lon: -4.75, h: 20, g: 30, l: 1 }, b: { nombre: 'Sur', lat: 40.3, lon: -4.75, h: 20, g: 30, l: 1 },
  f: { v: 5.8, u: 'GHz' }, p: { v: 1, u: 'W' }, sens: -80, k: '4/3',
};
const REP = RP.normalizarRepetidor({ activo: true, lat: 40.15, lon: -4.7, hA: 10, hB: 10 });
const OPC = { k: 4 / 3, modelo: 'espacio-libre', itm: { clima: 5, n0: 301, suelo: 'medio', pol: 'V', tiempo: 50 }, gases: false, datos, disp: { nieve: true, propios: {} }, antenas: true, p530: null };
const OBJ = { objetivo: 99.99 };

// ---------- 1. Malla ----------
const zona = B.zonaBusqueda(EST.a, EST.b);
{
  const d = zona.dKm;
  ok('Elipse: d₁ + d₂ ≤ 1,3·d en todas las posiciones', zona.candidatos.every((c) => c.d1Km + c.d2Km <= 1.3 * d + 1e-12));
  ok('Ningún salto por debajo del 10 % de d', zona.candidatos.every((c) => c.d1Km >= 0.1 * d && c.d2Km >= 0.1 * d));
  ok('Unas 600 posiciones (entre 450 y 650)', zona.candidatos.length >= 450 && zona.candidatos.length <= 650, `${zona.candidatos.length}`);
  ok('Paso ≥ 100 m y área de la elipse / 600', zona.paso >= 100 && Math.abs(zona.paso - Math.sqrt((Math.PI * zona.semiejes[0] * zona.semiejes[1]) / 600)) < 1e-6, `${zona.paso.toFixed(1)} m`);
  ok('Coordenadas con 6 decimales (como las de la app)', zona.candidatos.every((c) => +c.lat.toFixed(6) === c.lat && +c.lon.toFixed(6) === c.lon));
  ok('Semiejes: 1,3·d/2 y √(a² − (d/2)²)', Math.abs(zona.semiejes[0] - 0.65 * d * 1000) < 1e-6 && Math.abs(zona.semiejes[1] - Math.sqrt((0.65 * d * 1000) ** 2 - (d * 500) ** 2)) < 1e-6);
  ok('La caja contiene A, B y todas las posiciones', [EST.a, EST.b, ...zona.candidatos].every((p) => p.lon >= zona.caja[0] && p.lat >= zona.caja[1] && p.lon <= zona.caja[2] && p.lat <= zona.caja[3]));
  const sin = zona.candidatos.filter((c) => Math.abs(c.lon - EST.a.lon) < 1e-9);
  ok('El eje A–B está en la malla (posiciones sobre la recta)', sin.length >= 5, `${sin.length}`);
  const corta = B.zonaBusqueda({ lat: 40, lon: -4.6 }, { lat: 40.009, lon: -4.6 });
  ok('Enlace de 1 km: paso mínimo de 100 m (menos de 600 posiciones)', corta.paso === 100 && corta.candidatos.length > 10 && corta.candidatos.length < 100, `${corta.candidatos.length}`);
  const diag = B.zonaBusqueda({ lat: 40, lon: -4.9 }, { lat: 40.2, lon: -4.6 });
  ok('Enlace en diagonal: misma regla en toda la malla', diag.candidatos.every((c) => c.d1Km + c.d2Km <= 1.3 * diag.dKm + 1e-12 && Math.min(c.d1Km, c.d2Km) >= 0.1 * diag.dKm) && diag.candidatos.length > 450);
}

// ---------- Relieve de la zona ----------
const caja = [zona.caja[0] - 0.005, zona.caja[1] - 0.005, zona.caja[2] + 0.005, zona.caja[3] + 0.005];
const rel = await C.prepararRelieveCaja(caja, { lat: 40.15, lon: -4.75 });
ok('Relieve de la zona: teselas fijas del MDT25', rel.teselas === C.urlsTeselasCaja(caja).length && rel.urls.length >= rel.teselas, `${rel.teselas} teselas`);
const CTX = { est: EST, rep: REP, alm: rel.alm, terreno: 'ign', opc: OPC, objOpc: OBJ, lrx2: null, hMax: 30, hMin: 3 };

// Camino de la app con R en c (perfiles descargados por obtenerPerfil, como descargarPerfilesR)
async function caminoApp(c, ctx, alturas) {
  const rep = { ...ctx.rep, lat: c.lat, lon: c.lon, ...alturas };
  const s = RP.saltosDesdeEstado(ctx.est, rep);
  const modo = ctx.terreno === 'plano' ? 'plano' : 'ign';
  const p = await Promise.all([[ctx.est.a, rep], [rep, ctx.est.b]].map(([x, y]) => obtenerPerfil(x, y, { modo })));
  const pts = p.map((x) => x.puntos);
  const opc = { ...ctx.opc, f: (x, d = 1) => x.toFixed(d).replace('.', ',') };
  if (rep.tipo === 'pasivo') { const r = RP.calcularPasivo(s, opc, pts, ctx.objOpc); return { r, pts, s }; }
  const h = s.map((x, i) => RP.calcularSalto(x, { ...opc, puntos: pts[i] }));
  return { r: RP.combinarActivo(h[0], h[1], ctx.objOpc), pts, s };
}

// ---------- 2 y 3. Cada posición = la app ----------
const t0 = performance.now();
const todos = zona.candidatos.map((c) => B.evaluarCandidato(c, CTX));
const msPorPos = (performance.now() - t0) / todos.length;
const rc = B.recuento(todos);
ok('Recuento: todas las posiciones clasificadas', rc.ok + rc.mastil + rc.faltan + rc.lejos === rc.total && rc.total === zona.candidatos.length, JSON.stringify(rc));
ok('Con este relieve hay posiciones válidas y descartadas por el mástil', rc.ok > 0 && rc.mastil > 0);
const orden = B.ordenarCandidatos(todos, 'indisponibilidad');
const muestra = [...orden.mejores, ...todos.filter((x) => x.estado === 'ok').filter((_, i) => i % 7 === 0).slice(0, 6), ...todos.filter((x) => x.estado === 'mastil').slice(0, 4)];
let iguales = 0, alturasOk = 0, despejeOk = 0, decimetro = 0, nDec = 0;
for (const x of muestra) {
  const { r, pts, s } = await caminoApp(x, CTX, {});
  const an1 = R.analizarPerfil({ perfil: pts[0], hA: s[0].hA, hB: s[0].hB, fMHz: s[0].fMHz, k: OPC.k });
  const an2 = R.analizarPerfil({ perfil: pts[1], hA: s[1].hA, hB: s[1].hB, fMHz: s[1].fMHz, k: OPC.k });
  const m1 = R.alturasMinimas(an1).b.h, m2 = R.alturasMinimas(an2).a.h;
  if (m1 === x.hMinA && m2 === x.hMinB && x.hRA === Math.max(3, Math.ceil(m1 * 10 - 1e-9) / 10) && x.hRB === Math.max(3, Math.ceil(m2 * 10 - 1e-9) / 10)) alturasOk++;
  if (x.estado !== 'ok') continue;
  const { r: r2, pts: q, s: s2 } = await caminoApp(x, CTX, { hA: x.hRA, hB: x.hRB });
  if (r2.margen === x.margen && r2.U === x.U && r2.peor === x.peor && (r2.objetivo?.cumple ?? null) === x.cumple && r2.ev?.titulo === x.titulo) iguales++;
  const d1 = R.analizarPerfil({ perfil: q[0], hA: s2[0].hA, hB: x.hRA, fMHz: s2[0].fMHz, k: OPC.k }).peor.relacion;
  const d2 = R.analizarPerfil({ perfil: q[1], hA: x.hRB, hB: s2[1].hB, fMHz: s2[1].fMHz, k: OPC.k }).peor.relacion;
  if (d1 >= 0.6 - 1e-9 && d2 >= 0.6 - 1e-9) despejeOk++;
  if (x.hRA > 3.05) {
    nDec++;
    const menos = R.analizarPerfil({ perfil: q[0], hA: s2[0].hA, hB: +(x.hRA - 0.1).toFixed(1), fMHz: s2[0].fMHz, k: OPC.k }).peor.relacion;
    if (menos < 0.6) decimetro++;
  }
}
const nOk = muestra.filter((x) => x.estado === 'ok').length;
ok('Alturas mínimas = radio.alturasMinimas() de cada salto (salto 1: .b; salto 2: .a), redondeo al dm y 3 m como mínimo', alturasOk === muestra.length, `${alturasOk}/${muestra.length}`);
ok('Margen, indisponibilidad, salto peor, objetivo y veredicto = la app con R ahí (===)', iguales === nOk, `${iguales}/${nOk}`);
ok('Con esas alturas se cumple el 60 % de r₁ en los dos saltos', despejeOk === nOk, `${despejeOk}/${nOk}`);
ok('Con un decímetro menos (antena hacia A) ya no se cumple', decimetro === nDec && nDec > 0, `${decimetro}/${nDec}`);
ok('Posiciones válidas: mástil ≤ 30 m; descartadas: mástil > 30 m', todos.every((x) => x.estado !== 'ok' || x.mastil <= 30) && todos.every((x) => x.estado !== 'mastil' || x.mastil > 30));

// P.530 § 2.2.2.1 (criterio completo)
{
  const ctx = { ...CTX, opc: { ...OPC, p530: { clima: 'templado', obstaculo: 'aislado' } } };
  const x = B.evaluarCandidato(orden.mejores[0], ctx);
  const { pts, s } = await caminoApp(orden.mejores[0], ctx, {});
  const an = (i) => (k) => R.analizarPerfil({ perfil: pts[i], hA: s[i].hA, hB: s[i].hB, fMHz: s[i].fMHz, k });
  const m1 = alturasMinimasP530({ dKm: R.distanciaKm(s[0].a, s[0].b), clima: 'templado', obstaculo: 'aislado', analizar: an(0), minimas: R.alturasMinimas }).b.h;
  const m2 = alturasMinimasP530({ dKm: R.distanciaKm(s[1].a, s[1].b), clima: 'templado', obstaculo: 'aislado', analizar: an(1), minimas: R.alturasMinimas }).a.h;
  ok('Criterio completo de la P.530-19 § 2.2.2.1: alturas de alturasMinimasP530()', x.hMinA === m1 && x.hMinB === m2, `${m1.toFixed(2)} / ${m2.toFixed(2)} m`);
  const y = B.evaluarCandidato(orden.mejores[0], CTX);
  ok('El criterio completo pide al menos lo mismo que el 60 % (aquí, más)', x.hMinA >= y.hMinA - 1e-9 && x.hMinB >= y.hMinB - 1e-9 && (x.hMinA > y.hMinA || x.hMinB > y.hMinB));
}

// ---------- 4. Mástil, lejos, sin relieve, plano ----------
{
  const bajo = B.evaluarCandidato(orden.mejores[0], { ...CTX, hMax: orden.mejores[0].mastil - 0.1 });
  ok('Mástil máximo por debajo del necesario → descartada («mastil»)', bajo.estado === 'mastil');
  const lejos = B.zonaBusqueda({ lat: 40, lon: -4.6 }, { lat: 41.3, lon: -4.6 });
  const l = lejos.candidatos.find((c) => c.d1Km > 80);
  ok('Salto de más de 80 km → descartada («lejos»), sin relieve', B.evaluarCandidato(l, CTX).estado === 'lejos');
  const vacio = { ...CTX, alm: C.almacenDeMensaje({ fuente: 'mdt25', ign: [], cop: [] }) };
  ok('Sin relieve descargado → «faltan»', B.evaluarCandidato(zona.candidatos[0], vacio).estado === 'faltan');
  const plano = { ...CTX, terreno: 'plano', alm: vacio.alm };
  const tp = zona.candidatos.map((c) => B.evaluarCandidato(c, plano));
  const mejorP = B.ordenarCandidatos(tp, 'mastil').mejores[0];
  const { r } = await caminoApp(mejorP, plano, { hA: mejorP.hRA, hB: mejorP.hRB });
  ok('Terreno plano: sin descargas, todas calculadas, y = la app (===)', tp.every((x) => x.estado !== 'faltan') && r.margen === mejorP.margen && r.U === mejorP.U);
  ok('Terreno plano: el mástil más bajo, cerca del punto medio (Tierra curva con k = 4/3)', Math.abs(mejorP.d1Km - mejorP.d2Km) < 0.2 * zona.dKm, `${mejorP.d1Km.toFixed(2)} + ${mejorP.d2Km.toFixed(2)} km`);
}

// ---------- 5. Orden, criterios, huella ----------
{
  const okL = todos.filter((x) => x.estado === 'ok');
  const m = B.ordenarCandidatos(todos, 'margen');
  ok('Por margen: el mayor margen primero', m.mejores[0].margen === Math.max(...okL.map((x) => x.margen)) && m.mejores.every((x, i, a) => i === 0 || a[i - 1].margen >= x.margen));
  const u = B.ordenarCandidatos(todos, 'indisponibilidad');
  ok('Por indisponibilidad: la menor U primero', u.mejores[0].U === Math.min(...okL.map((x) => x.U)) && u.mejores.every((x, i, a) => i === 0 || a[i - 1].U <= x.U));
  const h = B.ordenarCandidatos(todos, 'mastil');
  ok('Por mástil: el menor primero', h.mejores[0].mastil === Math.min(...okL.map((x) => x.mastil)) && h.mejores.every((x, i, a) => i === 0 || a[i - 1].mastil <= x.mastil));
  ok('Se muestran 5 y solo posiciones válidas', u.mejores.length === 5 && u.mejores.every((x) => x.estado === 'ok') && u.cumplen === okL.length);
  const sinDatos = { ...CTX, opc: { ...OPC, datos: null } };
  const t2 = orden.mejores.map((c) => B.evaluarCandidato(c, sinDatos));
  const o2 = B.ordenarCandidatos(t2, 'indisponibilidad');
  ok('Sin los mapas climáticos de la UIT, la indisponibilidad pasa al margen', o2.criterio === 'margen' && t2.every((x) => x.U == null));
  ok('Empate: decide el mástil más bajo', B.ordenarCandidatos([{ estado: 'ok', margen: 10, mastil: 12, dKm: 5, lat: 1, lon: 1 }, { estado: 'ok', margen: 10, mastil: 8, dKm: 9, lat: 2, lon: 2 }], 'margen').mejores[0].mastil === 8);
  const h0 = B.huellaBusqueda(CTX, 'margen');
  ok('Huella: no cambia al mover R ni sus alturas', h0 === B.huellaBusqueda({ ...CTX, rep: { ...REP, lat: 40.2, lon: -4.8, hA: 50, hB: 12 } }, 'margen'));
  ok('Huella: cambia con la frecuencia, el criterio, el mástil máximo y la ganancia de R', [{ ...CTX, est: { ...EST, f: { v: 7, u: 'GHz' } } }, { ...CTX, hMax: 25 }, { ...CTX, rep: { ...REP, gA: 34 } }].every((c) => B.huellaBusqueda(c, 'margen') !== h0) && B.huellaBusqueda(CTX, 'mastil') !== h0);
}

// ---------- 6. Pasivo ----------
{
  const EST2 = { ...EST, b: { ...EST.b, lat: 40.05, lon: -4.6 }, f: { v: 13, u: 'GHz' }, p: { v: 27, u: 'dBm' }, sens: -75 };
  const REP2 = RP.normalizarRepetidor({ activo: true, tipo: 'pasivo', lat: 40.02, lon: -4.7, hA: 10, hB: 10, gA: 40, gB: 40, lc: 0.5 });
  const z2 = B.zonaBusqueda(EST2.a, EST2.b);
  const rel2 = await C.prepararRelieveCaja([z2.caja[0] - 0.005, z2.caja[1] - 0.005, z2.caja[2] + 0.005, z2.caja[3] + 0.005], EST2.a);
  const ctx = { ...CTX, est: EST2, rep: REP2, alm: rel2.alm };
  const t = z2.candidatos.map((c) => B.evaluarCandidato(c, ctx));
  const okP = t.filter((x) => x.estado === 'ok');
  ok('Pasivo: posiciones válidas', okP.length > 0, `${okP.length}`);
  ok('Pasivo: desvío en R = desvioEnR(A, R, B) y Nota 1 por encima de 5°', okP.every((x) => Math.abs(x.desvio - RP.desvioEnR(EST2.a, x, EST2.b)) < 1e-9 && x.nota1 === (x.desvio > RP.DESVIO_NOTA1)));
  ok('Pasivo: hay posiciones con y sin Nota 1', okP.some((x) => x.nota1) && okP.some((x) => !x.nota1));
  const m = B.ordenarCandidatos(t, 'margen').mejores[0];
  const { r } = await caminoApp(m, ctx, { hA: m.hRA, hB: m.hRB });
  ok('Pasivo: margen e indisponibilidad = calcularPasivo() con R ahí (===)', r.margen === m.margen && r.U === m.U && r.desvio === m.desvio);
}

// ---------- 7. Worker y velocidad ----------
{
  const msg = structuredClone({ ctx: { ...CTX, alm: undefined }, alm: C.almacenAMensaje(rel.alm) });
  const c2 = { ...msg.ctx, alm: C.almacenDeMensaje(msg.alm) };
  const a = orden.mejores.map((c) => B.evaluarCandidato(c, c2)), b = orden.mejores.map((c) => B.evaluarCandidato(c, CTX));
  ok('El relieve y el contexto pasan al worker sin cambiar ningún resultado', JSON.stringify(a) === JSON.stringify(b));
  ok('Velocidad: menos de 40 ms por posición en Node', msPorPos < 40, `${msPorPos.toFixed(1)} ms`);
}

console.log(`\n${total - fallos}/${total} comprobaciones superadas`);
process.exit(fallos ? 1 : 0);
