/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0: https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es */
// =====================================================================
// repetidor.js — Motor del enlace con repetidor activo A–R–B (versión 1.7.3; completado en la 1.7.4)
// Sin DOM. Cada salto se calcula con el MISMO camino que el enlace A–B de app.js
// (modelo de Datos, gases, antenas, presupuesto, análisis del perfil, difracción P.526,
// altura mínima con el criterio elegido, veredicto y entrada de la P.530), de modo que un salto
// con los datos del enlace A–B da exactamente lo mismo que la app (comprobado en las pruebas).
// El enlace completo (repetidor activo, que regenera la señal):
//   - margen y veredicto: los del peor salto (el de menor margen);
//   - indisponibilidad: suma de las de la P.530 de los dos saltos (cada uno con su
//     clima en su punto medio), comparada con el objetivo de disponibilidad (1.7.2);
//     con la UIT-R F.1703 la longitud es la de A–R–B completo (recomienda 5);
//   - qué salto consume más tiempo de corte;
//   - dB que faltan o sobran: el mismo aumento (o reducción) de margen en los dos
//     saltos que deja la suma justo en el objetivo;
//   - capacidad (1.7.4): en cada momento, la del salto más lento; con modulación adaptativa,
//     la indisponibilidad de cada modulación es U₁ + U₂ (la de cada salto con su umbral).
// Versión 1.7.4: antenas de R (diagramas de la 1.6.0 y apuntamiento) y apuntamiento de A y B
// hacia R (antenas.js), L_pol con B girada 90° en el 2.º salto, criterio de despeje de la P.530
// en la altura mínima, capacidad por salto y pasos explicados de la combinación.
// Versión 1.7.6: repetidor pasivo de dos antenas espalda con espalda (calcularPasivo, combinación en B con los
// criterios explicados en pasosPasivo) y repetidor activo en la vista básica (lo decide app.js).
// Versión 1.7.7: la difracción de cada salto o tramo es la de difraccion.js (uno o dos obstáculos, UIT-R P.526-16 § 4.3),
// como la del enlace A–B; las exportaciones con R (R8) las arman app.js, informe.js y planos.js.
// =====================================================================

import * as R from './radio.js';
import * as DG from './diagramas.js';
import { obtenerModelo } from './modelos.js';
import { evaluarEnlace } from './veredicto.js';
import { atmosferaReferencia } from './p676.js';
import { alturasMinimasP530, factorDistanciaLluvia, lluviaA001, atenuacionLluviaP, atenuacionLluviaNieve, porcentajePrecipitacion } from './p530.js';
import { coeficientesLluvia } from './p838.js';
import { datosClima, calcularDisponibilidad, atenuacionGases, puntoMedio, MIN_ANO } from './disponibilidad.js';
import { evaluarObjetivo, objetivoF1703, OBJETIVO_DEFECTO, textoPorcentaje, textoTiempo, textoObjetivo } from './objetivo.js';
import { calcularCapacidad, resumirCapacidad } from './capacidad.js';
import { XPD_DEFECTO } from './diagramas-norma.js';
import { antenasEnlace } from './antenas.js';
import { difraccionMultiobstaculo } from './difraccion.js';

// Datos propios de R (los de A, B y el resto del enlace siguen en el estado de siempre)
export const REP_DEFECTO = {
  activo: false, tipo: 'activo', nombre: 'R', lat: null, lon: null,
  hA: 30, hB: 30,          // altura (m) de la antena de R que mira a A y de la que mira a B
  gA: 30, gB: 30,          // ganancia (dBi) de cada una
  lA: 0, lB: 0,            // pérdidas de línea y accesorios (dB) de cada lado de R
  p: null,                 // potencia de R en el 2.º salto (dBm); null = la de A
  sens: null,              // umbral del receptor de R en el 1.er salto (dBm); null = la sensibilidad de Datos
  f2: null,                // frecuencia del 2.º salto (MHz); null = la de Datos
  // Versión 1.7.4: diagramas y apuntamiento de las dos antenas de R; salto que se ve en el perfil
  dA: null, dB: null, apA: { modo: 'auto' }, apB: { modo: 'auto' }, ver: 1,
  // Versión 1.7.6: repetidor pasivo (tipo 'pasivo'): pérdidas del latiguillo y los conectores entre sus dos antenas (dB)
  lc: 0,
};

const num = (v, lo, hi) => (v !== null && v !== '' && Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : null);
const apuntamiento = (ap) => (ap?.modo === 'manual' && Number.isFinite(+ap.az) && Number.isFinite(+ap.el) && Math.abs(+ap.el) <= 90
  ? { modo: 'manual', az: ((+ap.az % 360) + 360) % 360, el: +ap.el } : { modo: 'auto' });
const diagrama = (dg) => (dg && dg.v === 1 ? DG.normalizarDiagrama(dg) : DG.desdeCompartido(dg));

/** Repetidor guardado (o llegado en un enlace) → valores válidos (lo que falte o no valga, por defecto). */
export function normalizarRepetidor(o) {
  const s = o && typeof o === 'object' ? o : {};
  const r = { ...REP_DEFECTO };
  r.activo = s.activo === true;
  r.tipo = s.tipo === 'pasivo' ? 'pasivo' : 'activo';
  r.nombre = typeof s.nombre === 'string' && s.nombre.trim() ? s.nombre.slice(0, 60) : 'R';
  const lat = num(s.lat, -85, 85), lon = num(s.lon, -180, 180);
  if (lat != null && lon != null) { r.lat = lat; r.lon = lon; }
  for (const [k, lo, hi] of [['hA', 0, 500], ['hB', 0, 500], ['gA', -10, 70], ['gB', -10, 70], ['lA', 0, 100], ['lB', 0, 100], ['lc', 0, 100]]) r[k] = num(s[k], lo, hi) ?? REP_DEFECTO[k];
  r.p = num(s.p, -100, 80);
  r.sens = num(s.sens, -160, 0);
  r.f2 = num(s.f2, 1, 300000);
  r.dA = diagrama(s.dA); r.dB = diagrama(s.dB);
  r.apA = apuntamiento(s.apA); r.apB = apuntamiento(s.apB);
  r.ver = s.ver === 2 ? 2 : 1;
  r.activo = r.activo && r.lat != null;   // sin posición de R no hay repetidor
  return r;
}

