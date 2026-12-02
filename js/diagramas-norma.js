/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// diagramas-norma.js — Diagramas de radiación genéricos de norma (versión 1.5.2)
// Sin DOM. Textos leídos el 02-12-2026 en los documentos oficiales (Word de la UIT,
// ecuaciones descodificadas de sus objetos de Equation Editor; PDF de la ETSI):
//   UIT-R F.1245-3 (01/2019)  diagrama medio de antenas punto a punto, 1–86 GHz (POR DEFECTO)
//   UIT-R F.699-9  (02/2026)  diagrama de referencia (envolvente de picos), 100 MHz–174,8 GHz
//   UIT-R F.1336-5 (01/2019)  omnidireccionales (rec. 2), sectoriales (rec. 3.1 y 3.2) y de baja
//                             ganancia (rec. 4.1)
//   ETSI EN 302 217-4 V2.2.1 (2025-07)  envolventes (RPE) de las clases de antena, en dBi,
//                             y XPD mínima (cuadros 3 a 5)
// Ángulos en grados; ganancias en dBi.
// =====================================================================

const log10 = Math.log10;
const RAD = Math.PI / 180;

export const DBD_A_DBI = 2.15;          // dipolo de media onda (dBd → dBi)
export const XPD_DEFECTO = 27;          // dB (EN 302 217-4, cuadro 3, categoría 1, 3–57 GHz); editable

// ---------- Relación ganancia – D/λ – ancho de haz (F.699-9) ----------
// rec. 3: 20 log(D/λ) ≈ Gmax − 7,7      rec. 4.1: D/λ ≈ 70/θ      rec. 4.2: Gmax ≈ 44,5 − 20 log θ
export const dlDesdeGanancia = (g) => 10 ** ((g - 7.7) / 20);
export const gananciaDesdeDl = (dl) => 20 * log10(dl) + 7.7;
export const dlDesdeHaz = (th) => 70 / th;
export const gananciaDesdeHaz = (th) => 44.5 - 20 * log10(th);
// Semiancho a −3 dB del lóbulo principal G = Gmax − 2,5·10⁻³ (D/λ·φ)²  →  φ3dB = √1200 / (D/λ)
export const semiHazDesdeDl = (dl) => Math.sqrt(1200) / dl;

// =====================================================================
// UIT-R F.1245-3 (diagrama MEDIO), § 2.1 (D/λ > 100) y § 2.2 (D/λ ≤ 100)
// G1 = 2 + 15 log(D/λ);  φm = (20 λ/D)·√(Gmax − G1);  φr = 12,02·(D/λ)^−0,6
// =====================================================================
export function f1245(phi, { gmax, dl, fGHz }) {
  phi = Math.abs(phi);
  const g1 = 2 + 15 * log10(dl);
  const phiM = (20 / dl) * Math.sqrt(Math.max(0, gmax - g1));
  const alto = fGHz > 70;                                   // § 2.1.2 y § 2.2.2 (70–86 GHz)
  const lim = alto ? 120 : 48;
  if (phi < phiM) return gmax - 2.5e-3 * (dl * phi) ** 2;
  if (dl > 100) {
    const phiR = 12.02 * dl ** -0.6;
    if (phi < Math.max(phiM, phiR)) return g1;
    if (phi < lim) return 29 - 25 * log10(phi);
    return alto ? -23 : -13;
  }
  if (phi < lim) return 39 - 5 * log10(dl) - 25 * log10(phi);
  return (alto ? -13 : -3) - 5 * log10(dl);
}

