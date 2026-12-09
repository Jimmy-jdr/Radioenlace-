// Pruebas del motor del repetidor activo (versión 1.7.3, plan R2–R5; ampliadas en la 1.7.4): node pruebas/prueba-repetidor.mjs
// Datos guardados de R; reparto de los datos en los dos saltos; un salto = camino de app.js reescrito aquí
// (modelo, gases, presupuesto, perfil, difracción, veredicto y P.530); repetidor a mitad de camino en terreno
// plano (+20·log 2 dB en cada salto); enlace completo: peor margen, suma de indisponibilidades, salto que domina,
// objetivo (también con la UIT-R F.1703 y la longitud A–R–B) y dB que faltan o sobran en los dos saltos.
import fs from 'fs';
import * as Rd from '../js/radio.js';
import { puntosPerfil } from '../js/terreno.js';
import { obtenerModelo } from '../js/modelos.js';
import { evaluarEnlace } from '../js/veredicto.js';
import * as D from '../js/disponibilidad.js';
import * as O from '../js/objetivo.js';
import * as RP from '../js/repetidor.js';
import * as DG from '../js/diagramas.js';
import { geometriaEnlace } from '../js/apuntamiento.js';
import { alturasMinimasP530 } from '../js/p530.js';
import { calcularCapacidad, normalizarCapacidad } from '../js/capacidad.js';
import { difraccionMultiobstaculo } from '../js/difraccion.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const datos = JSON.parse(fs.readFileSync(new URL('../datos/uit-espana.json', import.meta.url)));

// 1. Datos de R
const n0 = RP.normalizarRepetidor(undefined);
comprobar('Sin repetidor guardado: inactivo, activo por defecto, 30 m y 30 dBi, sin pérdidas', !n0.activo && n0.tipo === 'activo' && n0.hA === 30 && n0.gB === 30 && n0.lA === 0 && n0.p === null && n0.f2 === null);
const n1 = RP.normalizarRepetidor({ activo: true, lat: 40.1, lon: -4.5, hA: '25', hB: 999, gA: 34, sens: -70, f2: 7000, tipo: 'pasivo', nombre: 'Peñón' });
comprobar('Valores guardados: números de texto, fuera de rango → por defecto, tipo y nombre', n1.activo && n1.hA === 25 && n1.hB === 30 && n1.gA === 34 && n1.sens === -70 && n1.f2 === 7000 && n1.tipo === 'pasivo' && n1.nombre === 'Peñón');
comprobar('Activo sin posición de R → inactivo', !RP.normalizarRepetidor({ activo: true }).activo);

// 2. Reparto de los datos en los saltos
const EST = {
  a: { lat: 40.0, lon: -4.6, h: 30, g: 32, l: 1.5 }, b: { lat: 40.25, lon: -4.6, h: 25, g: 31, l: 2 },
  f: { v: 18, u: 'GHz' }, p: { v: 20, u: 'dBm' }, sens: -72, k: '4/3',
};
const REP = RP.normalizarRepetidor({ activo: true, lat: 40.125, lon: -4.6, hA: 35, hB: 40, gA: 33, gB: 34, lA: 0.5, lB: 0.8 });
const [s1, s2] = RP.saltosDesdeEstado(EST, REP);
comprobar('Salto 1: A transmite con su potencia, R recibe con su antena hacia A y la sensibilidad de Datos', s1.ptxDbm === 20 && s1.gtx === 32 && s1.ltx === 1.5 && s1.hA === 30 && s1.grx === 33 && s1.lrx === 0.5 && s1.hB === 35 && s1.sens === -72 && s1.fMHz === 18000);
comprobar('Salto 2: R transmite (por defecto, la potencia de A) con su antena hacia B; B recibe como siempre', s2.ptxDbm === 20 && s2.gtx === 34 && s2.ltx === 0.8 && s2.hA === 40 && s2.grx === 31 && s2.lrx === 2 && s2.hB === 25 && s2.sens === -72 && s2.fMHz === 18000);
const [, s2b] = RP.saltosDesdeEstado(EST, { ...REP, p: 23, f2: 23000 });
const [s1b] = RP.saltosDesdeEstado(EST, { ...REP, sens: -68 });
comprobar('Potencia y frecuencia propias del 2.º salto; umbral propio de R en el 1.º', s2b.ptxDbm === 23 && s2b.fMHz === 23000 && s1b.sens === -68);