/** Forma que viaja en los enlaces compartidos (?z=): solo con R activo, sin lo que vale por defecto. */
export function repetidorCompartible(r, ganancias = null) {
  if (!r?.activo) return null;
  const o = {};
  for (const [k, v] of Object.entries(r)) {
    if (k === 'ver' || k === 'dA' || k === 'dB' || k === 'apA' || k === 'apB') continue;
    if (v !== REP_DEFECTO[k]) o[k] = v;
  }
  // Diagramas (como los de A y B desde la 1.5.3): los de norma con sus parámetros; los de archivo, como la
  // ganancia ya calculada hacia el otro extremo de su salto
  for (const [k, g] of [['dA', ganancias?.ra], ['dB', ganancias?.rb]]) if (r[k]) o[k] = DG.compartible(r[k], g || { co: r[k === 'dA' ? 'gA' : 'gB'], x: r[k === 'dA' ? 'gA' : 'gB'] - XPD_DEFECTO });
  for (const k of ['apA', 'apB']) if (r[k]?.modo === 'manual') o[k] = r[k];
  return o;
}

const conUnidad = (mhz) => (mhz >= 1000 ? { v: mhz / 1000, u: 'GHz' } : { v: mhz, u: 'MHz' });

/**
 * Datos de los dos saltos a partir del estado de la app (sin perfiles).
 * Salto 1: A (transmisor de Datos) → antena de R hacia A, con el umbral de R y la frecuencia de Datos.
 * Salto 2: antena de R hacia B, con la potencia de R y la frecuencia del 2.º salto → B (receptor de Datos).
 * Cada extremo lleva su antena (ganancia de la tabla, diagrama, apuntamiento y polarización); la antena B
 * girada 90° es la del 2.º salto.
 */
export function saltosDesdeEstado(est, rep = normalizarRepetidor(est.r)) {
  const fMHz = R.aMHz(est.f.v, est.f.u), ptxA = R.potenciaDbm(est.p.v, est.p.u);
  const r = { lat: rep.lat, lon: rep.lon };
  const pol = est.itm?.pol === 'H' ? 'H' : 'V', cruzada = pol === 'H' ? 'V' : 'H';
  const girada = est.girada === true;
  const extA = { nombre: 'A', lat: est.a.lat, lon: est.a.lon, h: est.a.h, g: est.a.g, diag: est.a.diag ?? null, apunt: est.a.apunt ?? { modo: 'auto' }, pol };
  const extB = { nombre: 'B', lat: est.b.lat, lon: est.b.lon, h: est.b.h, g: est.b.g, diag: est.b.diag ?? null, apunt: est.b.apunt ?? { modo: 'auto' }, pol: girada ? cruzada : pol };
  const extRA = { nombre: 'R (hacia A)', lat: rep.lat, lon: rep.lon, h: rep.hA, g: rep.gA, diag: rep.dA ?? null, apunt: rep.apA ?? { modo: 'auto' }, pol };
  const extRB = { nombre: 'R (hacia B)', lat: rep.lat, lon: rep.lon, h: rep.hB, g: rep.gB, diag: rep.dB ?? null, apunt: rep.apB ?? { modo: 'auto' }, pol };
  const f2 = rep.f2 ?? fMHz;
  if (rep.tipo === 'pasivo') {
    // Versión 1.7.6: repetidor pasivo. Un solo enlace de A a B con una sola frecuencia y un solo receptor (B):
    // el tramo 1 termina en los bornes de la antena de R hacia A (sin pérdidas de ese lado: van en lc) y el
    // tramo 2 empieza en los de la antena hacia B, con la potencia que llega por el latiguillo (la pone calcularPasivo).
    // La potencia, el umbral y la frecuencia propios de R (rep.p, rep.sens, rep.f2) no se usan.
    return [
      { id: 1, a: { lat: est.a.lat, lon: est.a.lon }, b: r, fMHz, ptxDbm: ptxA,
        gtx: est.a.g, ltx: est.a.l, hA: est.a.h, grx: rep.gA, lrx: 0, hB: rep.hA, sens: est.sens,
        nombres: ['A', 'R'], ext: { a: extA, b: extRA }, girada: false, pasivo: true,
        fr: { v: est.f.v, u: est.f.u }, pot: { v: est.p.v, u: est.p.u } },
      { id: 2, a: r, b: { lat: est.b.lat, lon: est.b.lon }, fMHz, ptxDbm: null,
        gtx: rep.gB, ltx: 0, hA: rep.hB, grx: est.b.g, lrx: est.b.l, hB: est.b.h, sens: est.sens,
        nombres: ['R', 'B'], ext: { a: extRB, b: extB }, girada, pasivo: true, lc: rep.lc ?? 0,
        fr: { v: est.f.v, u: est.f.u }, pot: null },
    ];
  }
  return [
    { id: 1, a: { lat: est.a.lat, lon: est.a.lon }, b: r, fMHz, ptxDbm: ptxA,
      gtx: est.a.g, ltx: est.a.l, hA: est.a.h, grx: rep.gA, lrx: rep.lA, hB: rep.hA, sens: rep.sens ?? est.sens,
      nombres: ['A', 'R'], ext: { a: extA, b: extRA }, girada: false,
      fr: { v: est.f.v, u: est.f.u }, pot: { v: est.p.v, u: est.p.u } },
    { id: 2, a: r, b: { lat: est.b.lat, lon: est.b.lon }, fMHz: f2, ptxDbm: rep.p ?? ptxA,
      gtx: rep.gB, ltx: rep.lB, hA: rep.hB, grx: est.b.g, lrx: est.b.l, hB: est.b.h, sens: est.sens,
      nombres: ['R', 'B'], ext: { a: extRB, b: extB }, girada,
      fr: rep.f2 == null ? { v: est.f.v, u: est.f.u } : conUnidad(f2), pot: rep.p == null ? { v: est.p.v, u: est.p.u } : { v: rep.p, u: 'dBm' } },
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
 * @param o.antenas  1.7.4: calcular las ganancias hacia el otro extremo (false en modo ejercicio, como en app.js)
 * @param o.xpd      1.7.4: XPD (dB) de los diagramas sin corte contrapolar
 * @param o.p530     1.7.4: {clima, obstaculo} para la altura mínima con el criterio de la P.530 (null: 60 %)
 * @param o.f        formato de los números de los avisos
 */
export function calcularSalto(s, o) {
  const { puntos = null, k, modelo, itm, gases = false, datos = null, disp = { nieve: true, propios: {} } } = o;
  const pol = o.pol ?? itm?.pol ?? 'V';
  const dKm = R.distanciaKm(s.a, s.b);
  const mod = obtenerModelo(modelo);
  // Antenas (como antenasActuales de app.js): con diagramas o con B girada, las ganancias hacia el otro extremo y L_pol
  const ant = o.antenas !== false && s.ext
    ? antenasEnlace({ extA: s.ext.a, extB: s.ext.b, k, fMHz: s.fMHz, dKm, girada: !!s.girada, xpd: o.xpd ?? XPD_DEFECTO, puntos, f: o.f })
    : null;
  const e = {
    fValor: s.fr?.v ?? s.fMHz, fUnidad: s.fr?.u ?? 'MHz', fMHz: s.fMHz,
    pValor: s.pot?.v ?? s.ptxDbm, pUnidad: s.pot?.u ?? 'dBm', ptxDbm: s.ptxDbm,
    gtx: s.gtx, grx: s.grx, ltx: s.ltx, lrx: s.lrx, sens: s.sens, hA: s.hA, hB: s.hB, k,
  };
  if (ant?.activo) { e.gtxMax = e.gtx; e.grxMax = e.grx; e.gtx = ant.a.g.co; e.grx = ant.b.g.co; e.lpol = ant.lpol; }
  const resModelo = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm });
  const altKm = altitudMediaKm(puntos, s.hA, s.hB);
  const medio = puntoMedio(s.a, s.b);
  // Gases (P.676-13), como gasesActuales() de app.js
  let gas = null;
  if (gases) {
    const clima = datosClima(datos, medio, altKm, disp.propios);
    const ref = atmosferaReferencia(altKm);
    const T = clima.T.v ?? ref.T, rho = clima.rho.v ?? 7.5 * Math.exp(-altKm / 2);
    const origen = clima.T.v != null && clima.rho.v != null ? (clima.T.propio || clima.rho.propio ? 'valores propios y mapas de la UIT' : 'mapas de la UIT (P.1510-1 y P.836-6)')
      : datos ? 'atmósfera de referencia (P.835-7)' : 'atmósfera de referencia (P.835-7) mientras se cargan los mapas';
    gas = { ...atenuacionGases({ fGHz: s.fMHz / 1000, dKm, altKm, T, rho }), altKm, origen };
  }
  const Ag = gas?.A || 0;
  const pres = R.presupuesto({ ptxDbm: s.ptxDbm, gtx: e.gtx, grx: e.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: resModelo.perdida + Ag + (e.lpol || 0), sensibilidad: s.sens });
  const res = { id: s.id, s, e, dKm, modelo: mod, resModelo, gases: gas, pres, an: null, dif: null, ant: ant?.activo ? ant : null, antTodas: ant };
  if (!puntos) { res.ev = evaluarEnlace(pres, null, null, undefined, resModelo); res.margen = res.ev.margenCorregido; res.disp = { pendiente: 'Esperando el perfil del terreno.' }; return res; }
  const an = R.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k });
  // 1.7.7: P.526-16 § 4.3 en cada salto o tramo; 1.8.3: sin la vegetación (no es opaca)
  const dif = resModelo.incluyeTerreno ? null : difraccionMultiobstaculo(puntos.some((p) => p.veg > 0)
    ? R.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k, conVegetacion: false }) : an, s.fMHz);
  const ev = evaluarEnlace(pres, an, dif, undefined, resModelo);
  // Altura mínima con el criterio elegido (alturasSegunCriterio de app.js)
  const alt = o.p530
    ? alturasMinimasP530({ dKm, clima: o.p530.clima, obstaculo: o.p530.obstaculo, analizar: (kk) => R.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k: kk }), minimas: R.alturasMinimas })
    : R.alturasMinimas(an);
  Object.assign(res, { an, dif, ev, margen: ev.margenCorregido, alt });
  // Entrada de la P.530, como entradaDisponibilidad() de app.js (margen con la pérdida al 50 % del tiempo)
  let L = resModelo.perdida;
  if (resModelo.incluyeTerreno && resModelo.parametros.tiempo !== 50) L = mod.calcular({ dKm, fMHz: s.fMHz, perfil: puntos, hA: s.hA, hB: s.hB, itm: { ...itm, tiempo: 50 } }).perdida;
  const Lp = e.lpol || 0;
  const p50 = R.presupuesto({ ptxDbm: s.ptxDbm, gtx: e.gtx, grx: e.grx, ltx: s.ltx, lrx: s.lrx, perdidaTrayecto: L + Ag + Lp, sensibilidad: s.sens });
  const F = p50.margen - (!resModelo.incluyeTerreno && dif ? dif.J : 0);
  res.p50 = p50;   // 1.7.6: presupuesto con la pérdida al 50 % del tiempo (lo usa el repetidor pasivo)
  const ptos = puntos.filter((p) => p.z != null);
  const ht = ptos.reduce((acc, p) => acc + p.z, 0) / ptos.length;
  if (!datos && Object.keys(disp.propios || {}).length < 5) { res.disp = { pendiente: 'Cargando los mapas climáticos de la UIT…' }; return res; }
  const clima = datosClima(datos, medio, altKm, disp.propios);
  res.L50 = L;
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
  res.objetivo.U1 = res.U1; res.objetivo.U2 = res.U2; res.objetivo.F1 = s1.ent.F; res.objetivo.F2 = s2.ent.F;
  return res;
}

