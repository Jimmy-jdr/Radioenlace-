// Pruebas del motor del repetidor activo (versión 1.7.3, plan R2–R5): node pruebas/prueba-repetidor.mjs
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
  const dif = res.incluyeTerreno ? null : Rd.difraccionObstaculoPrincipal(an, s.fMHz);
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

// 6. Tiempo
const t0 = performance.now();
for (let i = 0; i < 20; i++) RP.combinarActivo(RP.calcularSalto(s1, { ...OPC, puntos: perfilDe(s1, 'plano') }), RP.calcularSalto(s2, { ...OPC, puntos: perfilDe(s2, 'plano') }), { objetivo: 99.999 });
const ms = (performance.now() - t0) / 20;
comprobar('Tiempo de los dos saltos y el objetivo < 60 ms', ms < 60, `${ms.toFixed(1)} ms`);

console.log(mal ? `\n${ok} de ${ok + mal} correctas · ${mal} FALLOS` : `\nTodas las pruebas del repetidor superadas (${ok})`);
process.exit(mal ? 1 : 0);