// =====================================================================
// UIT-R F.699-9 (diagrama de REFERENCIA, envolvente de picos)
// rec. 2.1 (D/λ > 100), 2.2 (D/λ ≤ 100), 2.3 (0,1–1 GHz, D/λ > 0,63) y 2.4 (86–174,8 GHz = 70–86 GHz)
// φr = 15,85·(D/λ)^−0,6;  φs = 144,5·(D/λ)^−0,2
// =====================================================================
export function f699(phi, { gmax, dl, fGHz }) {
  phi = Math.abs(phi);
  const g1 = 2 + 15 * log10(dl);
  const phiM = (20 / dl) * Math.sqrt(Math.max(0, gmax - g1));
  if (phi < phiM) return gmax - 2.5e-3 * (dl * phi) ** 2;
  if (fGHz < 1) {                                            // rec. 2.3
    const phiS = 144.5 * dl ** -0.2;
    if (phi < 100 / dl) return g1;
    if (phi < phiS) return 52 - 10 * log10(dl) - 25 * log10(phi);
    return -2 - 5 * log10(dl);
  }
  const alto = fGHz > 70;                                   // rec. 2.1.2 / 2.2.2 y 2.4
  const lim = alto ? 120 : 48;
  if (dl > 100) {
    const phiR = 15.85 * dl ** -0.6;
    if (phi < phiR) return g1;
    if (phi < lim) return 32 - 25 * log10(phi);
    return alto ? -20 : -10;
  }
  if (phi < 100 / dl) return g1;
  if (phi < lim) return 52 - 10 * log10(dl) - 25 * log10(phi);
  return alto ? -10 * log10(dl) : 10 - 10 * log10(dl);
}

// =====================================================================
// UIT-R F.1336-5
// =====================================================================
export const haz3Omni = (g0) => 107.6 * 10 ** (-0.1 * g0);               // ec. (1b)
export const haz3Sector = (g0, phi3) => (31000 * 10 ** (-0.1 * g0)) / phi3; // ec. (3a)
export const haz3BajaGanancia = (g0) => Math.sqrt(27000 * 10 ** (-0.1 * g0)); // rec. 4.1

// Inclinación ELÉCTRICA hacia abajo β (rec. 2.5, ec. 1e): ángulo θe que entra en el diagrama
export function elevacionInclinada(thetaH, beta) {
  if (!beta) return thetaH;
  return thetaH + beta >= 0 ? (90 * (thetaH + beta)) / (90 + beta) : (90 * (thetaH + beta)) / (90 - beta);
}

// rec. 2.1 (pico) y 2.2 (medio): omnidireccional en acimut; θ = elevación respecto al máximo
export function f1336Omni(theta, { g0, theta3, k, tipo = 'pico' }) {
  const t = Math.min(90, Math.abs(theta));
  if (tipo === 'medio') {
    const th5 = theta3 * Math.sqrt(1.25 - log10(k + 1) / 1.2);
    if (t < theta3) return g0 - 12 * (t / theta3) ** 2;
    if (t < th5) return g0 - 15 + 10 * log10(k + 1);
    return g0 - 15 + 10 * log10((t / theta3) ** -1.5 + k);
  }
  const th4 = theta3 * Math.sqrt(1 - log10(k + 1) / 1.2);
  if (t < th4) return g0 - 12 * (t / theta3) ** 2;
  if (t < theta3) return g0 - 12 + 10 * log10(k + 1);
  return g0 - 12 + 10 * log10((t / theta3) ** -1.5 + k);
}

// rec. 3.1 (400 MHz – 6 GHz): G(φ,θ) = G0 + Ghr(xh) + R·Gvr(xv)
export function f1336Sector31(phi, theta, { g0, phi3, theta3, kp = 0.7, ka = 0.7, kh = 0.8, kv = 0.7, tipo = 'pico' }) {
  const medio = tipo === 'medio';
  const g180 = medio ? -15 + 10 * log10(1 + 8 * ka) - 15 * log10(180 / theta3)    // ec. (2c1)
    : -12 + 10 * log10(1 + 8 * kp) - 15 * log10(180 / theta3);                      // ec. (2b1)
  const lkh = 3 * (1 - 0.5 ** -kh);
  const ghr = (xh) => Math.max(g180, xh <= 0.5 ? -12 * xh * xh : -12 * xh ** (2 - kh) - lkh);
  const C = (10 * log10(((180 / theta3) ** 1.5 * (4 ** -1.5 + kv)) / (1 + 8 * (medio ? ka : kp)))) / log10(22.5 / theta3);
  const lkv = 12 - C * log10(4) - 10 * log10(4 ** -1.5 + kv);
  const xk = Math.sqrt(medio ? 1.33 - 0.33 * kv : 1 - 0.36 * kv);
  const gvr = (xv) => {
    if (xv < xk) return -12 * xv * xv;
    if (xv < 4) return (medio ? -15 : -12) + 10 * log10(xv ** -1.5 + kv);
    if (xv < 90 / theta3) return -lkv - (medio ? 3 : 0) - C * log10(xv);
    return g180;
  };
  const xh = Math.abs(phi) / phi3, xv = Math.min(90, Math.abs(theta)) / theta3;
  const g0h = ghr(0), gfin = ghr(180 / phi3);
  const R = (ghr(xh) - gfin) / (g0h - gfin);                                        // ec. (2a2)
  return g0 + ghr(xh) + R * gvr(xv);
}