/**
 * Capacidad del enlace con repetidor (la del salto más lento en cada momento).
 * Cada salto con su tabla (calcularCapacidad, como capacidadActual de app.js: su frecuencia, el umbral de su
 * receptor y su P.530); para cada modulación, el enlace funciona si funcionan los dos saltos: U = U₁ + U₂
 * (como mucho 100 %), igual que la indisponibilidad total. Garantizada y media, con las mismas reglas.
 * @param h1, h2  resultados de calcularSalto
 * @param cap     opciones de la tarjeta (normalizarCapacidad)
 */
export function capacidadSaltos(h1, h2, cap) {
  const una = (hs) => {
    const base = { fGHz: hs.s.fMHz / 1000, cap, sens: hs.s.sens };
    if (!hs.an) return calcularCapacidad(base);
    if (!hs.ent) return { ...calcularCapacidad(base), pendiente: hs.disp?.pendiente };
    return calcularCapacidad({ ...base, F: hs.ent.F, dispCon: (F) => calcularDisponibilidad({ ...hs.ent, F }) });
  };
  const c1 = una(h1), c2 = una(h2);
  const filas = c1.filas.map((x, i) => {
    const y = c2.filas[i];
    const ambos = x.umbral != null && y.umbral != null;
    // El umbral, el margen y la fila de la norma que se muestran son los del salto con menos margen para esa modulación
    const lento = x.margen != null && y.margen != null && y.margen < x.margen ? y : x;
    const fila = { ...x, umbral: ambos ? lento.umbral : null, etsi: lento.etsi, umbralPropio: x.umbralPropio, salto: lento === y ? 2 : 1,
      margen1: x.margen, margen2: y.margen, umbral1: x.umbral, umbral2: y.umbral, U1: x.indisp, U2: y.indisp };
    delete fila.margen; delete fila.indisp; delete fila.disp; delete fila.minAno;
    if (x.margen != null && y.margen != null) fila.margen = Math.min(x.margen, y.margen);
    if (x.indisp != null && y.indisp != null) {
      fila.indisp = Math.min(100, x.indisp + y.indisp);
      fila.disp = 100 - fila.indisp;
      fila.minAno = (fila.indisp / 100) * MIN_ANO;
    }
    return fila;
  });
  const res = resumirCapacidad({ filas, banda: c1.banda, banda2: c2.banda, hueco: c1.hueco, fGHz: c1.fGHz, cs: cap.cs, alfa: cap.alfa, r: cap.r, objetivo: cap.objetivo, saltos: [c1, c2], repetidor: true });
  const pend = c1.pendiente || c2.pendiente;
  if (pend) res.pendiente = pend;
  return res;
}

