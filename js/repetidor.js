/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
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
// El repetidor pasivo y el repetidor en la vista básica llegan en la 1.7.6 (plan R1 y R7; renumerado el 07-12-2026).
// =====================================================================

import * as R from './radio.js';
import * as DG from './diagramas.js';
import { obtenerModelo } from './modelos.js';
import { evaluarEnlace } from './veredicto.js';
import { atmosferaReferencia } from './p676.js';
import { alturasMinimasP530 } from './p530.js';
import { datosClima, calcularDisponibilidad, atenuacionGases, puntoMedio, MIN_ANO } from './disponibilidad.js';
import { evaluarObjetivo, objetivoF1703, OBJETIVO_DEFECTO, textoPorcentaje, textoTiempo, textoObjetivo } from './objetivo.js';
import { calcularCapacidad, resumirCapacidad } from './capacidad.js';
import { XPD_DEFECTO } from './diagramas-norma.js';
import { antenasEnlace } from './antenas.js';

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
  for (const [k, lo, hi] of [['hA', 0, 500], ['hB', 0, 500], ['gA', -10, 70], ['gB', -10, 70], ['lA', 0, 100], ['lB', 0, 100]]) r[k] = num(s[k], lo, hi) ?? REP_DEFECTO[k];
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
  const dif = resModelo.incluyeTerreno ? null : R.difraccionObstaculoPrincipal(an, s.fMHz);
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
  const res = resumirCapacidad({ filas, banda: c1.banda, banda2: c2.banda, cs: cap.cs, alfa: cap.alfa, r: cap.r, objetivo: cap.objetivo, saltos: [c1, c2], repetidor: true });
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