// rec. 3.2 (6–70 GHz): G(φ,θ) = Gref(x), x = ψ/ψα
export function f1336Sector32(phi, theta, { g0, phi3, theta3, tipo = 'pico' }) {
  const medio = tipo === 'medio';
  const lim = medio ? 1.152 : 1;
  const phiTh = lim * phi3;
  const p = Math.abs(phi) * RAD, t = theta * RAD;
  const psi = Math.acos(Math.max(-1, Math.min(1, Math.cos(p) * Math.cos(t)))) / RAD;   // ec. (2d4)
  let psiA;
  if (psi <= 90) {
    const sp = Math.sin(p), tt = Math.tan(t);
    const alfa = sp === 0 ? (tt === 0 ? 0 : Math.PI / 2) : Math.atan(tt / sp);       // ec. (2d2)
    psiA = 1 / Math.sqrt((Math.cos(alfa) / phi3) ** 2 + (Math.sin(alfa) / theta3) ** 2);
  } else {
    const fa = Math.abs(phi);
    let phi3m = phi3;                                                                 // ec. (2d6)–(2d7)
    if (fa > phiTh) {
      const a = ((fa - phiTh) / (180 - phiTh)) * 90 * RAD;
      phi3m = 1 / Math.sqrt((Math.cos(a) / phi3) ** 2 + (Math.sin(a) / theta3) ** 2);
    }
    psiA = 1 / Math.sqrt((Math.cos(t) / phi3m) ** 2 + (Math.sin(t) / theta3) ** 2);
  }
  const x = psi / psiA;
  if (x < lim) return g0 - 12 * x * x;                                                // ec. (2e) / (2f)
  return medio ? g0 - 15 - 15 * log10(x) : g0 - 12 - 15 * log10(x);
}

// rec. 4.1 (1–3 GHz, Gmax ≲ 20 dBi, simetría circular): ángulo fuera de eje θ
export function f1336Baja(theta, { g0 }) {
  const t = Math.abs(theta);
  const p3 = haz3BajaGanancia(g0), p1 = 1.9 * p3, p2 = p1 * 10 ** ((g0 - 6) / 32);
  if (t < 1.08 * p3) return g0 - 12 * (t / p3) ** 2;
  if (t < p1) return g0 - 14;
  if (t < p2) return g0 - 14 - 32 * log10(t / p1);
  return -8;
}

// =====================================================================
// ETSI EN 302 217-4 V2.2.1 — envolventes de radiación (RPE), § 4.4, figuras 5 a 44.
// Puntos [ángulo (°), dBi] copiados de los cuadros de cada figura; entre puntos, recta
// (los ejes de las figuras son lineales); dos puntos con el mismo ángulo = escalón.
// co: copolar (coH/coV si la norma distingue la polarización); x: contrapolar.
// La norma no define nada por debajo del primer ángulo (5° en casi todas las clases).
// La clase 1C (1–3 GHz, con plano de elevación propio, figuras 7 y 8) no se incluye.
// =====================================================================
const R1_4 = { co: [[5, 18], [10, 9], [20, -4], [40, -13], [80, -25], [100, -30], [180, -30]], x: [[5, -3], [13, -7], [20, -15], [30, -20], [65, -22], [95, -31], [180, -31]] };
const R1_6 = { co: [[5, 25], [10, 17], [15, 14], [40, 8], [110, 2], [125, -10], [175, -10], [180, -7]], x: [[5, 5], [15, 5], [20, 0], [80, -5], [95, -10], [180, -10]] };
const R3A = { co: [[5, 16], [10, 9], [15, 5], [20, 0], [40, -7], [50, -8], [65, -10], [75, -10], [90, -17], [180, -17]], x: [[5, 5], [15, 5], [20, 0], [40, -7], [50, -8], [65, -10], [75, -10], [90, -17], [180, -17]] };
const R2_7 = { co: [[5, 25], [15, 10], [20, 7], [40, 2], [70, -2], [88.75, -7], [100, -7], [100, -10], [180, -10]], x: [[5, 5], [15, 5], [20, 0], [60, -8], [100, -10], [180, -10]] };
const R3_7 = { co: [[5, 16], [10, 9], [20, 1], [50, -1], [70, -4], [90, -17], [180, -17]], x: [[5, 3], [15, 3], [20, -2], [60, -10], [90, -17], [180, -17]] };