// ---------- Cálculos paso a paso de la combinación (versión 1.7.4) ----------
export function pasosRepetidor(c, f) {
  if (!c) return [];
  const G = 'Enlace con repetidor activo A–R–B';
  const [s1, s2] = c.saltos;
  const pc = (x) => textoPorcentaje(x, f);
  const pasos = [{
    grupo: G, id: 'rep-margen', titulo: 'Margen del enlace: el del peor salto',
    corta: 'M = mín(M<sub>1</sub>, M<sub>2</sub>)',
    datos: `Salto 1 (A → R): d<sub>1</sub> = ${f(s1.dKm, 3)} km; salto 2 (R → B): d<sub>2</sub> = ${f(s2.dKm, 3)} km; d<sub>1</sub> + d<sub>2</sub> = ${f(c.dKm, 3)} km`,
    formula: 'M = mín(M<sub>1</sub>, M<sub>2</sub>)  (cada margen con la difracción de su salto, si la hay)',
    sustitucion: `M = mín(${f(s1.margen, 2)} dB, ${f(s2.margen, 2)} dB)`,
    resultado: `M = ${f(c.margen, 2)} dB (salto ${c.peor})`,
    nota: 'El repetidor activo recibe, regenera y vuelve a transmitir la señal: cada salto es un enlace completo, con su presupuesto y su receptor. El enlace funciona si funcionan los dos, así que el margen del enlace es el del salto más débil.',
  }];
  if (c.U == null) return pasos;
  pasos.push({
    grupo: G, id: 'rep-indisp', titulo: 'Indisponibilidad del enlace: suma de la de los dos saltos',
    corta: 'U = U<sub>1</sub> + U<sub>2</sub>',
    datos: `P.530 de cada salto con su clima en su punto medio: U<sub>1</sub> = ${pc(c.U1)} %, U<sub>2</sub> = ${pc(c.U2)} %`,
    formula: 'U = U<sub>1</sub> + U<sub>2</sub> (como mucho 100 %);  t = U/100 · 525 960 min',
    sustitucion: `U = ${pc(c.U1)} + ${pc(c.U2)}`,
    resultado: `U = ${pc(c.U)} % (${textoTiempo(c.min, f)} al año)`,
    nota: `El salto ${c.domina} consume el ${f(c.parte[c.domina - 1] * 100, 0)} % del tiempo de corte. ` + 'Los desvanecimientos de los dos saltos se suponen independientes y poco frecuentes: la probabilidad de que coincidan es despreciable frente a la suma (aproximación habitual para enlaces de varios vanos; la UIT-R F.1703, recomienda 5, fija el objetivo para el enlace completo y deja el reparto por vano al operador).',
  });
  const o = c.objetivo;
  if (o && !o.pendiente && !o.error && o.U != null) {
    pasos.push({
      grupo: G, id: 'rep-objetivo', titulo: 'Objetivo de disponibilidad con los dos saltos',
      corta: 'U<sub>1</sub>(F<sub>1</sub> + Δ) + U<sub>2</sub>(F<sub>2</sub> + Δ) = U<sub>obj</sub>',
      datos: `Objetivo D<sub>obj</sub> = ${textoObjetivo(o.objetivo, f)}${o.f1703 ? ` (UIT-R F.1703, ${o.f1703.nombre}, con L = d<sub>1</sub> + d<sub>2</sub>)` : ' (pestaña Datos)'}; F<sub>1</sub> = ${f(o.F1, 2)} dB, F<sub>2</sub> = ${f(o.F2, 2)} dB`,
      formula: 'Se busca el mismo cambio de margen Δ en los dos saltos que deja U<sub>1</sub> + U<sub>2</sub> = U<sub>obj</sub> (regula falsi sobre F′ = mín(F<sub>1</sub>, F<sub>2</sub>) + Δ);  dB que faltan o sobran en cada salto: −Δ',
      sustitucion: `U<sub>obj</sub> = ${pc(o.Uobj)} % (${textoTiempo(o.minObj, f)});  U = ${pc(o.U)} %${o.alcanzable ? `;  Δ = ${f(-o.dF, 2)} dB` : ''}`,
      resultado: `${o.cumple ? 'Cumple' : 'No cumple'}${o.alcanzable ? (o.dF >= 0 ? ` (sobran ${f(o.dF, 1)} dB en cada salto)` : ` (faltan ${f(-o.dF, 1)} dB en cada salto)`) : ''}`,
      nota: `Un mismo Δ en los dos saltos es la forma más sencilla de repartir la mejora (por ejemplo, la misma ganancia de antena de más en cada salto); el operador puede repartirla de otra forma.${o.avisos?.length ? ` ${o.avisos.join(' ')}` : ''}`,
    });
  }
  return pasos;
}

// =====================================================================
// Versión 1.7.6 (R1): repetidor PASIVO de dos antenas espalda con espalda
// Criterios (cada uno se explica en los pasos y en el LEEME § 20):
//  1. Presupuesto: un solo enlace con un solo receptor (B). La antena de R hacia A capta la señal, el latiguillo
//     (l_c) la lleva a la antena hacia B, que la vuelve a radiar sin amplificar:
//       P_rx,B = P_tx,A − l_A + G_A − L₁ + G_R,A − l_c + G_R,B − L₂ + G_B − l_B
//     (L₁, L₂: pérdidas de cada tramo con su modelo, gases, L_pol y, en espacio libre, la difracción de su perfil).
//     Un solo margen M = P_rx,B − umbral de B; el veredicto, con el peor despeje de los dos tramos.
//  2. Multitrayecto (UIT-R P.530-19 § 2.3.1): cada tramo con su longitud, sus alturas, su inclinación y su K y dN75
//     en su punto medio, y con el margen F de todo el enlace (el único receptor está en B); p_mp = p_mp1 + p_mp2.
//     La P.530 no trata el multitrayecto de los pasivos: es el criterio de los programas de planificación
//     (Pathloss: suma de la probabilidad de cada tramo) y el de la suma de probabilidades de varios vanos (§ 2.3.7).
//  3. Lluvia (P.530-19 § 2.4.6.4.2 → § 2.4.6.4.1, ec. 98): un solo trayecto de longitud d = d₁ + d₂, con R0,01, h0 y
//     P0 del punto medio del recorrido A–R–B, la inclinación de A a B y la misma polarización en los dos tramos.
//     Si los tramos no son casi paralelos (desvío en R > DESVIO_NOTA1), la Nota 1 del § 2.4.6.4.1: se calcula r con
//     d₁ + d₂ y con la distancia en línea recta A–B y se promedian las dos A0,01.
//  4. Total: U = p_mp1 + p_mp2 + p_lluvia frente al objetivo (con la F.1703, longitud d₁ + d₂) y un único margen
//     necesario (no «en cada salto»); capacidad con el umbral de B y esta misma indisponibilidad.
// =====================================================================
export const DESVIO_NOTA1 = 5;   // grados de desvío en R a partir de los cuales se aplica la Nota 1 (criterio de la app)