// 3. Un salto por el camino de app.js (reescrito aquí con las mismas funciones que recalcular() y entradaDisponibilidad())
const OPC = { k: 4 / 3, modelo: 'espacio-libre', itm: { clima: 5, n0: 301, suelo: 'medio', pol: 'V', tiempo: 50 }, gases: false, datos, disp: { nieve: true, propios: {} } };
function caminoApp(s, puntos, o) {
  const dKm = Rd.distanciaKm(s.a, s.b), mod = obtenerModelo(o.modelo);
  const res = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm: o.itm });
  const zA = puntos.find((x) => x.z != null).z, zB = [...puntos].reverse().find((x) => x.z != null).z, alt = Math.max(0, (zA + s.hA + zB + s.hB) / 2000);
  let Ag = 0;
  if (o.gases) { const c = D.datosClima(o.datos, D.puntoMedio(s.a, s.b), alt, {}); Ag = D.atenuacionGases({ fGHz: s.fMHz / 1000, dKm, altKm: alt, T: c.T.v, rho: c.rho.v }).A; }
  const pres = Rd.presupuesto({ ptxDbm: s.ptxDbm, gtx: s.gtx, grx: s.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: res.perdida + Ag, sensibilidad: s.sens });
  const an = Rd.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k: o.k });
  const dif = res.incluyeTerreno ? null : difraccionMultiobstaculo(an, s.fMHz);   // 1.7.7: como app.js
  const ev = evaluarEnlace(pres, an, dif, undefined, res);
  let L = res.perdida;
  if (res.incluyeTerreno && res.parametros.tiempo !== 50) L = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm: { ...o.itm, tiempo: 50 } }).perdida;
  const p50 = Rd.presupuesto({ ptxDbm: s.ptxDbm, gtx: s.gtx, grx: s.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: L + Ag, sensibilidad: s.sens });
  const F = p50.margen - (!res.incluyeTerreno && dif ? dif.J : 0);
  const ptos = puntos.filter((p) => p.z != null), ht = ptos.reduce((x, p) => x + p.z, 0) / ptos.length;
  const disp = D.calcularDisponibilidad({ dKm, fGHz: s.fMHz / 1000, pol: o.itm.pol, yA: an.yA, yB: an.yB, ht, F, clima: D.datosClima(o.datos, D.puntoMedio(s.a, s.b), alt, {}), nieve: true });
  return { prx: pres.prx, margen: ev.margenCorregido, J: dif?.J ?? 0, hB: Rd.alturasMinimas(an).b.h, U: disp.indisp, F };
}
const perfilDe = (s, modo, obst) => puntosPerfil(s.a, s.b, modo, obst).puntos;
let iguales = 0, total = 0;
for (const [modo, obst, modelo, gases, tiempo] of [['plano', null, 'espacio-libre', false, 50], ['obstaculo', { d: 6, z: 90 }, 'espacio-libre', true, 50],
  ['obstaculo', { d: 4, z: 140 }, 'longley-rice', false, 99], ['plano', null, 'longley-rice', true, 50]]) {
  for (const s of [s1, s2]) {
    const puntos = perfilDe(s, modo, obst);
    const o = { ...OPC, modelo, gases, itm: { ...OPC.itm, tiempo } };
    const m = RP.calcularSalto(s, { ...o, puntos }), a = caminoApp(s, puntos, o);
    total++;
    if (m.pres.prx === a.prx && m.margen === a.margen && (m.dif?.J ?? 0) === a.J && m.alt.b.h === a.hB && m.disp.indisp === a.U && m.ent.F === a.F) iguales++;
  }
}
comprobar(`Cada salto = camino de app.js (===): espacio libre y Longley–Rice, con y sin gases y obstáculo (${total} casos)`, iguales === total, `${iguales}/${total}`);
const sinPerfil = RP.calcularSalto(s1, { ...OPC, puntos: null });
comprobar('Sin perfil: presupuesto en espacio libre y la P.530 pendiente', sinPerfil.disp.pendiente && sinPerfil.an === null && Number.isFinite(sinPerfil.pres.prx));
const sinMapas = RP.calcularSalto(s1, { ...OPC, datos: null, puntos: perfilDe(s1, 'plano') });
comprobar('Sin los mapas de la UIT: pendiente («Cargando…»)', /Cargando/.test(sinMapas.disp.pendiente));

