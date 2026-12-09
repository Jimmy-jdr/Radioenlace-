// Pruebas del repetidor pasivo (versión 1.7.6, plan R1): node pruebas/prueba-pasivo.mjs
// Datos guardados (tipo y latiguillo); reparto en dos tramos con una sola frecuencia y un solo receptor; presupuesto
// encadenado (P_R, latiguillo, P_B) y margen único; F con la pérdida al 50 % (Longley–Rice al 99 %); multitrayecto de
// cada tramo con el F del enlace; lluvia de d₁ + d₂ con el clima del punto medio del recorrido A–R–B y la Nota 1 por
// encima de 5° de desvío; U total, objetivo y capacidad con la misma U; pendientes sin perfil o sin mapas; pasos.
import fs from 'fs';
import * as Rd from '../js/radio.js';
import { puntosPerfil } from '../js/terreno.js';
import * as D from '../js/disponibilidad.js';
import * as RP from '../js/repetidor.js';
import { lluviaA001, factorDistanciaLluvia } from '../js/p530.js';
import { normalizarCapacidad } from '../js/capacidad.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
const datos = JSON.parse(fs.readFileSync(new URL('../datos/uit-espana.json', import.meta.url)));

// 1. Datos guardados
const n0 = RP.normalizarRepetidor(undefined);
comprobar('Sin repetidor guardado: activo por defecto y latiguillo de 0 dB', n0.tipo === 'activo' && n0.lc === 0);
const n1 = RP.normalizarRepetidor({ activo: true, tipo: 'pasivo', lat: 40.1, lon: -4.5, lc: '0,5'.replace(',', '.') });
const n2 = RP.normalizarRepetidor({ activo: true, tipo: 'raro', lat: 40.1, lon: -4.5, lc: 250 });
comprobar('Pasivo con latiguillo guardado; tipo desconocido → activo; latiguillo fuera de rango → 0', n1.tipo === 'pasivo' && n1.lc === 0.5 && n2.tipo === 'activo' && n2.lc === 0);
comprobar('Enlace compartido: el tipo y el latiguillo viajan solo si no son los de por defecto',
  RP.repetidorCompartible(n1).tipo === 'pasivo' && RP.repetidorCompartible(n1).lc === 0.5 && !('lc' in RP.repetidorCompartible({ ...n1, lc: 0 })) && !('tipo' in RP.repetidorCompartible(n2)));

// 2. Reparto en dos tramos
const EST = { a: { lat: 40.0, lon: -4.6, h: 30, g: 34, l: 1.5 }, b: { lat: 40.2, lon: -4.45, h: 25, g: 33, l: 2 }, f: { v: 13, u: 'GHz' }, p: { v: 24, u: 'dBm' }, sens: -75, k: '4/3', itm: { pol: 'V' } };
const REP = RP.normalizarRepetidor({ activo: true, tipo: 'pasivo', lat: 40.012, lon: -4.598, hA: 20, hB: 22, gA: 45, gB: 44, lA: 3, lB: 3, lc: 0.8, p: 10, sens: -60, f2: 15000 });
const [t1, t2] = RP.saltosDesdeEstado(EST, REP);
comprobar('Tramo 1: A con su potencia, termina en los bornes de la antena de R hacia A (sin pérdidas de R)', t1.ptxDbm === 24 && t1.gtx === 34 && t1.ltx === 1.5 && t1.grx === 45 && t1.lrx === 0 && t1.hB === 20 && t1.fMHz === 13000);
comprobar('Tramo 2: una sola frecuencia; la potencia, el umbral y la frecuencia propios de R no se usan; B recibe como siempre',
  t2.fMHz === 13000 && t2.ptxDbm === null && t2.gtx === 44 && t2.ltx === 0 && t2.grx === 33 && t2.lrx === 2 && t2.sens === -75 && t2.lc === 0.8);