// Punto del recorrido A–R–B a la mitad de su longitud (sobre el tramo en que cae)
export function puntoRecorrido(a, r, b) {
  const d1 = R.distanciaKm(a, r), d2 = R.distanciaKm(r, b), m = (d1 + d2) / 2;
  return m <= d1 ? R.puntoEnTrayecto(a, r, d1 > 0 ? m / d1 : 0) : R.puntoEnTrayecto(r, b, d2 > 0 ? (m - d1) / d2 : 1);
}
// Desvío en R (grados): 180° menos el ángulo A–R–B (0° = A, R y B en línea; tramos «paralelos»)
export function desvioEnR(a, r, b) {
  let ang = Math.abs(R.rumbo(r, a) - R.rumbo(r, b)) % 360;
  if (ang > 180) ang = 360 - ang;
  return 180 - ang;
}

/**
 * Lluvia del enlace con repetidor pasivo (§ 2.4.6.4, ec. 98, y Nota 1 del § 2.4.6.4.1).
 * @param o.dKm  d₁ + d₂;  o.dAB  distancia en línea recta A–B;  o.desvio  desvío en R (°)
 * @param o.yA, o.yB  cotas de las antenas de A y de B (m);  o.clima  datosClima del punto medio del recorrido
 */
export function lluviaPasivo({ dKm, dAB, desvio, fGHz, pol, yA, yB, F, clima, nieve = true }) {
  const falta = ['R001', 'h0', 'P0'].filter((k) => clima[k]?.v == null);
  if (falta.length) return { error: `Faltan datos climáticos (${falta.join(', ')}) en el punto medio del recorrido A–R–B: está fuera de la zona de los mapas incluidos (26–45° N, 19° O–5° E). Escríbelos a mano.` };
  const elev = (Math.atan2(yB - yA, dKm * 1000) * 180) / Math.PI;
  const tau = pol === 'V' ? 90 : 0;
  const c838 = coeficientesLluvia(fGHz, elev, tau);
  const R001 = clima.R001.v;
  const gammaR = c838.k * R001 ** c838.alfa;
  const t = lluviaA001({ dKm, fGHz, R001, gammaR, alfa: c838.alfa });     // ec. (98): d = d₁ + d₂
  const ll = { ...c838, elev, tau, R001, propioR: !!clima.R001.propio, gammaR, dKm, dAB, desvio, r: t.r, A001suma: t.A001, nota1: desvio > DESVIO_NOTA1, A001: t.A001 };
  if (ll.nota1) {
    ll.rAB = factorDistanciaLluvia({ dKm: dAB, fGHz, R001, alfa: c838.alfa });
    ll.A001recta = gammaR * dKm * ll.rAB;
    ll.A001 = (ll.A001suma + ll.A001recta) / 2;
  }
  const lluvia = (p) => atenuacionLluviaP(ll.A001, fGHz, p);
  ll.hR = clima.h0.v * 1000 + 360;                                       // P.839-4, ec. (1)
  ll.P0 = clima.P0.v;
  const pr = porcentajePrecipitacion({ F, lluvia, A001: ll.A001, fGHz, P0: ll.P0, hrainm: ll.hR, h1: yA, h2: yB, nieve });
  Object.assign(ll, { p: pr.p, fuera: pr.fuera, caso: pr.caso, nieve });
  ll.A001total = nieve ? atenuacionLluviaNieve({ lluvia, P0: ll.P0, hrainm: ll.hR, h1: yA, h2: yB, p: 0.01 }).A : ll.A001;
  const avisos = [];
  if (dKm > 60) avisos.push('El método de lluvia de la P.530 se considera válido hasta 60 km (aquí, d₁ + d₂).');
  if (fGHz > 175) avisos.push('El método de lluvia de la P.530 se considera válido hasta 175 GHz.');
  if (pr.fuera === 'bajo') avisos.push('El margen es tan amplio que la lluvia lo supera menos del 0,001 % del año: el resultado es una extrapolación de la ec. (34).');
  if (pr.fuera === 'alto') avisos.push('El margen es tan escaso que la lluvia lo supera más del 1 % del año: la ec. (34) solo se ha validado entre el 0,001 y el 1 %.');
  if (fGHz < 5) avisos.push('Por debajo de unos 5 GHz la atenuación por lluvia suele ser despreciable.');
  ll.avisos = avisos;
  return ll;
}

/**
 * Enlace completo con repetidor pasivo.
 * @param saltos   saltosDesdeEstado con rep.tipo 'pasivo'
 * @param opc      opciones de calcularSalto (sin puntos)
 * @param perfiles [puntos del tramo 1 o null, puntos del tramo 2 o null]
 * @param o.objetivo | o.f1703  como en combinarActivo
 */