// 4. R a mitad de camino en terreno plano: cada salto gana 20·log(d/d1) en espacio libre
const DIR = { id: 0, a: EST.a, b: EST.b, fMHz: 18000, ptxDbm: 20, gtx: 32, ltx: 1.5, hA: 30, grx: 31, lrx: 2, hB: 25, sens: -72 };
const directo = RP.calcularSalto(DIR, { ...OPC, puntos: perfilDe(DIR, 'plano') });
const medio = Rd.puntoEnTrayecto(EST.a, EST.b, 0.5);
const [m1, m2] = RP.saltosDesdeEstado(EST, RP.normalizarRepetidor({ activo: true, lat: medio.lat, lon: medio.lon, hA: 25, hB: 30, gA: 31, gB: 32, lA: 2, lB: 1.5 }));
const h1 = RP.calcularSalto(m1, { ...OPC, puntos: perfilDe(m1, 'plano') }), h2 = RP.calcularSalto(m2, { ...OPC, puntos: perfilDe(m2, 'plano') });
const g1 = 20 * Math.log10(directo.dKm / h1.dKm), g2 = 20 * Math.log10(directo.dKm / h2.dKm);
comprobar('R a mitad de camino: d1 + d2 = d y cada salto recibe 20·log(d/dᵢ) ≈ 6,02 dB más', Math.abs(h1.dKm + h2.dKm - directo.dKm) < 1e-9 && Math.abs(h1.pres.prx - directo.pres.prx - g1) < 1e-9 && Math.abs(h2.pres.prx - directo.pres.prx - g2) < 1e-9 && Math.abs(g1 - 6.0206) < 0.01, `${g1.toFixed(4)} · ${g2.toFixed(4)}`);

// 5. Enlace completo con repetidor activo
const t1 = RP.calcularSalto(s1, { ...OPC, puntos: perfilDe(s1, 'obstaculo', { d: 6, z: 26 }) });
const t2 = RP.calcularSalto(s2, { ...OPC, puntos: perfilDe(s2, 'plano') });
const c = RP.combinarActivo(t1, t2, { objetivo: 99.99 });
comprobar('Margen del enlace = el del peor salto, y qué salto es', c.margen === Math.min(t1.margen, t2.margen) && c.peor === (t1.margen <= t2.margen ? 1 : 2) && c.ev === (c.peor === 1 ? t1.ev : t2.ev));
comprobar('Indisponibilidad = U₁ + U₂ (P.530 de cada salto, como mucho 100 %) y minutos al año', c.U === Math.min(100, t1.disp.indisp + t2.disp.indisp) && c.U < 1 && Math.abs(c.min - c.U / 100 * 525960) < 1e-9, `${t1.disp.indisp} + ${t2.disp.indisp}`);
const cO = RP.combinarActivo(RP.calcularSalto(s1, { ...OPC, puntos: perfilDe(s1, 'obstaculo', { d: 6, z: 300 }) }), t2, { objetivo: 99.99 });
comprobar('Salto 1 obstruido: U = 100 %, no cumple y el peor salto es el 1', cO.U === 100 && !cO.objetivo.cumple && cO.peor === 1 && cO.domina === 1);
comprobar('Salto que consume más tiempo de corte y su parte', c.domina === (t1.disp.indisp >= t2.disp.indisp ? 1 : 2) && Math.abs(c.parte[0] + c.parte[1] - 1) < 1e-12);
const ob = c.objetivo;
const Fm = Math.min(t1.ent.F, t2.ent.F), dl = ob.Fnec - Fm;
const Unec = D.calcularDisponibilidad({ ...t1.ent, F: t1.ent.F + dl }).indisp + D.calcularDisponibilidad({ ...t2.ent, F: t2.ent.F + dl }).indisp;
comprobar('Objetivo: con el mismo Δ en los dos saltos, U₁ + U₂ = U_obj; ΔF = −Δ; veredicto coherente', Math.abs(Unec / ob.Uobj - 1) < 1e-9 && Math.abs(ob.dF + dl) < 1e-9 && ob.cumple === (c.U <= ob.Uobj) && (ob.dF >= 0) === ob.cumple, `Δ = ${dl.toFixed(3)} dB`);
comprobar('Objetivo: el resultado indica que los dB son para cada salto', ob.saltos === true);
const cF = RP.combinarActivo(t1, t2, { f1703: { tramo: 'larga', reparto: 100 } });
const gL = O.objetivoF1703({ tramo: 'larga', reparto: 100, dKm: t1.dKm + t2.dKm });
comprobar('F.1703: la longitud es la de A–R–B completo (recomienda 5)', cF.objetivo.f1703.dKm === t1.dKm + t2.dKm && cF.objetivo.Uobj === gL.Uprop);
const c0 = RP.combinarActivo(t1, t2);
comprobar('Sin objetivo indicado: el 99,999 % de Datos por defecto', c0.objetivo.objetivo === 99.999);
const cP = RP.combinarActivo(t1, sinPerfil, { objetivo: 99.99 });
comprobar('Con un salto sin perfil: margen calculado y objetivo pendiente', cP.objetivo.pendiente && Number.isFinite(cP.margen));
const exigente = RP.combinarActivo(t1, t2, { objetivo: 99.9999 }), suave = RP.combinarActivo(t1, t2, { objetivo: 99.9 });
comprobar('Objetivo más exigente → más dB que faltan (o menos que sobran)', exigente.objetivo.dF < c.objetivo.dF && c.objetivo.dF < suave.objetivo.dF);