// 3. Presupuesto encadenado en terreno plano (espacio libre)
const OPC = { k: 4 / 3, modelo: 'espacio-libre', itm: { clima: 5, n0: 301, suelo: 'medio', pol: 'V', tiempo: 50 }, gases: false, datos, disp: { nieve: true, propios: {} } };
const per = (ss, modo = 'plano', obst = null) => ss.map((s) => puntosPerfil(s.a, s.b, modo, obst).puntos);
const ss = [t1, t2];
const c = RP.calcularPasivo(ss, OPC, per(ss));
const d1 = Rd.distanciaKm(t1.a, t1.b), d2 = Rd.distanciaKm(t2.a, t2.b), f = 13000;
const L1 = Rd.perdidasEspacioLibre(d1, f), L2 = Rd.perdidasEspacioLibre(d2, f);
const PR = 24 - 1.5 + 34 - L1 + 45 - c.J1, PB = PR - 0.8 + 44 - L2 + 33 - 2 - c.J2;
comprobar('P_R = P_A − l_A + G_A − L₁ − J₁ + G_R,A', cerca(c.prxR, PR, 1e-12), `${c.prxR}`);
comprobar('P_B = P_R − l_c + G_R,B − L₂ − J₂ + G_B − l_B y margen único en B', cerca(c.prxB, PB, 1e-12) && cerca(c.margen, PB + 75, 1e-12), `${c.margen}`);
const c2 = RP.calcularPasivo([t1, { ...t2, lc: 2.8 }], OPC, per(ss));
comprobar('El latiguillo resta dB a dB del margen', cerca(c2.margen, c.margen - 2, 1e-12));
comprobar('En espacio libre, F = margen; un solo veredicto', cerca(c.F, c.margen, 1e-12) && ['bien', 'aviso', 'mal'].includes(c.ev.nivel));
// Obstáculo en el tramo largo: J₂ > 0 entra en el margen y el veredicto es el del peor despeje
const cObs = RP.calcularPasivo(ss, OPC, [per([t1])[0], puntosPerfil(t2.a, t2.b, 'obstaculo', { d: 8, z: 120 }).puntos]);
comprobar('Obstáculo en el tramo 2: J₂ > 0 resta del margen y el peor despeje es el del tramo 2', cObs.J2 > 0 && cerca(cObs.margen, cObs.prxB + 75, 1e-12) && cObs.peorTramo === 2 && cObs.ev.clave !== 'despejado');

// 4. Longley–Rice al 99 %: F con las pérdidas al 50 % de los dos tramos
const O99 = { ...OPC, modelo: 'longley-rice', itm: { ...OPC.itm, tiempo: 99 } }, O50 = { ...OPC, modelo: 'longley-rice', itm: { ...OPC.itm, tiempo: 50 } };
const pObs = [per([t1])[0], puntosPerfil(t2.a, t2.b, 'obstaculo', { d: 8, z: 60 }).puntos];
const c99 = RP.calcularPasivo(ss, O99, pObs), c50 = RP.calcularPasivo(ss, O50, pObs);
comprobar('Longley–Rice al 99 %: el margen usa el 99 % y F el del cálculo al 50 %', cerca(c99.F, c50.margen, 1e-9) && c99.margen < c50.margen, `${c99.F} ${c50.margen}`);

// 5. Disponibilidad: multitrayecto de cada tramo con el F del enlace, lluvia del recorrido
const dp = c.dispPas;
const mp = [0, 1].map((i) => D.calcularDisponibilidad({ ...c.saltos[i].ent, F: c.F }).mp.pAnual);
comprobar('Multitrayecto: cada tramo con su P.530 y el F del enlace; p_mp = p₁ + p₂', dp.mp.p1 === mp[0] && dp.mp.p2 === mp[1] && dp.mp.pAnual === mp[0] + mp[1]);
comprobar('Tramo de 5 km o menos: sin multitrayecto (como el enlace directo)', d1 <= 5 && dp.mp.p1 === 0);
const medio = RP.puntoRecorrido(t1.a, t1.b, t2.b), dT = d1 + d2;
const enTramo2 = Rd.distanciaKm(t1.b, medio);
comprobar('Punto medio del recorrido A–R–B: a (d₁ + d₂)/2 de A, sobre el tramo 2', cerca(d1 + enTramo2, dT / 2, 1e-9));
const climaLl = D.datosClima(datos, medio, (c.saltos[0].an.yA + c.saltos[1].an.yB) / 2000, {});
const ll = dp.ll;
comprobar('Lluvia: R0,01, h0 y P0 del punto medio del recorrido; d = d₁ + d₂ (ec. 98)', ll.R001 === climaLl.R001.v && ll.P0 === climaLl.P0.v && ll.hR === climaLl.h0.v * 1000 + 360 && cerca(ll.dKm, dT, 1e-12));
comprobar('Lluvia: inclinación de A a B sobre d₁ + d₂', cerca(ll.elev, Math.atan2(c.saltos[1].an.yB - c.saltos[0].an.yA, dT * 1000) * 180 / Math.PI, 1e-12));
const desv = RP.desvioEnR(t1.a, t1.b, t2.b);
const A001s = lluviaA001({ dKm: dT, fGHz: 13, R001: ll.R001, gammaR: ll.gammaR, alfa: ll.alfa }).A001;
const A001r = ll.gammaR * dT * factorDistanciaLluvia({ dKm: c.dAB, fGHz: 13, R001: ll.R001, alfa: ll.alfa });
comprobar(`Desvío en R ${desv.toFixed(1)}° > 5°: Nota 1, media de A0,01 con r(d₁ + d₂) y con r(d_AB)`, desv > 5 && ll.nota1 && cerca(ll.A001, (A001s + A001r) / 2, 1e-12));
// R casi en la recta A–B: sin Nota 1
const Rl = Rd.puntoEnTrayecto(EST.a, EST.b, 0.06);
const ssL = RP.saltosDesdeEstado(EST, { ...REP, lat: Rl.lat, lon: Rl.lon });
const cL = RP.calcularPasivo(ssL, OPC, per(ssL));
comprobar('R en la recta A–B (desvío ≈ 0°): sin Nota 1, A0,01 = γR·(d₁ + d₂)·r', cL.desvio < 0.01 && !cL.dispPas.ll.nota1 && cerca(cL.dispPas.ll.A001, lluviaA001({ dKm: cL.dKm, fGHz: 13, R001: cL.dispPas.ll.R001, gammaR: cL.dispPas.ll.gammaR, alfa: cL.dispPas.ll.alfa }).A001, 1e-12));
comprobar('U = p_mp + p_lluvia y minutos al año', cerca(c.U, Math.min(100, dp.mp.pAnual + ll.p), 1e-12) && cerca(c.min, c.U / 100 * 525960, 1e-12));
comprobar('Tarjeta de disponibilidad de cada tramo: su P.530 con el F del enlace', c.saltos[0].disp.F === c.F && c.saltos[1].disp.F === c.F);