export function calcularPasivo(saltos, opc, perfiles, o = {}) {
  o = { objetivo: OBJETIVO_DEFECTO, ...o };
  const [s1, s2b] = saltos;
  const h1 = calcularSalto(s1, { ...opc, puntos: perfiles[0] || null });
  const J1 = h1.ev.J, lc = s2b.lc ?? 0;
  const prxR = h1.pres.prx - J1;                       // en los bornes de la antena de R hacia A
  const ptx2 = prxR - lc;                              // la que entra en la antena de R hacia B
  const s2 = { ...s2b, ptxDbm: ptx2, pot: { v: ptx2, u: 'dBm' } };
  const h2 = calcularSalto(s2, { ...opc, puntos: perfiles[1] || null });
  const J2 = h2.ev.J;
  const a = s1.a, r = s1.b, b = s2.b;
  const res = { tipo: 'pasivo', saltos: [h1, h2], dKm: h1.dKm + h2.dKm, dAB: R.distanciaKm(a, b), desvio: desvioEnR(a, r, b), J1, J2, lc, prxR, ptx2, prxB: h2.pres.prx - J2, sens: s2.sens };
  // Veredicto: margen en B con la difracción de los dos tramos y el peor despeje (la tarjeta lo explica)
  const ans = [h1.an, h2.an];
  const ORDEN = { despejado: 0, fresnel: 1, obstruido: 2 };
  const peorAn = ans.every(Boolean) ? (ORDEN[h2.an.estado] > ORDEN[h1.an.estado] ? h2.an : h1.an) : null;
  res.peorTramo = peorAn ? (peorAn === h1.an ? 1 : 2) : null;
  res.ev = evaluarEnlace({ margen: h2.pres.margen + J1 }, peorAn, peorAn ? { J: J1 + J2 } : null, undefined, h2.resModelo);
  res.margen = res.ev.margenCorregido;
  res.peor = res.peorTramo ?? 2;
  const f1703 = o.f1703 ? objetivoF1703({ ...o.f1703, dKm: res.dKm }) : null;
  const pend = [h1, h2].find((x) => !x.ent);
  if (pend) { res.objetivo = evaluarObjetivo({ objetivo: o.objetivo, f1703, r: { pendiente: pend.disp?.pendiente || 'Esperando el perfil del terreno.' } }); return res; }
  // Margen F de la P.530: el de B con la pérdida al 50 % del tiempo en los dos tramos
  const ptx2_50 = h1.p50.prx - J1 - lc;
  res.F = h2.ent.F + (ptx2_50 - ptx2);
  const climaLl = datosClima(opc.datos, puntoRecorrido(a, r, b), Math.max(0, (h1.an.yA + h2.an.yB) / 2000), opc.disp?.propios || {});
  const comun = { dKm: res.dKm, dAB: res.dAB, desvio: res.desvio, fGHz: s1.fMHz / 1000, pol: h1.ent.pol, yA: h1.an.yA, yB: h2.an.yB, clima: climaLl, nieve: h1.ent.nieve };
  const conF = (F) => {
    const t = [h1, h2].map((h) => calcularDisponibilidad({ ...h.ent, F }));
    const malo = t.find((x) => x.error);
    if (malo) return { error: malo.error };
    const ll = lluviaPasivo({ ...comun, F });
    if (ll.error) return { error: ll.error };
    const pMp = t[0].mp.pAnual + t[1].mp.pAnual;
    const indisp = Math.min(100, pMp + ll.p);
    const avisos = [...t.flatMap((x, i) => (x.mp.avisos || []).map((v) => `Tramo ${i + 1}: ${v}`)), ...ll.avisos];
    return { F, tramos: t, mp: { pAnual: pMp, p1: t[0].mp.pAnual, p2: t[1].mp.pAnual }, ll, indisp, disp: 100 - indisp, minAno: (indisp / 100) * MIN_ANO, avisos };
  };
  const base = conF(res.F);
  res.conF = conF;
  if (base.error) { res.objetivo = evaluarObjetivo({ objetivo: o.objetivo, f1703, r: { error: base.error } }); return res; }
  res.dispPas = base;
  res.U = base.indisp; res.min = base.minAno;
  // Tarjeta de disponibilidad de cada tramo: su multitrayecto con el F del enlace (su lluvia queda como referencia)
  h1.disp = base.tramos[0]; h2.disp = base.tramos[1];
  res.objetivo = evaluarObjetivo({ objetivo: o.objetivo, f1703, r: base, indispCon: conF });
  res.objetivo.pasivo = true;
  return res;
}

/** Capacidad del enlace con repetidor pasivo: la tabla de B (umbral de B, frecuencia única) con U del pasivo. */
export function capacidadPasivo(c, cap) {
  const h2 = c.saltos[1];
  const base = { fGHz: h2.s.fMHz / 1000, cap, sens: h2.s.sens };
  if (!c.saltos.every((x) => x.an)) return calcularCapacidad(base);
  if (c.F == null || !c.dispPas) return { ...calcularCapacidad(base), pendiente: c.objetivo?.pendiente || c.objetivo?.error || 'Esperando los datos climáticos.' };
  return calcularCapacidad({ ...base, F: c.F, dispCon: c.conF });
}

