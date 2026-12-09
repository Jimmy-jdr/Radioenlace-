/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// busqueda-r.js — Búsqueda automática de la posición del repetidor R (versión 1.7.8, R6). Sin DOM:
// se usa igual en el Web Worker (busqueda-r-worker.js), en el respaldo sin worker y en las pruebas de Node.
//
// Criterio aprobado por el autor el 09-12-2026:
//  · Zona: elipse con focos en A y B, d_AR + d_RB ≤ 1,3·d_AB; ningún salto por debajo del 10 % de d_AB.
//  · Malla regular de unas 600 posiciones (paso ≥ 100 m), orientada según A–B.
//  · Relieve: las mismas teselas fijas del MDT25 del IGN (y el respaldo de Copernicus) que el perfil y la
//    cobertura, descargadas una vez para toda la zona; cada salto con puntosPerfil() y asignarCotas(): el perfil
//    de cada candidato es el mismo que el de la app con R en ese punto (bit a bit, como la cobertura).
//  · En cada posición, la altura mínima de cada antena de R con el criterio de despeje de la app (60 % de r₁,
//    UIT-R P.530-19 § 2.2.2, o el criterio completo del § 2.2.2.1): fórmula cerrada de radio.alturasMinimas(),
//    porque el despeje es lineal en la cota de la antena (salto 1: R es el extremo B con A fija; salto 2: R es
//    el extremo A con B fija). Se redondea hacia arriba al decímetro, como la tarjeta «Altura mínima».
//  · Con esas alturas, el enlace completo por el camino de la app (saltosDesdeEstado, calcularSalto y
//    combinarActivo, o calcularPasivo): margen, indisponibilidad total y objetivo, igual que en Cálculos.
//  · Orden: primero las posiciones con el despeje cumplido y un mástil ≤ 30 m (editable); después, el criterio
//    elegido: menor indisponibilidad total (por defecto), mayor margen del enlace o menor mástil.
//  · Se muestran las 5 mejores.
// Criterios de la app (no los fija ninguna norma; se explican en la interfaz):
//  · Altura mínima práctica de una antena en R: 3 m (aunque el relieve permita menos).
//  · Ningún salto de más de 80 km (el MDT25 del IGN es el relieve de la app hasta 80 km por trayecto).
//  · Con el mismo valor del criterio, gana el mástil más bajo y después el recorrido A–R–B más corto.
// =====================================================================
import * as R from './radio.js';
import { puntosPerfil, asignarCotas } from './terreno.js';
import { saltosDesdeEstado, calcularSalto, combinarActivo, calcularPasivo, DESVIO_NOTA1 } from './repetidor.js';
import { alturasMinimasP530 } from './p530.js';

export const BUSQ = {
  factor: 1.3,          // d_AR + d_RB ≤ factor·d_AB (elipse con focos en A y B)
  fraccionMin: 0.1,     // ningún salto por debajo del 10 % de d_AB
  objetivo: 600,        // posiciones aproximadas de la malla
  pasoMinM: 100,        // paso mínimo de la malla (m)
  hMax: 30,             // mástil máximo por defecto (m), editable
  hMin: 3,              // altura práctica mínima de una antena en R (m): criterio de la app
  mostrar: 5,           // posiciones que se muestran
  maxSaltoKm: 80,       // salto máximo con el MDT25
};
export const CRITERIOS = {
  indisponibilidad: 'Menor indisponibilidad total (frente al objetivo)',
  margen: 'Mayor margen del enlace',
  mastil: 'Menor mástil que cumple el despeje',
};
// Estado de cada candidato
export const CAND = { OK: 'ok', MASTIL: 'mastil', FALTAN: 'faltan', LEJOS: 'lejos' };

const RM = R.R_TIERRA_KM * 1000;
const rad = (g) => (g * Math.PI) / 180;
const red6 = (x) => +x.toFixed(6);
const arribaDm = (h) => Math.ceil(h * 10 - 1e-9) / 10;

/**
 * Malla de posiciones candidatas en la elipse con focos A y B.
 * Plano tangente en el punto medio M (x hacia el este, y hacia el norte, en metros); la malla se orienta con el eje
 * A–B (u) y su perpendicular (v), y cada posición se redondea a 6 decimales como las coordenadas de la app.
 * Las distancias de cada salto se calculan después con radio.distanciaKm() (círculo máximo).
 * @returns {{ candidatos: {lat, lon, d1Km, d2Km}[], paso: number, caja: [oeste, sur, este, norte], dKm: number, semiejes: [a, b] }}
 */