// 6. Objetivo y capacidad con la misma U
const o = c.objetivo;
comprobar('Objetivo: un solo margen necesario (sin «en cada salto»)', o.pasivo && !o.saltos && o.U === c.U && (!o.alcanzable || cerca(c.conF(o.Fnec).indisp, o.Uobj, 1e-6)), `${o.Fnec}`);
const cap = RP.capacidadPasivo(c, normalizarCapacidad({ objetivo: 99.99 }));
const filas = cap.filas.filter((x) => x.sel && x.umbral != null && x.indisp != null);
comprobar('Capacidad: umbral de B, margen F + U_rx,B − umbral y U del pasivo en cada modulación', filas.length > 0 && filas.every((x) => cerca(x.margen, c.F - 75 - x.umbral, 1e-12) && x.indisp === c.conF(x.margen).indisp));
const f1703 = RP.calcularPasivo(ss, OPC, per(ss), { f1703: { tramo: 'larga', reparto: 100 } });
comprobar('UIT-R F.1703 con la longitud d₁ + d₂', f1703.objetivo.f1703 && cerca(f1703.objetivo.f1703.dKm, dT, 1e-12));

// 7. Pendientes
const sinPerfil = RP.calcularPasivo(ss, OPC, [null, null]);
comprobar('Sin perfiles: presupuesto en espacio libre y la disponibilidad pendiente', Number.isFinite(sinPerfil.margen) && sinPerfil.U == null && !!sinPerfil.objetivo.pendiente);
const sinMapas = RP.calcularPasivo(ss, { ...OPC, datos: null }, per(ss));
comprobar('Sin los mapas de la UIT: pendiente («Cargando…»)', /Cargando/.test(sinMapas.objetivo.pendiente || ''));
const fuera = RP.calcularPasivo(RP.saltosDesdeEstado({ ...EST, a: { ...EST.a, lat: 50, lon: 10 }, b: { ...EST.b, lat: 50.2, lon: 10.1 } }, { ...REP, lat: 50.01, lon: 10.0 }), OPC,
  per(RP.saltosDesdeEstado({ ...EST, a: { ...EST.a, lat: 50, lon: 10 }, b: { ...EST.b, lat: 50.2, lon: 10.1 } }, { ...REP, lat: 50.01, lon: 10.0 })));
comprobar('Fuera de los mapas: error con los datos que faltan', /Faltan datos climáticos/.test(fuera.objetivo.error || ''));

// 8. Pasos explicados
const fm = (x, d = 2) => x.toFixed(d).replace('.', ',');
const pasos = RP.pasosPasivo(c, fm);
const ids = pasos.map((x) => x.id).join();
comprobar('Pasos: presupuesto, ganancia neta, margen, F, multitrayecto, lluvia (con la Nota 1) y total', ids === 'pas-presupuesto,pas-neta,pas-margen,pas-f,pas-mp,pas-a001,pas-lluvia,pas-total'
  && /Pathloss/.test(pasos[0].nota) && /2\.4\.6\.4\.2/.test(pasos[5].nota) && /Nota 1/.test(pasos[5].nota) && /§ 2\.3\.7/.test(pasos[4].nota), ids);
const Gn = 45 + 44 - 0.8 - (L1 + L2 - Rd.perdidasEspacioLibre(c.dAB, f));
comprobar('Ganancia neta del pasivo frente al trayecto directo en espacio libre', pasos[1].resultado.includes(fm(Gn)), pasos[1].resultado);
const t0 = performance.now(); for (let i = 0; i < 5; i++) RP.calcularPasivo(ss, OPC, per(ss)); const tm = (performance.now() - t0) / 5;
comprobar('Tiempo del pasivo con el objetivo < 80 ms', tm < 80, `${tm.toFixed(1)} ms`);

console.log(mal ? `\n${mal} FALLOS de ${ok + mal}` : `\nTodas las pruebas del repetidor pasivo superadas (${ok})`);
process.exit(mal ? 1 : 0);