// ---------- Cálculos paso a paso del repetidor pasivo (versión 1.7.6) ----------
export function pasosPasivo(c, f) {
  if (!c) return [];
  const G = 'Enlace con repetidor pasivo A–R–B';
  const [h1, h2] = c.saltos;
  const pc = (x) => textoPorcentaje(x, f);
  const L1 = h1.resModelo.perdida + (h1.gases?.A || 0) + (h1.e.lpol || 0);
  const L2 = h2.resModelo.perdida + (h2.gases?.A || 0) + (h2.e.lpol || 0);
  const itm = !!h2.resModelo.incluyeTerreno;
  const pasos = [{
    grupo: G, id: 'pas-presupuesto', titulo: 'Potencia recibida en B: un solo presupuesto',
    corta: 'P<sub>rx,B</sub> = PIRE<sub>A</sub> − L<sub>1</sub> + G<sub>R,A</sub> − l<sub>c</sub> + G<sub>R,B</sub> − L<sub>2</sub> + G<sub>B</sub> − l<sub>B</sub>',
    datos: `Tramo 1 (A → R): d<sub>1</sub> = ${f(h1.dKm, 3)} km, L<sub>1</sub> = ${f(L1, 2)} dB${c.J1 ? ` + J<sub>1</sub> = ${f(c.J1, 2)} dB` : ''}; tramo 2 (R → B): d<sub>2</sub> = ${f(h2.dKm, 3)} km, L<sub>2</sub> = ${f(L2, 2)} dB${c.J2 ? ` + J<sub>2</sub> = ${f(c.J2, 2)} dB` : ''}; G<sub>R,A</sub> = ${f(h1.e.grx, 2)} dBi, G<sub>R,B</sub> = ${f(h2.e.gtx, 2)} dBi, l<sub>c</sub> = ${f(c.lc, 2)} dB`,
    formula: 'P<sub>R</sub> = P<sub>tx,A</sub> − l<sub>A</sub> + G<sub>A</sub> − L<sub>1</sub> − J<sub>1</sub> + G<sub>R,A</sub>  (en los bornes de la antena de R hacia A);  P<sub>rx,B</sub> = P<sub>R</sub> − l<sub>c</sub> + G<sub>R,B</sub> − L<sub>2</sub> − J<sub>2</sub> + G<sub>B</sub> − l<sub>B</sub>',
    sustitucion: `P<sub>R</sub> = ${f(h1.s.ptxDbm, 2)} − ${f(h1.s.ltx, 2)} + ${f(h1.e.gtx, 2)} − ${f(L1, 2)}${c.J1 ? ` − ${f(c.J1, 2)}` : ''} + ${f(h1.e.grx, 2)} = ${f(c.prxR, 2)} dBm;  P<sub>rx,B</sub> = ${f(c.prxR, 2)} − ${f(c.lc, 2)} + ${f(h2.e.gtx, 2)} − ${f(L2, 2)}${c.J2 ? ` − ${f(c.J2, 2)}` : ''} + ${f(h2.e.grx, 2)} − ${f(h2.s.lrx, 2)}`,
    resultado: `P<sub>rx,B</sub> = ${f(c.prxB, 2)} dBm`,
    nota: 'Criterio: el repetidor pasivo no amplifica ni regenera. La antena de R que mira a A capta la señal, el latiguillo y los conectores (l<sub>c</sub>) la llevan a la antena que mira a B y esta la vuelve a radiar. Es un único enlace con un solo receptor (el de B), así que hay un solo presupuesto y un solo margen: es la forma de calcularlo de las instaladoras y de los programas de planificación (por ejemplo, Pathloss). Cada tramo lleva sus propias pérdidas (modelo de propagación, gases y desacoplo de polarización) y, en espacio libre, la difracción de su perfil.',
  }];
  // Comparación clásica con el enlace directo en espacio libre (ganancia neta del pasivo)
  const fMHz = h1.s.fMHz;
  const Lfs1 = R.perdidasEspacioLibre(h1.dKm, fMHz), Lfs2 = R.perdidasEspacioLibre(h2.dKm, fMHz), Lab = R.perdidasEspacioLibre(c.dAB, fMHz);
  const Gn = h1.e.grx + h2.e.gtx - c.lc - (Lfs1 + Lfs2 - Lab);
  pasos.push({
    grupo: G, id: 'pas-neta', titulo: 'Ganancia neta del pasivo frente a un enlace directo A–B',
    corta: 'G<sub>neta</sub> = G<sub>R,A</sub> + G<sub>R,B</sub> − l<sub>c</sub> − ΔL<sub>el</sub>',
    datos: `d<sub>1</sub> = ${f(h1.dKm, 3)} km, d<sub>2</sub> = ${f(h2.dKm, 3)} km, recta A–B d<sub>AB</sub> = ${f(c.dAB, 3)} km, f = ${f(fMHz, 1)} MHz`,
    formula: 'ΔL<sub>el</sub> = L<sub>el</sub>(d<sub>1</sub>) + L<sub>el</sub>(d<sub>2</sub>) − L<sub>el</sub>(d<sub>AB</sub>), con L<sub>el</sub>(d) = 32,45 + 20·log d(km) + 20·log f(MHz)  (espacio libre en cada distancia)',
    sustitucion: `L<sub>el</sub>(d<sub>1</sub>) = ${f(Lfs1, 2)} dB, L<sub>el</sub>(d<sub>2</sub>) = ${f(Lfs2, 2)} dB, L<sub>el</sub>(d<sub>AB</sub>) = ${f(Lab, 2)} dB;  G<sub>neta</sub> = ${f(h1.e.grx, 2)} + ${f(h2.e.gtx, 2)} − ${f(c.lc, 2)} − (${f(Lfs1, 2)} + ${f(Lfs2, 2)} − ${f(Lab, 2)})`,
    resultado: `G<sub>neta</sub> = ${f(Gn, 2)} dB`,
    nota: (Gn < 0 ? `Con G<sub>neta</sub> negativa, el pasivo pierde ${f(-Gn, 1)} dB frente a un trayecto directo A–B despejado. ` : `Con G<sub>neta</sub> positiva, el pasivo gana ${f(Gn, 1)} dB frente a un trayecto directo A–B despejado. `) + 'Solo es una comparación (todo en espacio libre): el pasivo se usa cuando el trayecto directo A–B está obstruido. Las pérdidas de dos tramos suman mucho más que las de uno; por eso el pasivo solo compensa con antenas grandes en R y con un tramo corto (cuanto más corto el tramo más corto, menos se pierde).',
  });
  pasos.push({
    grupo: G, id: 'pas-margen', titulo: 'Margen del enlace: uno solo, en B',
    corta: 'M = P<sub>rx,B</sub> − U<sub>rx,B</sub>',
    datos: `Umbral del receptor de B U<sub>rx,B</sub> = ${f(c.sens, 1)} dBm${itm ? ' (Longley–Rice: pérdidas al porcentaje de tiempo elegido en cada tramo)' : ''}`,
    formula: 'M = P<sub>rx,B</sub> − U<sub>rx,B</sub>',
    sustitucion: `M = ${f(c.prxB, 2)} − (${f(c.sens, 2)})`,
    resultado: `M = ${f(c.margen, 2)} dB`,
    nota: `No hay receptor en R: no hay un margen en R ni «peor salto». El veredicto usa este margen y el peor despeje de los dos tramos${c.peorTramo ? ` (tramo ${c.peorTramo})` : ''}.${itm ? ' Con Longley–Rice, sumar las pérdidas de los dos tramos al mismo porcentaje de tiempo es una aproximación conservadora (los dos tramos rara vez están a la vez en ese caso).' : ''}`,
  });
  if (c.U == null || !c.dispPas) return pasos;
  const d = c.dispPas, ll = d.ll;
  pasos.push({
    grupo: G, id: 'pas-f', titulo: 'Margen frente a desvanecimientos planos (F)',
    corta: 'F = M con las pérdidas al 50 % del tiempo',
    datos: `Mismo presupuesto con la pérdida de cada tramo al 50 % del tiempo${itm ? '' : ' (en espacio libre coincide con el anterior)'}`,
    formula: 'F = P<sub>rx,B</sub>(50 %) − U<sub>rx,B</sub> − J<sub>1</sub> − J<sub>2</sub>',
    sustitucion: `F = ${f(c.F, 2)} dB`,
    resultado: `F = ${f(c.F, 2)} dB`,
    nota: 'Es el margen de todo el enlace: un desvanecimiento en cualquiera de los dos tramos lo consume entero, porque el único receptor está en B. Por eso los dos tramos se evalúan con este mismo F.',
  });
  pasos.push({
    grupo: G, id: 'pas-mp', titulo: 'Multitrayecto: suma de los dos tramos con el margen del enlace',
    corta: 'p<sub>mp</sub> = p<sub>mp,1</sub>(F) + p<sub>mp,2</sub>(F)',
    datos: `Cada tramo con la P.530-19 § 2.3.1 (su longitud, sus alturas, su inclinación y K, dN<sub>75</sub> de su punto medio)${h1.dKm <= 5 || h2.dKm <= 5 ? '; un tramo de 5 km o menos no se calcula (como en el enlace directo)' : ''}`,
    formula: 'p<sub>mp</sub> = p<sub>mp,1</sub> + p<sub>mp,2</sub>  (% del año)',
    sustitucion: `p<sub>mp</sub> = ${pc(d.mp.p1)} + ${pc(d.mp.p2)}`,
    resultado: `p<sub>mp</sub> = ${pc(d.mp.pAnual)} %`,
    nota: 'Criterio: la P.530 no trata el multitrayecto de los repetidores pasivos. Se usa el de los programas de planificación (Pathloss divide el trayecto en sus tramos y suma la probabilidad de desvanecimiento de cada uno), que coincide con el de la P.530 para varios vanos (§ 2.3.7: la suma de probabilidades es una cota superior). Los cálculos de cada tramo están en sus grupos «Tramo 1» y «Tramo 2».',
  });
  pasos.push({
    grupo: G, id: 'pas-a001', titulo: 'Lluvia: un solo trayecto de longitud d₁ + d₂ (P.530 § 2.4.6.4)',
    corta: ll.nota1 ? 'A<sub>0,01</sub> = ½·γ<sub>R</sub>·d·[r(d) + r(d<sub>AB</sub>)]' : 'A<sub>0,01</sub> = γ<sub>R</sub>·d·r,  d = d<sub>1</sub> + d<sub>2</sub>',
    datos: `d = ${f(ll.dKm, 3)} km, d<sub>AB</sub> = ${f(ll.dAB, 3)} km, desvío en R = ${f(ll.desvio, 1)}°; punto medio del recorrido A–R–B: R<sub>0,01</sub> = ${f(ll.R001, 1)} mm/h (${ll.propioR ? 'valor propio' : 'mapa de la UIT-R P.837-8'}); inclinación A–B = ${f(ll.elev, 3)}°, polarización ${ll.tau === 90 ? 'vertical' : 'horizontal'} en los dos tramos; k = ${f(ll.k, 5)}, α = ${f(ll.alfa, 4)} (P.838-3)`,
    formula: 'γ<sub>R</sub> = k·R<sub>0,01</sub><sup>α</sup>;  r con la ec. (32);  A<sub>0,01</sub> = γ<sub>R</sub>·d·r (ec. 33) con d = d<sub>1</sub> + d<sub>2</sub> (ec. 98)' + (ll.nota1 ? ';  Nota 1: media de las A<sub>0,01</sub> con r(d<sub>1</sub> + d<sub>2</sub>) y con r(d<sub>AB</sub>)' : ''),
    sustitucion: `γ<sub>R</sub> = ${f(ll.gammaR, 4)} dB/km;  r(d) = ${f(ll.r, 4)}${ll.nota1 ? `, r(d<sub>AB</sub>) = ${f(ll.rAB, 4)};  A<sub>0,01</sub> = ½·(${f(ll.A001suma, 2)} + ${f(ll.A001recta, 2)})` : ''}`,
    resultado: `A<sub>0,01</sub> = ${f(ll.A001, 2)} dB`,
    nota: `Criterio: para dos antenas espalda con espalda con la misma polarización en los dos tramos, la P.530-19 (§ 2.4.6.4.2) remite al método de los reflectores planos (§ 2.4.6.4.1): un solo trayecto cuya longitud es la suma de los tramos (ec. 98). La lluvia que afecta a un tramo afecta a todo el enlace, y un chubasco puede cubrir los dos tramos a la vez, así que no se suman dos probabilidades. ${ll.nota1 ? `Como el desvío en R (${f(ll.desvio, 1)}°) supera ${DESVIO_NOTA1}°, los tramos no son casi paralelos y se aplica la Nota 1 del § 2.4.6.4.1: se calcula r con d<sub>1</sub> + d<sub>2</sub> y con la recta A–B y se promedia (el manual de la UIT sobre radioenlaces fijos indica que esta corrección no está comprobada; la Nota también admite tratar los tramos como trayectos independientes).` : `El desvío en R (${f(ll.desvio, 1)}°) no supera ${DESVIO_NOTA1}° (umbral de la app): los tramos son casi paralelos y basta con d<sub>1</sub> + d<sub>2</sub>.`}`,
  });
  pasos.push({
    grupo: G, id: 'pas-lluvia', titulo: 'Porcentaje del año en que la precipitación supera F',
    corta: 'A<sub>p</sub> = F  →  p<sub>lluvia</sub>',
    datos: `F = ${f(c.F, 2)} dB; h<sub>R</sub> = ${f(ll.hR, 0)} m, P<sub>0</sub> = ${f(ll.P0, 3)} %; cotas de las antenas de A y B: ${f(h1.an.yA, 1)} m y ${f(h2.an.yB, 1)} m`,
    formula: ll.nieve ? 'p tal que A<sub>p</sub>(lluvia y nieve húmeda, § 2.4.2) = F' : 'p tal que A<sub>0,01</sub>·C<sub>1</sub>·p<sup>−(C<sub>2</sub> + C<sub>3</sub>·log p)</sup> = F',
    sustitucion: `A<sub>0,01</sub> = ${f(ll.A001, 2)} dB, F = ${f(c.F, 2)} dB`,
    resultado: `p<sub>lluvia</sub> = ${pc(ll.p)} %`,
    nota: 'Las alturas de la capa de fusión y la inclinación son las de los extremos A y B (el trayecto equivalente va de A a B). La lluvia de la tarjeta «Disponibilidad» de cada tramo es solo de referencia: la que cuenta es esta.',
  });
  pasos.push({
    grupo: G, id: 'pas-total', titulo: 'Indisponibilidad del enlace con repetidor pasivo',
    corta: 'U = p<sub>mp,1</sub> + p<sub>mp,2</sub> + p<sub>lluvia</sub>',
    datos: `p<sub>mp,1</sub> = ${pc(d.mp.p1)} %, p<sub>mp,2</sub> = ${pc(d.mp.p2)} %, p<sub>lluvia</sub> = ${pc(ll.p)} %`,
    formula: 'U = p<sub>mp</sub> + p<sub>lluvia</sub> (como mucho 100 %);  t = U/100 · 525 960 min',
    sustitucion: `U = ${pc(d.mp.pAnual)} + ${pc(ll.p)}`,
    resultado: `U = ${pc(c.U)} % (${textoTiempo(c.min, f)} al año)`,
    nota: `Como en el enlace directo (P.530 § 7), se suman el multitrayecto y la precipitación. ${d.avisos?.length ? d.avisos.join(' ') : ''}`.trim(),
  });
  return pasos;
}