export const ETSI_RANGOS = [
  { rango: 0, fmin: 1, fmax: 3, clases: {
    '1A': { fig: 5, co: [[20, 16], [50, 6], [100, 6], [140, -5], [180, -5]], x: [[20, 0], [30, 0], [50, -6], [180, -6]] },
    '1B': { fig: 6, co: [[15, 20], [40, 6], [100, 6], [140, -5], [180, -5]], x: [[20, 0], [30, 0], [50, -6], [180, -6]] },
    2: { fig: 9, co: [[20, 12], [40, 4], [90, 4], [120, -12], [180, -12]], x: [[20, 0], [30, 0], [100, -15], [180, -15]] },
    3: { fig: 10, co: [[10, 18], [30, 3], [80, 2], [110, -18], [180, -18]], x: [[20, 0], [30, 0], [100, -20], [180, -20]] } } },
  { rango: 1, fmin: 3, fmax: 14, clases: {
    1: { fig: 11, co: [[5, 26], [10, 20], [20, 12], [50, 5], [110, 5], [140, -8], [170, -8], [170, -6], [180, -6]], x: [[5, 10], [8, 7], [15, 5], [30, -2], [70, -2], [100, -5], [120, -8], [180, -8]] },
    2: { fig: 12, co: [[5, 26], [10, 20], [20, 12], [50, 5], [65, 2], [80, 2], [105, -20], [180, -20]], x: [[5, 10], [10, 5], [15, 5], [30, -3], [70, -3], [100, -20], [180, -20]] },
    3: { fig: 13, co: [[5, 20], [20, 8], [70, -5], [100, -25], [180, -25]], x: [[5, 5], [10, 0], [13, -5], [20, -5], [40, -6], [50, -10], [75, -15], [95, -25], [180, -25]] },
    4: { fig: 14, co: [[5, 16], [10, 5], [20, -7], [50, -18], [70, -20], [85, -24], [105, -30], [180, -30]], x: [[5, 5], [10, 0], [13, -5], [20, -15], [30, -20], [40, -24], [45, -24], [70, -25], [85, -25], [105, -33], [180, -33]] } } },
  { rango: 2, fmin: 14, fmax: 20, clases: {
    1: { fig: 15, co: [[5, 25], [15, 15], [25, 10], [110, 4], [140, -8], [170, -8], [170, -6], [180, -6]], x: [[5, 10], [15, 3], [20, 3], [30, 0], [45, 0], [55, -3], [90, -3], [120, -8], [180, -8]] },
    2: { fig: 16, co: [[5, 25], [15, 13], [20, 10], [70, 0], [80, -8], [100, -18], [160, -20], [180, -20]], x: [[5, 10], [7, 7], [15, 2], [20, 2], [25, -1], [45, -1], [70, -10], [90, -20], [180, -20]] },
    3: { fig: 17, co: [[5, 18], [10, 9], [25, 2], [60, -4], [95, -27], [180, -27]], x: [[5, 5], [10, 1], [30, -13], [50, -15], [85, -25], [95, -31], [180, -31]] },
    4: { fig: 18, ...R1_4 } } },
  { rango: 3, fmin: 20, fmax: 24, clases: {
    1: { fig: 19, co: [[5, 20], [10, 12], [20, 12], [80, 2], [100, -7], [180, -10]], x: [[5, 0], [10, -5], [20, -5], [100, -7], [180, -10]] },
    2: { fig: 20, co: [[5, 20], [10, 12], [20, 10], [50, 2], [70, 0], [100, -20], [180, -20]], x: [[5, -5], [20, -5], [35, -7], [100, -25], [180, -25]] },
    3: { fig: 21, co: [[5, 20], [10, 12], [20, 7], [40, 3], [50, 0], [100, -23], [180, -23]], x: [[5, -5], [10, -5], [15, -8], [35, -8], [100, -30], [180, -30]] },
    4: { fig: 22, co: R1_4.co, x: [[5, -5], [13, -7], [20, -15], [30, -20], [65, -22], [95, -31], [180, -31]] } } },
  { rango: 4, fmin: 24, fmax: 30, clases: {
    1: { fig: 23, co: [[5, 20], [10, 15], [50, 5], [80, 2], [100, -7], [180, -10]], x: [[5, 0], [20, 0], [100, -7], [180, -10]] },
    2: { fig: 24, co: [[5, 23], [12, 13], [30, 4], [70, -1], [100, -18], [180, -18]], x: [[5, 2], [15, 2], [25, -4], [80, -20], [180, -20]] },
    3: { fig: 25, co: [[5, 20], [20, 5], [55, 0], [100, -23], [180, -25]], x: [[5, -3], [20, -3], [80, -25], [180, -25]] },
    4: { fig: 26, ...R1_4 } } },
  { rango: 5, fmin: 30, fmax: 47, clases: {
    1: { fig: 27, ...R1_6 },
    2: { fig: 28, co: [[5, 25], [10, 17], [15, 13], [25, 8], [30, 4], [70, -4], [90, -17], [180, -17]], x: [[5, 5], [15, 5], [20, 0], [25, -4], [55, -6], [75, -18], [180, -18]] },
    '3A': { fig: 29, soloV: true, ...R3A },
    '3B': { fig: 30, coH: [[5, 20], [10, 11], [15, 6], [20, 0], [50, -1], [70, -4], [90, -17], [180, -17]], coV: [[5, 16], [10, 9], [15, 5], [20, 0], [40, -7], [50, -8], [65, -10], [75, -10], [90, -17], [180, -17]], x: [[5, -2], [8, -5], [12, -10], [20, -10], [30, -12], [50, -15], [70, -17], [180, -17]] },
    '3C': { fig: 31, coH: [[5, 20], [10, 11], [15, 6], [20, 0], [50, -1], [70, -4], [90, -17], [180, -17]], coV: [[5, 12], [9, 9], [10, 6], [15, 2], [20, 0], [30, -4], [40, -7], [45, -9], [60, -14], [70, -18], [180, -18]], x: [[5, -4], [9, -8], [10, -10], [15, -10], [20, -10], [30, -10], [40, -10], [45, -13], [55, -13], [70, -18], [180, -18]] },
    4: { fig: 32, co: [[5, 12], [10, 5], [20, -4], [40, -13], [90, -24], [180, -24]], x: [[5, -4], [10, -10], [30, -20], [70, -22], [100, -27], [180, -27]] } } },
  { rango: 6, fmin: 47, fmax: 71, clases: {
    1: { fig: 33, ...R1_6 },
    2: { fig: 34, co: [[5, 25], [10, 17], [15, 14], [40, 2], [70, -2], [90, -18], [180, -18]], x: [[5, 5], [15, 5], [20, 0], [60, -8], [75, -18], [180, -18]] },
    '3A': { fig: 35, ...R3A },
    '3B': { fig: 36, coH: [[5, 16], [10, 6], [20, 1], [75, -10], [90, -17], [180, -17]], coV: [[5, 16], [10, 9], [15, 5], [20, 0], [40, -7], [50, -8], [65, -10], [75, -10], [90, -17], [180, -17]], x: [[5, -4], [10, -8], [40, -8], [65, -10], [75, -18], [180, -18]] } } },
  { rango: 7, fmin: 71, fmax: 86, clases: {
    1: { fig: 37, co: [[5, 25], [10, 17], [15, 14], [40, 3], [70, 0], [100, 0], [100, -5], [180, -5]], x: [[5, 5], [15, 5], [20, 0], [80, -5], [180, -5]] },
    2: { fig: 38, ...R2_7 },
    3: { fig: 39, ...R3_7 },
    4: { fig: 40, co: [[5, 12], [10, 5], [20, -4], [90, -21], [180, -21]], x: [[5, 0], [15, 0], [20, -4], [90, -21], [180, -21]] } } },
  { rango: 8, fmin: 92, fmax: 114.25, clases: { 2: { fig: 41, ...R2_7 }, 3: { fig: 42, ...R3_7 } } },
  { rango: 9, fmin: 130, fmax: 174.8, clases: { 2: { fig: 43, ...R2_7 }, 3: { fig: 44, ...R3_7 } } },
];

