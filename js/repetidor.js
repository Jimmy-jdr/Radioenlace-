/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// repetidor.js — Motor del enlace con repetidor activo A–R–B (versión 1.7.3, plan R2–R5)
// Sin DOM. Cada salto se calcula con el MISMO camino que el enlace A–B de app.js
// (modelo de Datos, gases, presupuesto, análisis del perfil, difracción P.526,
// altura mínima, veredicto y entrada de la P.530), de modo que un salto con los
// datos del enlace A–B da exactamente lo mismo que la app (comprobado en las pruebas).
// El enlace completo (repetidor activo, que regenera la señal):
//   - margen y veredicto: los del peor salto (el de menor margen);
//   - indisponibilidad: suma de las de la P.530 de los dos saltos (cada uno con su
//     clima en su punto medio), comparada con el objetivo de disponibilidad (1.7.2);
//     con la UIT-R F.1703 la longitud es la de A–R–B completo (recomienda 5);
//   - qué salto consume más tiempo de corte;
//   - dB que faltan o sobran: el mismo aumento (o reducción) de margen en los dos
//     saltos que deja la suma justo en el objetivo.
// La interfaz (casilla, marcador R, dos perfiles, datos de R) llega en la 1.7.4;
// el repetidor pasivo, en la 1.7.5. Las antenas de R no tienen diagrama todavía.
// =====================================================================

import * as R from './radio.js';
import { obtenerModelo } from './modelos.js';
import { evaluarEnlace } from './veredicto.js';
import { atmosferaReferencia } from './p676.js';
import { datosClima, calcularDisponibilidad, atenuacionGases, puntoMedio, MIN_ANO } from './disponibilidad.js';
import { evaluarObjetivo, objetivoF1703, OBJETIVO_DEFECTO } from './objetivo.js';

// Datos propios de R (los de A, B y el resto del enlace siguen en el estado de siempre)
export const REP_DEFECTO = {
  activo: false, tipo: 'activo', nombre: 'R', lat: null, lon: null,
  hA: 30, hB: 30,          // altura (m) de la antena de R que mira a A y de la que mira a B
  gA: 30, gB: 30,          // ganancia (dBi) de cada una
  lA: 0, lB: 0,            // pérdidas de línea y accesorios (dB) de cada lado de R
  p: null,                 // potencia de R en el 2.º salto (dBm); null = la de A
  sens: null,              // umbral del receptor de R en el 1.er salto (dBm); null = la sensibilidad de Datos
  f2: null,                // frecuencia del 2.º salto (MHz); null = la de Datos
};

const num = (v, lo, hi) => (v !== null && v !== '' && Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : null);
/** Repetidor guardado → valores válidos (lo que falte o no valga, por defecto). */
export function normalizarRepetidor(o) {
  const s = o && typeof o === 'object' ? o : {};
  const r = { ...REP_DEFECTO };
  r.activo = s.activo === true;
  r.tipo = s.tipo === 'pasivo' ? 'pasivo' : 'activo';
  r.nombre = typeof s.nombre === 'string' && s.nombre.trim() ? s.nombre.slice(0, 60) : 'R';
  const lat = num(s.lat, -85, 85), lon = num(s.lon, -180, 180);
  if (lat != null && lon != null) { r.lat = lat; r.lon = lon; }
  for (const [k, lo, hi] of [['hA', 0, 500], ['hB', 0, 500], ['gA', -10, 70], ['gB', -10, 70], ['lA', 0, 100], ['lB', 0, 100]]) r[k] = num(s[k], lo, hi) ?? REP_DEFECTO[k];
  r.p = num(s.p, -100, 80);
  r.sens = num(s.sens, -160, 0);
  r.f2 = num(s.f2, 1, 300000);
  r.activo = r.activo && r.lat != null;   // sin posición de R no hay repetidor
  return r;
}

/**
 * Datos de los dos saltos a partir del estado de la app (sin perfiles).
 * Salto 1: A (transmisor de Datos) → antena de R hacia A, con el umbral de R y la frecuencia de Datos.
 * Salto 2: antena de R hacia B, con la potencia de R y la frecuencia del 2.º salto → B (receptor de Datos).
 */