export function zonaBusqueda(a, b, o = {}) {
  const { factor = BUSQ.factor, fraccionMin = BUSQ.fraccionMin, objetivo = BUSQ.objetivo, pasoMinM = BUSQ.pasoMinM } = o;
  const dKm = R.distanciaKm(a, b), D = dKm * 1000;
  const m = { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 };
  const cosm = Math.cos(rad(m.lat));
  const xy = (p) => [rad(p.lon - m.lon) * RM * cosm, rad(p.lat - m.lat) * RM];
  const [xA, yA] = xy(a), [xB, yB] = xy(b);
  const L = Math.hypot(xB - xA, yB - yA) || 1;
  const ux = (xB - xA) / L, uy = (yB - yA) / L;          // eje A→B
  const sa = (factor * D) / 2, sb = Math.sqrt(Math.max(0, sa * sa - (D / 2) ** 2));
  const paso = Math.max(pasoMinM, Math.sqrt((Math.PI * sa * sb) / objetivo));
  const candidatos = [];
  const nu = Math.floor(sa / paso), nv = Math.floor(sb / paso);
  for (let i = -nu; i <= nu; i++) {
    for (let j = -nv; j <= nv; j++) {
      const u = i * paso, v = j * paso;
      if ((u / sa) ** 2 + (v / sb) ** 2 > 1) continue;
      const x = u * ux - v * uy, y = u * uy + v * ux;
      const p = { lat: red6(m.lat + (y / RM) * (180 / Math.PI)), lon: red6(m.lon + (x / (RM * cosm)) * (180 / Math.PI)) };
      const d1Km = R.distanciaKm(a, p), d2Km = R.distanciaKm(p, b);
      if (d1Km + d2Km > factor * dKm || d1Km < fraccionMin * dKm || d2Km < fraccionMin * dKm) continue;
      candidatos.push({ ...p, d1Km, d2Km });
    }
  }
  const lats = [a.lat, b.lat, ...candidatos.map((c) => c.lat)], lons = [a.lon, b.lon, ...candidatos.map((c) => c.lon)];
  return { candidatos, paso, dKm, semiejes: [sa, sb], caja: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
}

// Perfil de un salto con el relieve de la zona (o plano teórico)
function perfilSalto(s, alm, terreno) {
  const base = puntosPerfil(s.a, s.b, terreno === 'plano' ? 'plano' : 'ign');
  if (base.fuente.id !== 'plano') asignarCotas(base.puntos, alm);
  return base.puntos;
}

/**
 * Evalúa una posición de R.
 * @param c    candidato {lat, lon, d1Km, d2Km}
 * @param ctx  { est (estado de la app), rep (repetidor normalizado, ya con lo que cambie la vista básica), alm, terreno,
 *               opc (opciones de calcularSalto, sin f), objOpc, lrx2 (pérdidas de la línea de B a f₂, o null),
 *               hMax, hMin, f (formato de números, opcional) }
 */
export function evaluarCandidato(c, ctx) {
  const out = { lat: c.lat, lon: c.lon, d1Km: c.d1Km, d2Km: c.d2Km, dKm: c.d1Km + c.d2Km };
  if (c.d1Km > BUSQ.maxSaltoKm || c.d2Km > BUSQ.maxSaltoKm) return { ...out, estado: CAND.LEJOS };
  const f = ctx.f || ((x, d = 1) => x.toFixed(d).replace('.', ','));
  const opc = { ...ctx.opc, f };
  const rep0 = { ...ctx.rep, lat: c.lat, lon: c.lon };
  const s0 = saltosDesdeEstado(ctx.est, rep0);
  const perf = s0.map((s) => perfilSalto(s, ctx.alm, ctx.terreno));
  if (perf.some((p) => p.some((x) => x.z == null))) return { ...out, estado: CAND.FALTAN };
  // Alturas mínimas de las dos antenas de R (el despeje no depende de la altura de R en el otro extremo del cálculo)
  const minimas = (s, puntos) => {
    const an = (k) => R.analizarPerfil({ perfil: puntos, hA: s.hA, hB: s.hB, fMHz: s.fMHz, k });
    return opc.p530
      ? alturasMinimasP530({ dKm: R.distanciaKm(s.a, s.b), clima: opc.p530.clima, obstaculo: opc.p530.obstaculo, analizar: an, minimas: R.alturasMinimas })
      : R.alturasMinimas(an(opc.k));
  };
  const m1 = minimas(s0[0], perf[0]).b, m2 = minimas(s0[1], perf[1]).a;
  const hMin = ctx.hMin ?? BUSQ.hMin, hMax = ctx.hMax ?? BUSQ.hMax;
  const hRA = Math.max(hMin, arribaDm(m1?.h ?? 0)), hRB = Math.max(hMin, arribaDm(m2?.h ?? 0));
  Object.assign(out, { hRA, hRB, mastil: Math.max(hRA, hRB), hMinA: m1?.h ?? null, hMinB: m2?.h ?? null, zR: perf[0][perf[0].length - 1].z });
  if (out.mastil > hMax) return { ...out, estado: CAND.MASTIL };
  // El enlace completo con esas alturas, por el camino de app.js (recalcularRep)
  const rep1 = { ...rep0, hA: hRA, hB: hRB };
  const saltos = saltosDesdeEstado(ctx.est, rep1);
  if (ctx.lrx2 != null && rep1.tipo !== 'pasivo') saltos[1].lrx = ctx.lrx2;
  let res, h;
  if (rep1.tipo === 'pasivo') { res = calcularPasivo(saltos, opc, perf, ctx.objOpc); h = res.saltos; }
  else { h = saltos.map((s, i) => calcularSalto(s, { ...opc, puntos: perf[i] })); res = combinarActivo(h[0], h[1], ctx.objOpc); }
  const ob = res.objetivo || {};
  return {
    ...out, estado: CAND.OK,
    margen: res.margen, peor: res.peor, U: Number.isFinite(res.U) ? res.U : null, min: Number.isFinite(res.min) ? res.min : null,
    cumple: ob.cumple ?? null, objU: ob.Uobj ?? null, pendiente: ob.pendiente || ob.error || null,
    nivel: res.ev?.nivel ?? null, titulo: res.ev?.titulo ?? null,
    estados: h.map((x) => x.an?.estado ?? null), despeje: h.map((x) => x.an?.peor?.relacion ?? null),
    desvio: rep1.tipo === 'pasivo' ? res.desvio : null, nota1: rep1.tipo === 'pasivo' ? res.desvio > DESVIO_NOTA1 : null,
  };
}

// Valor de cada criterio (menor es mejor)
const clave = {
  indisponibilidad: (r) => (r.U == null ? Infinity : r.U),
  margen: (r) => -r.margen,
  mastil: (r) => r.mastil,
};
/**
 * Ordena y elige las mejores. Primero las posiciones que cumplen (estado OK: despeje con mástil ≤ hMax);
 * después el criterio; a igualdad, el mástil más bajo y el recorrido más corto. Sin datos climáticos (U pendiente),
 * el criterio de la indisponibilidad pasa al margen.
 */
export function ordenarCandidatos(lista, criterio = 'indisponibilidad', n = BUSQ.mostrar) {
  const ok = lista.filter((r) => r.estado === CAND.OK);
  let crit = clave[criterio] ? criterio : 'indisponibilidad';
  if (crit === 'indisponibilidad' && !ok.some((r) => r.U != null)) crit = 'margen';
  const k = clave[crit];
  const orden = ok.slice().sort((x, y) => (k(x) - k(y)) || (x.mastil - y.mastil) || (x.dKm - y.dKm) || (x.lat - y.lat) || (x.lon - y.lon));
  return { mejores: orden.slice(0, n), criterio: crit, cumplen: ok.length };
}

// Recuento de lo descartado (para el resumen)
export function recuento(lista) {
  const r = { total: lista.length, ok: 0, mastil: 0, faltan: 0, lejos: 0, cumpleObjetivo: 0 };
  for (const x of lista) {
    if (x.estado === CAND.OK) { r.ok++; if (x.cumple) r.cumpleObjetivo++; }
    else if (x.estado === CAND.MASTIL) r.mastil++;
    else if (x.estado === CAND.FALTAN) r.faltan++;
    else if (x.estado === CAND.LEJOS) r.lejos++;
  }
  return r;
}

// Huella de los datos que influyen en la búsqueda (si cambia, el resultado queda desactualizado)
export function huellaBusqueda(ctx, criterio) {
  const { est, rep, terreno, opc, objOpc, lrx2, hMax } = ctx;
  return JSON.stringify({ a: est.a, b: est.b, f: est.f, p: est.p, sens: est.sens, girada: est.girada, xpd: est.xpd, itm: est.itm,
    rep: { ...rep, lat: null, lon: null, hA: null, hB: null, ver: null }, terreno, k: opc.k, modelo: opc.modelo, gases: opc.gases, p530: opc.p530,
    antenas: opc.antenas, uit: !!opc.datos, objOpc, lrx2, hMax, criterio, disp: { nieve: opc.disp?.nieve, propios: opc.disp?.propios } });
}