// XPD mínima de categoría 1 (cuadro 3; 1–3 GHz: cuadro 4, 25 dB). null = sin requisito.
export const ETSI_XPD_CAT1 = [
  [1, 3, 25], [3, 14, 27], [14, 20, 27], [20, 24, 27], [24, 30, 27], [30, 47, 27], [47, 57, 27], [57, 71, null],
  [71, 86, 25], [92, 114.25, 25], [130, 174.8, null],
];
export function xpdEtsi(fGHz) {
  const r = ETSI_XPD_CAT1.find(([a, b]) => fGHz >= a && fGHz <= b);
  return r ? r[2] : null;
}

export function rangoEtsi(fGHz) {
  return ETSI_RANGOS.find((r) => fGHz >= r.fmin && fGHz <= r.fmax) || null;
}

// Envolvente por tramos rectos. Antes del primer punto: null (no definida).
export function envolvente(puntos, phi) {
  phi = Math.abs(phi);
  if (phi < puntos[0][0]) return null;
  for (let i = 0; i < puntos.length - 1; i++) {
    const [a0, g0] = puntos[i], [a1, g1] = puntos[i + 1];
    if (a1 === a0) continue;
    if (phi >= a0 && phi < a1) return g0 + ((g1 - g0) * (phi - a0)) / (a1 - a0);
  }
  return puntos[puntos.length - 1][1];
}