// 7. Versión 1.7.4: antenas de cada salto (A y B apuntan a R; diagramas y apuntamiento de las antenas de R; B girada)
const F1245 = () => DG.crearDiagramaNorma({ norma: 'F.1245', xpd: 27 });
const EST2 = { ...EST, itm: { pol: 'V' }, a: { ...EST.a, diag: F1245(), apunt: { modo: 'auto' } }, b: { ...EST.b, diag: F1245(), apunt: { modo: 'manual', az: 2, el: 0.3 } }, girada: true };
const REP2 = RP.normalizarRepetidor({ ...REP, apB: { modo: 'manual', az: 1.5, el: -0.2 } });
REP2.dA = F1245(); REP2.dB = F1245();
const [u1, u2] = RP.saltosDesdeEstado(EST2, REP2);
comprobar('Extremos de cada salto: A y R (hacia A) en el 1.º; R (hacia B) y B (girada: polarización cruzada) en el 2.º',
  u1.ext.a.nombre === 'A' && u1.ext.b.nombre === 'R (hacia A)' && u1.ext.b.diag === REP2.dA && u2.ext.a.apunt.modo === 'manual' && u2.ext.b.pol === 'H' && u2.girada && !u1.girada && u1.ext.b.pol === 'V');
// El camino de antenasActuales() de app.js (1.5.3), reescrito aquí para cada salto
function antenasApp(s, puntos) {
  const zA = puntos.find((p) => p.z != null).z, zB = [...puntos].reverse().find((p) => p.z != null).z;
  const geo = geometriaEnlace({ lat: s.ext.a.lat, lon: s.ext.a.lon, cota: zA, h: s.ext.a.h }, { lat: s.ext.b.lat, lon: s.ext.b.lon, cota: zB, h: s.ext.b.h }, 4 / 3, s.ext.a.apunt, s.ext.b.apunt);
  const g = (x, dir) => DG.gananciaHacia(x.diag ? { ...x.diag, xpd: 27 } : null, s.fMHz, x.g, dir, x.pol, 27);
  const ga = g(s.ext.a, geo.dirA), gb = g(s.ext.b, geo.dirB);
  return { ga, gb, lpol: ga.co + gb.co - DG.sumaGanancias(ga, gb, s.girada) };
}
let igualesAnt = 0;
for (const s of [u1, u2]) {
  const puntos = perfilDe(s, 'plano'), m = RP.calcularSalto(s, { ...OPC, puntos, xpd: 27 }), a = antenasApp(s, puntos);
  const prx = Rd.presupuesto({ ptxDbm: s.ptxDbm, gtx: a.ga.co, grx: a.gb.co, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: m.resModelo.perdida + a.lpol, sensibilidad: s.sens }).prx;
  if (m.e.gtx === a.ga.co && m.e.grx === a.gb.co && m.e.lpol === a.lpol && m.pres.prx === prx && m.e.gtxMax === s.gtx) igualesAnt++;
}
comprobar('Cada salto con diagramas, apuntamiento a mano y B girada = camino de antenasActuales() de app.js (===)', igualesAnt === 2);
const v2 = RP.calcularSalto(u2, { ...OPC, puntos: perfilDe(u2, 'plano'), xpd: 27 });
comprobar('2.º salto con B girada: hay pérdida por polarización cruzada (≈ 24 dB con las antenas casi apuntadas)', v2.e.lpol > 20 && v2.e.lpol < 27, v2.e.lpol.toFixed(3));
const [w1, w2] = RP.saltosDesdeEstado({ ...EST, girada: true }, REP);
const sinDiag = RP.calcularSalto(w2, { ...OPC, puntos: perfilDe(w2, 'plano') });
comprobar('Sin diagramas y B girada: L_pol = 27 − 10·log 2 = 23,99 dB en el 2.º salto y ninguna en el 1.º (UIT-R F.699-9, rec. 7.1)',
  Math.abs(sinDiag.e.lpol - (27 - 10 * Math.log10(2))) < 1e-12 && RP.calcularSalto(w1, { ...OPC, puntos: perfilDe(w1, 'plano') }).ant === null);
