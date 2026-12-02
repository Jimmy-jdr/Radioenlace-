/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// apuntamiento.js — Geometría de apuntamiento de las antenas (versión 1.5.2). Sin DOM.
//  · Elevación aparente de un extremo visto desde el otro, en la Tierra de radio efectivo k·R
//    (la misma k de «Datos»): exacta en la esfera y su aproximación Δh/d − d/(2kR).
//  · Marco de la antena (eje, derecha, arriba) a partir de su acimut y su elevación
//    (inclinación mecánica): rotación 3D exacta, sin aproximaciones de ángulos pequeños.
//  · Dirección de un objetivo en el marco de la antena: acimut φ', elevación θ' y
//    ángulo fuera de eje ψ (cos ψ = cos φ'·cos θ').
// Ángulos en grados; acimut desde el norte en sentido horario; elevación positiva hacia arriba.
// =====================================================================
import { R_TIERRA_KM, rumbo, distanciaKm } from './radio.js';

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const recorta = (x) => Math.max(-1, Math.min(1, x));

// Elevación (°) con la que se ve un punto a altura hB (m sobre el nivel del mar) desde otro a hA,
// separados dKm sobre la superficie, con radio efectivo k·R:
//   rA = kR + hA, rB = kR + hB, γ = d/(kR)   →   θ = atan2(rB·cos γ − rA, rB·sen γ)
export function elevacionAparente(hA, hB, dKm, k) {
  const Re = k * R_TIERRA_KM * 1000;
  if (!(dKm > 0)) return hB === hA ? 0 : (hB > hA ? 90 : -90);
  if (!Number.isFinite(Re) || Re <= 0) return Math.atan2(hB - hA, dKm * 1000) * DEG;   // k = ∞: Tierra plana
  const rA = Re + hA, rB = Re + hB, g = (dKm * 1000) / Re;
  return Math.atan2(rB * Math.cos(g) - rA, rB * Math.sin(g)) * DEG;
}

// Aproximación de ángulos pequeños (la del plan D2): θ ≈ Δh/d − d/(2kR) (rad → °)
export function elevacionAproximada(hA, hB, dKm, k) {
  const d = dKm * 1000, Re = k * R_TIERRA_KM * 1000;
  return ((hB - hA) / d - (Number.isFinite(Re) && Re > 0 ? d / (2 * Re) : 0)) * DEG;
}

// Vector unitario en coordenadas locales Este-Norte-Arriba
export function vectorENU(az, el) {
  const a = az * RAD, e = el * RAD;
  return [Math.cos(e) * Math.sin(a), Math.cos(e) * Math.cos(a), Math.sin(e)];
}
const punto = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const cruz = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];

// Marco de la antena: b = eje (máximo mecánico), r = derecha (horizontal), u = arriba = r × b
export function marcoAntena(az0, el0) {
  const b = vectorENU(az0, el0);
  const a = az0 * RAD;
  const r = [Math.cos(a), -Math.sin(a), 0];
  return { b, r, u: cruz(r, b) };
}

// Dirección (azT, elT) vista desde una antena apuntada a (az0, el0)
export function direccionEnAntena(azT, elT, az0, el0) {
  const v = vectorENU(azT, elT);
  const { b, r, u } = marcoAntena(az0, el0);
  const p = punto(v, b), q = punto(v, r), s = punto(v, u);
  return {
    phi: Math.atan2(q, p) * DEG,             // acimut en el marco de la antena (+ a la derecha)
    theta: Math.asin(recorta(s)) * DEG,      // elevación en el marco de la antena (+ arriba)
    psi: Math.atan2(Math.hypot(q, s), p) * DEG,   // ángulo fuera de eje (atan2: exacto también cerca de 0°)
  };
}

// Geometría del enlace A–B: rumbos, elevaciones aparentes y, para cada antena, la dirección
// hacia el otro extremo en su propio marco. apA/apB = { modo: 'auto' | 'manual', az, el }
// ('auto' = apuntada al otro extremo; 'manual' = acimut y elevación mecánicos dados).
// a/b = { lat, lon, cota (m), h (mástil, m) }
export function geometriaEnlace(a, b, k, apA = { modo: 'auto' }, apB = { modo: 'auto' }) {
  const dKm = distanciaKm(a, b);
  const hA = a.cota + a.h, hB = b.cota + b.h;
  const azAB = rumbo(a, b), azBA = rumbo(b, a);
  const elAB = elevacionAparente(hA, hB, dKm, k), elBA = elevacionAparente(hB, hA, dKm, k);
  const apunta = (ap, az, el) => (ap && ap.modo === 'manual' ? { az: +ap.az, el: +ap.el } : { az, el });
  const pA = apunta(apA, azAB, elAB), pB = apunta(apB, azBA, elBA);
  return {
    dKm, azAB, azBA, elAB, elBA,
    apuntA: pA, apuntB: pB,
    dirA: direccionEnAntena(azAB, elAB, pA.az, pA.el),   // B visto desde la antena A
    dirB: direccionEnAntena(azBA, elBA, pB.az, pB.el),   // A visto desde la antena B
  };
}

// Distancia de campo lejano (Fraunhofer) 2D²/λ en metros (aviso de campo cercano)
export const campoLejanoM = (D, fMHz) => (2 * D * D) / (299792458 / (fMHz * 1e6));