// Diagrama ETSI completo (construcción de la app, documentada en el LEEME):
//   M(φ) = lóbulo principal de la F.699-9 (Gmax − 2,5·10⁻³ (D/λ·φ)²)
//   Ê(φ) = mín(E(máx(φ, φ0)), G1)   (E = envolvente de la clase; φ0 = su primer ángulo;
//                                   G1 = 2 + 15 log(D/λ), primer lóbulo lateral de la F.699-9)
//   G(φ) = mín(Gmax, máx(M(φ), Ê(φ)))
//   Gx(φ) = mín(G(φ), máx(G(φ) − XPD, X(máx(φ, φ0))))
export function etsi(phi, { gmax, dl, fGHz, clase, pol = 'V', xpd = XPD_DEFECTO }) {
  const r = rangoEtsi(fGHz);
  const c = r && r.clases[clase];
  if (!c) return null;
  const co = c.co || (pol === 'H' ? c.coH : c.coV);
  phi = Math.abs(phi);
  const g1 = 2 + 15 * log10(dl);
  const M = gmax - 2.5e-3 * (dl * phi) ** 2;
  const p0 = co[0][0];
  const E = Math.min(envolvente(co, Math.max(phi, p0)), g1);
  const g = Math.min(gmax, Math.max(M, E));
  const X = envolvente(c.x, Math.max(phi, c.x[0][0]));
  return { co: g, x: Math.min(g, Math.max(g - xpd, X)) };
}

// ---------- Catálogo para la interfaz (1.5.3) ----------
export const NORMAS = [
  { id: 'F.1245', nombre: 'UIT-R F.1245-3 (diagrama medio)', defecto: true },
  { id: 'F.699', nombre: 'UIT-R F.699-9 (envolvente de referencia)' },
  { id: 'F.1336-omni', nombre: 'UIT-R F.1336-5 omnidireccional' },
  { id: 'F.1336-sector', nombre: 'UIT-R F.1336-5 sectorial' },
  { id: 'F.1336-baja', nombre: 'UIT-R F.1336-5 baja ganancia (1–3 GHz)' },
  { id: 'ETSI', nombre: 'ETSI EN 302 217-4 V2.2.1 (clase de antena)' },
];