const enEj = RP.calcularSalto(u1, { ...OPC, puntos: perfilDe(u1, 'plano'), antenas: false });
comprobar('Sin antenas (modo ejercicio): ganancias de la tabla, como en app.js', enEj.ant === null && enEj.e.gtx === u1.gtx && enEj.e.grx === u1.grx);

// 8. Altura mínima con el criterio de la P.530 en cada salto
const pO = perfilDe(s1, 'obstaculo', { d: 6, z: 60 });
const conP = RP.calcularSalto(s1, { ...OPC, puntos: pO, p530: { clima: 'templado', obstaculo: 'aislado' } });
const ref = alturasMinimasP530({ dKm: conP.dKm, clima: 'templado', obstaculo: 'aislado', analizar: (k) => Rd.analizarPerfil({ perfil: pO, hA: s1.hA, hB: s1.hB, fMHz: s1.fMHz, k }), minimas: Rd.alturasMinimas });
comprobar('Altura mínima del salto con el criterio de la P.530 = alturasSegunCriterio() de app.js (===)', conP.alt.b.h === ref.b.h && conP.alt.a.h === ref.a.h && conP.alt.igual.h === ref.igual.h && conP.alt.ke === ref.ke);

// 9. Capacidad del salto más lento
const capO = normalizarCapacidad({ objetivo: 99.99 });
const k1 = RP.calcularSalto(s1, { ...OPC, puntos: perfilDe(s1, 'plano') }), k2 = RP.calcularSalto(s2b, { ...OPC, puntos: perfilDe(s2b, 'plano') });
const cr = RP.capacidadSaltos(k1, k2, capO);
const c1 = calcularCapacidad({ fGHz: k1.s.fMHz / 1000, cap: capO, sens: k1.s.sens, F: k1.ent.F, dispCon: (F) => D.calcularDisponibilidad({ ...k1.ent, F }) });
const c2 = calcularCapacidad({ fGHz: k2.s.fMHz / 1000, cap: capO, sens: k2.s.sens, F: k2.ent.F, dispCon: (F) => D.calcularDisponibilidad({ ...k2.ent, F }) });
const sumas = cr.filas.every((x, i) => (c1.filas[i].indisp == null || c2.filas[i].indisp == null ? x.indisp == null : x.indisp === Math.min(100, c1.filas[i].indisp + c2.filas[i].indisp) && x.disp === 100 - x.indisp));
comprobar('Capacidad: cada salto con su frecuencia (18 y 23 GHz) y para cada modulación U = U₁ + U₂ (como mucho 100 %)', sumas && cr.saltos[0].banda?.banda !== cr.saltos[1].banda?.banda);
comprobar('Capacidad: margen de cada modulación = el del salto con menos margen, y su umbral', cr.filas.every((x, i) => x.margen == null || (x.margen === Math.min(c1.filas[i].margen, c2.filas[i].margen) && x.umbral === (x.salto === 2 ? c2.filas[i].umbral : c1.filas[i].umbral))));
const usadas = cr.filas.filter((x) => x.sel && x.umbral != null).sort((a, b) => a.M - b.M);
const gEsp = usadas.filter((x) => x.disp >= 99.99 - 1e-12).pop() ?? null;
let mEsp = 0; usadas.forEach((x, i) => { mEsp += x.Rb * Math.max(0, (i + 1 < usadas.length ? usadas[i + 1].indisp / 100 : 1) - x.indisp / 100); });
comprobar('Capacidad garantizada y media del enlace con las reglas de siempre sobre U₁ + U₂', cr.garantizada === gEsp && Math.abs(cr.media - mEsp) < 1e-9 && cr.media <= Math.min(c1.media, c2.media) + 1e-9,
  `${cr.garantizada?.nombre}; ${cr.media.toFixed(1)} ≤ mín(${c1.media.toFixed(1)}, ${c2.media.toFixed(1)}) Mbit/s`);