export function saltosDesdeEstado(est, rep = normalizarRepetidor(est.r)) {
  const fMHz = R.aMHz(est.f.v, est.f.u), ptxA = R.potenciaDbm(est.p.v, est.p.u);
  const r = { lat: rep.lat, lon: rep.lon };
  return [
    { id: 1, a: { lat: est.a.lat, lon: est.a.lon }, b: r, fMHz, ptxDbm: ptxA,
      gtx: est.a.g, ltx: est.a.l, hA: est.a.h, grx: rep.gA, lrx: rep.lA, hB: rep.hA, sens: rep.sens ?? est.sens },
    { id: 2, a: r, b: { lat: est.b.lat, lon: est.b.lon }, fMHz: rep.f2 ?? fMHz, ptxDbm: rep.p ?? ptxA,
      gtx: rep.gB, ltx: rep.lB, hA: rep.hB, grx: est.b.g, lrx: est.b.l, hB: est.b.h, sens: est.sens },
  ];
}

const altitudMediaKm = (puntos, hA, hB) => {
  if (!puntos) return Math.max(0, (hA + hB) / 2000);
  const zA = puntos.find((x) => x.z != null)?.z ?? 0, zB = [...puntos].reverse().find((x) => x.z != null)?.z ?? 0;
  return Math.max(0, (zA + hA + zB + hB) / 2000);
};

/**
 * Un salto (o el enlace A–B) por el camino de app.js.
 * @param s       datos del salto (saltosDesdeEstado)
 * @param o.puntos  perfil del salto (puntos de obtenerPerfil, de A a B) o null si aún no está
 * @param o.k, o.modelo ('espacio-libre'|'longley-rice'), o.itm, o.gases (bool), o.datos (mapas de la UIT o null),
 *        o.disp ({nieve, propios}), o.pol ('V'|'H')
 */
export function calcularSalto(s, o) {
  const { puntos = null, k, modelo, itm, gases = false, datos = null, disp = { nieve: true, propios: {} } } = o;
  const pol = o.pol ?? itm?.pol ?? 'V';
  const dKm = R.distanciaKm(s.a, s.b);
  const mod = obtenerModelo(modelo);
  const resModelo = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm });
  const altKm = altitudMediaKm(puntos, s.hA, s.hB);
  const medio = puntoMedio(s.a, s.b);
  // Gases (P.676-13), como gasesActuales() de app.js
  let gas = null;
  if (gases) {
    const clima = datosClima(datos, medio, altKm, disp.propios);
    const ref = atmosferaReferencia(altKm);
    const T = clima.T.v ?? ref.T, rho = clima.rho.v ?? 7.5 * Math.exp(-altKm / 2);
    gas = { ...atenuacionGases({ fGHz: s.fMHz / 1000, dKm, altKm, T, rho }), altKm };
  }
  const Ag = gas?.A || 0;
  const pres = R.presupuesto({ ptxDbm: s.ptxDbm, gtx: s.gtx, grx: s.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: resModelo.perdida + Ag, sensibilidad: s.sens });
  const res = { id: s.id, s, dKm, resModelo, gases: gas, pres, an: null, dif: null };
  if (!puntos) { res.ev = evaluarEnlace(pres, null, null, undefined, resModelo); res.margen = res.ev.margenCorregido; res.disp = { pendiente: 'Esperando el perfil del terreno.' }; return res; }
  const an = R.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k });
  const dif = resModelo.incluyeTerreno ? null : R.difraccionObstaculoPrincipal(an, s.fMHz);
  const ev = evaluarEnlace(pres, an, dif, undefined, resModelo);
  Object.assign(res, { an, dif, ev, margen: ev.margenCorregido, alt: R.alturasMinimas(an) });
  // Entrada de la P.530, como entradaDisponibilidad() de app.js (margen con la pérdida al 50 % del tiempo)
  let L = resModelo.perdida;
  if (resModelo.incluyeTerreno && resModelo.parametros.tiempo !== 50) L = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm: { ...itm, tiempo: 50 } }).perdida;
  const p50 = R.presupuesto({ ptxDbm: s.ptxDbm, gtx: s.gtx, grx: s.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: L + Ag, sensibilidad: s.sens });
  const F = p50.margen - (!resModelo.incluyeTerreno && dif ? dif.J : 0);
  const ptos = puntos.filter((p) => p.z != null);
  const ht = ptos.reduce((acc, p) => acc + p.z, 0) / ptos.length;
  if (!datos && Object.keys(disp.propios || {}).length < 5) { res.disp = { pendiente: 'Cargando los mapas climáticos de la UIT…' }; return res; }
  const clima = datosClima(datos, medio, altKm, disp.propios);
  res.ent = { dKm, fGHz: s.fMHz / 1000, pol, yA: an.yA, yB: an.yB, ht, F, clima, nieve: disp.nieve };
  res.disp = calcularDisponibilidad(res.ent);
  return res;
}