const capSuave = RP.capacidadSaltos(k1, k2, { ...capO, objetivo: 99 });
const gS = capSuave.filas.filter((x) => x.sel && x.umbral != null && x.disp >= 99 - 1e-12).sort((a, b) => a.M - b.M).pop() ?? null;
comprobar('Con un objetivo alcanzable (99 %), la garantizada es la modulación más alta con 100 − (U₁ + U₂) ≥ objetivo', gS !== null && capSuave.garantizada === gS, gS?.nombre);
const dobles = RP.capacidadSaltos(k1, k1, capO);
comprobar('Dos saltos iguales: la misma tabla con el doble de indisponibilidad', dobles.filas.every((x, i) => x.indisp == null || x.indisp === Math.min(100, 2 * c1.filas[i].indisp)));

// 10. Datos de R guardados y compartidos (1.7.4)
const n2 = RP.normalizarRepetidor({ activo: true, lat: 40.1, lon: -4.5, dA: F1245(), apB: { modo: 'manual', az: 370, el: 1 }, ver: 2 });
comprobar('Diagramas, apuntamiento (acimut a 0–360°) y salto que se ve, guardados', n2.dA?.norma === 'F.1245' && n2.dB === null && n2.apB.az === 10 && n2.apA.modo === 'auto' && n2.ver === 2);
const comp = RP.repetidorCompartible(n2);
const vuelta = RP.normalizarRepetidor(comp);
comprobar('Compartir: solo lo que no vale por defecto, y se recupera igual', !('ver' in comp) && !('hA' in comp) && comp.activo && vuelta.activo && vuelta.lat === 40.1 && vuelta.dA?.norma === 'F.1245' && vuelta.apB.az === 10, JSON.stringify(comp).length + ' caracteres');
comprobar('Sin repetidor activo no se comparte nada', RP.repetidorCompartible(RP.normalizarRepetidor({ lat: 40, lon: -4 })) === null);
const pr = RP.pasosRepetidor(c, (x, d) => x.toFixed(d));
comprobar('Pasos de la combinación: peor margen, U₁ + U₂ y objetivo', pr.map((x) => x.id).join(',') === 'rep-margen,rep-indisp,rep-objetivo' && /U = /.test(pr[1].resultado));

// 6. Tiempo
const t0 = performance.now();
for (let i = 0; i < 20; i++) RP.combinarActivo(RP.calcularSalto(s1, { ...OPC, puntos: perfilDe(s1, 'plano') }), RP.calcularSalto(s2, { ...OPC, puntos: perfilDe(s2, 'plano') }), { objetivo: 99.999 });
const ms = (performance.now() - t0) / 20;
comprobar('Tiempo de los dos saltos (con antenas) y el objetivo < 80 ms', ms < 80, `${ms.toFixed(1)} ms`);

console.log(mal ? `\n${ok} de ${ok + mal} correctas · ${mal} FALLOS` : `\nTodas las pruebas del repetidor superadas (${ok})`);
process.exit(mal ? 1 : 0);