// Suma de la P.530 de los dos saltos con un mismo cambio de margen Δ (dB) en los dos
function sumaSaltos(s1, s2, delta = 0) {
  const r1 = delta === 0 ? s1.disp : calcularDisponibilidad({ ...s1.ent, F: s1.ent.F + delta });
  const r2 = delta === 0 ? s2.disp : calcularDisponibilidad({ ...s2.ent, F: s2.ent.F + delta });
  const indisp = Math.min(100, r1.indisp + r2.indisp);
  const pLl = r1.ll.p + r2.ll.p;
  return {
    r1, r2, indisp, minAno: (indisp / 100) * MIN_ANO,
    mp: { pAnual: r1.mp.pAnual + r2.mp.pAnual }, ll: { p: pLl, fuera: pLl < 0.001 ? 'bajo' : pLl > 1 ? 'alto' : null },
  };
}

/**
 * Enlace completo con repetidor activo.
 * @param s1, s2  resultados de calcularSalto (A→R y R→B)
 * @param o.objetivo  {objetivo} o {f1703: {tramo, reparto}} (con la F.1703 se usa la longitud A–R–B)
 */
export function combinarActivo(s1, s2, o = {}) {
  o = { objetivo: OBJETIVO_DEFECTO, ...o };
  const peor = s1.margen <= s2.margen ? 1 : 2;
  const res = { tipo: 'activo', saltos: [s1, s2], dKm: s1.dKm + s2.dKm, margen: Math.min(s1.margen, s2.margen), peor, ev: (peor === 1 ? s1 : s2).ev };
  const f1703 = o.f1703 ? objetivoF1703({ ...o.f1703, dKm: res.dKm }) : null;
  const pend = [s1, s2].find((x) => !x.disp || x.disp.pendiente || x.disp.error);
  if (pend) { res.objetivo = evaluarObjetivo({ objetivo: o.objetivo, f1703, r: pend.disp?.error ? { error: pend.disp.error } : { pendiente: pend.disp?.pendiente } }); return res; }
  const total = sumaSaltos(s1, s2);
  res.U = total.indisp; res.min = total.minAno;
  res.U1 = s1.disp.indisp; res.U2 = s2.disp.indisp;
  res.domina = res.U1 >= res.U2 ? 1 : 2;
  res.parte = res.U > 0 ? [res.U1 / (res.U1 + res.U2), res.U2 / (res.U1 + res.U2)] : [0.5, 0.5];
  // El objetivo con la variable F' = Fmín + Δ (con F' ≤ 0 algún salto tiene F ≤ 0 y la P.530 da el 100 %):
  // así sirve la misma búsqueda del margen necesario que en el enlace directo.
  const Fmin = Math.min(s1.ent.F, s2.ent.F);
  const conF = (F) => ({ F, ...sumaSaltos(s1, s2, F - Fmin) });
  res.objetivo = evaluarObjetivo({ objetivo: o.objetivo, f1703, r: conF(Fmin), indispCon: conF });
  res.objetivo.saltos = true;   // ΔF: el mismo número de dB en cada salto
  return res;
}
