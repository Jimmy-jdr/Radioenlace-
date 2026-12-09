/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// difraccion.js — Difracción por varios obstáculos (versión 1.7.7). Sin DOM:
// sirve en la página, en Node y en verificar.py (driver).
//
// NORMA: Recomendación UIT-R P.526-16 (11/2025), «Propagation by diffraction»:
//  · § 4.1, ec. (26) y (31): un filo de cuchillo, ν y J(ν).
//  · § 4.3 «Double isolated edges»: dos filos.
//      - Un filo predominante (fig. 12): L = L1 + L2 − Tc (ec. 43), con
//        Tc = [12 − 20·log10(2 / (1 − α/π))]·(q/p)^(2p)            (ec. 41)
//        p = [2/λ · (a+b+c) / ((b+c)·a)]^½ · h1                      (ec. 42a)
//        q = [2/λ · (a+b+c) / ((a+b)·c)]^½ · h2                      (ec. 42b)
//        tan α = [b·(a+b+c) / (a·c)]^½                               (ec. 42c)
//        M (principal) es el de mayor h/r; L1 con a y b + c y la altura h1;
//        L2 con b y c y la altura h'2 sobre el subtrayecto M–extremo.
//      - Dos filos de pérdidas parecidas (fig. 11): L = L1 + L2 + Lc (ec. 40),
//        Lc = 10·log10[(a+b)(b+c) / (b·(a+b+c))] (ec. 39), válida si L1 y L2
//        superan unos 15 dB. Es la de Epstein–Peterson con su corrección: se
//        da en la tabla de comparación.
//  · § 4.5.1 «Bullington model», ec. (49) a (57): solo en la tabla de comparación.
// Lo que la app valora como pérdida (J) es el método del filo predominante de la
// § 4.3 (ec. 41–43), limitado a DOS filos, como la norma (aprobado por el autor
// el 09-12-2026). Con un solo obstáculo es la ec. (31): idéntico a la 1.7.6.
//
// CRITERIOS DE LA APP (la norma no los fija; se indican en los pasos):
//  C1 Detección: un «obstáculo» es cada racha de puntos seguidos del perfil con
//     ν > −0,78 respecto a la línea A–B (relieve + curvatura con la k de Datos);
//     su cima es el punto de mayor ν. Es la misma idea que la § 4.4 aplica a los
//     puntos consecutivos de una obstrucción.
//  C2 El secundario es, de los demás obstáculos, el de mayor ν' sobre su
//     subtrayecto (A–M o M–B), como en la construcción de Deygout. Si ν' ≤ −0,78
//     no produce pérdida y el enlace se trata como de un solo obstáculo.
//  C3 Si el secundario no corta la línea A–B (q ≤ 0), no se resta Tc: la ec. (41)
//     está pensada para dos filos que obstruyen y (q/p)^(2p) no tiene sentido
//     con q negativo.
//  C4 La pérdida de los dos filos no baja de la del principal solo (L ≥ L1): con
//     un secundario casi rasante, L2 puede ser menor que Tc.
// Tendencias (NTIA TR-26-580, DeMinco, McKenna y Johnk, 10/2025, ejemplo de cuatro
// filos a 1500 MHz frente a Vogler, 97,21 dB): Deygout sin corrección 99,87 dB
// (pesimista), Epstein–Peterson 95,9 dB (optimista) y Bullington 46,6 dB (el más
// optimista). La corrección Tc de la P.526 rebaja el exceso de Deygout.
// =====================================================================
import { longitudOnda, parametroNu, perdidaFiloCuchillo } from './radio.js';

export const NU_MIN = -0.78;          // P.526-16 § 4.1: la ec. (31) vale para ν > −0,78
export const UMBRAL_LC = 15;          // P.526-16 § 4.3: la ec. (39) vale si L1 y L2 > 15 dB

// ν de un punto de cota y sobre la recta (x0, y0)–(x1, y1)       (ec. 26)
export function nuSobreRecta(x, y, x0, y0, x1, y1, lam) {
  const d1 = x - x0, d2 = x1 - x;
  if (!(d1 > 0) || !(d2 > 0)) return { nu: -Infinity, h: NaN, d1, d2 };
  const h = y - (y0 + ((y1 - y0) * d1) / (x1 - x0));
  return { nu: h * Math.sqrt((2 * (d1 + d2)) / (lam * d1 * d2)), h, d1, d2 };
}
// J(ν) (ec. 31); 0 para ν ≤ −0,78
export function J(nu) {
  if (!(nu > NU_MIN)) return 0;
  return 6.9 + 20 * Math.log10(Math.sqrt((nu - 0.1) ** 2 + 1) + nu - 0.1);
}

// Puntos intermedios con cota: {k, x (m), y (m, relieve + curvatura)}
function intermedios(an) {
  const n = an.puntos.length, r = [];
  for (const p of an.puntos) if (p.i > 0 && p.i < n - 1 && p.zEf != null) r.push({ k: p.i, x: p.d, y: p.zEf, p });
  return r;
}

// C1: obstáculos respecto a la línea A–B, ordenados por distancia a A
export function detectarObstaculos(an, fMHz) {
  if (!an?.puntos?.length) return [];
  const lam = longitudOnda(fMHz), D = an.D, pts = intermedios(an), obs = [];
  let racha = null, ultimo = -2;
  const cerrar = () => { if (racha) obs.push(racha); racha = null; };
  for (const q of pts) {
    const v = nuSobreRecta(q.x, q.y, 0, an.yA, D, an.yB, lam);
    if (v.nu > NU_MIN) {
      if (!racha || q.k !== ultimo + 1) { cerrar(); racha = { desde: q.k, hasta: q.k, cima: null, puntos: [] }; }
      racha.hasta = q.k; racha.puntos.push(q);
      if (!racha.cima || v.nu > racha.cima.nu) racha.cima = { ...v, x: q.x, y: q.y, k: q.k, punto: q.p, J: J(v.nu) };
      ultimo = q.k;
    } else cerrar();
  }
  cerrar();
  return obs;
}

/**
 * Difracción del enlace con la UIT-R P.526-16 § 4.3 (dos filos como máximo).
 * Devuelve un objeto compatible con el de difraccionObstaculoPrincipal() de radio.js
 * ({h, d1, d2, nu, J, punto}: los del obstáculo principal salvo J, que es la pérdida
 * total) y añade el detalle de los obstáculos, el secundario y la comparación.
 */
export function difraccionMultiobstaculo(an, fMHz) {
  const p = an?.peor;
  if (!p) return null;
  const lam = longitudOnda(fMHz), D = an.D;
  // Principal: el de la 1.7.6 (mayor h/r = menor despeje/r1 = mayor ν)
  // Mismas funciones que difraccionObstaculoPrincipal(): con un obstáculo, resultado idéntico
  const h1 = -p.despeje, d1 = p.d, d2 = D - p.d;
  const nu1 = parametroNu(h1, d1, d2, fMHz);
  const L1 = perdidaFiloCuchillo(nu1);
  const obstaculos = detectarObstaculos(an, fMHz);
  const base = { h: h1, d1, d2, nu: nu1, J: L1, punto: p, L1, obstaculos, n: obstaculos.length, metodo: 'un-filo', secundario: null, comparacion: null, fuera: 0 };
  if (!(nu1 > NU_MIN)) return base;     // sin obstáculo que produzca pérdida: J = 0, como antes

  // C2: secundario, de los demás obstáculos, el de mayor ν' sobre su subtrayecto
  let sec = null;
  for (const o of obstaculos) {
    if (p.i >= o.desde && p.i <= o.hasta) continue;          // la racha del principal
    for (const q of o.puntos) {
      const lado = q.x < d1 ? 'A' : 'B';
      const v = lado === 'A' ? nuSobreRecta(q.x, q.y, 0, an.yA, d1, p.zEf, lam) : nuSobreRecta(q.x, q.y, d1, p.zEf, D, an.yB, lam);
      if (!sec || v.nu > sec.nu) sec = { ...v, lado, x: q.x, y: q.y, k: q.k, punto: q.p, obstaculo: o };
    }
  }
  const usados = 1 + (sec && sec.nu > NU_MIN ? 1 : 0);
  base.fuera = Math.max(0, obstaculos.length - usados);   // obstáculos detectados que no entran en el cálculo
  base.comparacion = compararMetodos(an, fMHz, sec && sec.nu > NU_MIN ? sec : null);
  if (!sec || !(sec.nu > NU_MIN)) { base.secundarioDescartado = sec; return base; }

  // Geometría de la fig. 12: M a la distancia a del extremo de su lado, después b y c.
  // Si el secundario está entre A y M, se mira desde B (simetría: se cambian los extremos).
  const a = sec.lado === 'B' ? d1 : d2;
  const b = Math.abs(sec.x - d1);
  const c = sec.lado === 'B' ? D - sec.x : sec.x;
  const hS = sec.y - (an.yA + ((an.yB - an.yA) * sec.x) / D);   // h2: sobre la línea A–B
  const L2 = J(sec.nu);
  const pp = Math.sqrt((2 / lam) * (a + b + c) / ((b + c) * a)) * h1;   // ec. (42a)
  const qq = Math.sqrt((2 / lam) * (a + b + c) / ((a + b) * c)) * hS;   // ec. (42b)
  const alfa = Math.atan(Math.sqrt((b * (a + b + c)) / (a * c)));      // ec. (42c)
  const corchete = 12 - 20 * Math.log10(2 / (1 - alfa / Math.PI));
  const Tc = qq > 0 && pp > 0 ? corchete * Math.pow(qq / pp, 2 * pp) : 0;   // ec. (41); C3
  const Lnorma = L1 + L2 - Tc;                                          // ec. (43)
  const Ltotal = Math.max(L1, Lnorma);                                  // C4
  return {
    ...base, J: Ltotal, metodo: 'dos-filos',
    secundario: { ...sec, h2: hS, hPrima: sec.h, L2, a, b, c, p: pp, q: qq, alfa, corchete, Tc, Lnorma, limitado: Lnorma < L1, sinTc: !(qq > 0) },
  };
}

// Tabla de comparación (D3): Epstein–Peterson con Lc (ec. 39–40), Deygout sin
// corrección (L1 + L2) y Bullington (§ 4.5.1, ec. 49–57).
export function compararMetodos(an, fMHz, sec) {
  const lam = longitudOnda(fMHz), D = an.D, p = an.peor;
  const r = { bullington: bullington(an, fMHz), epstein: null, deygout: null };
  if (!sec) return r;
  // Los dos filos por orden desde A: (x1, y1) y (x2, y2); fig. 11: a, b, c
  const e1 = sec.x < p.d ? { x: sec.x, y: sec.y } : { x: p.d, y: p.zEf };
  const e2 = sec.x < p.d ? { x: p.d, y: p.zEf } : { x: sec.x, y: sec.y };
  const a = e1.x, b = e2.x - e1.x, c = D - e2.x;
  const v1 = nuSobreRecta(e1.x, e1.y, 0, an.yA, e2.x, e2.y, lam);    // h'1: sobre la recta A–cima 2
  const v2 = nuSobreRecta(e2.x, e2.y, e1.x, e1.y, D, an.yB, lam);    // h'2: sobre la recta cima 1–B
  const L1 = J(v1.nu), L2 = J(v2.nu);
  const Lc = 10 * Math.log10(((a + b) * (b + c)) / (b * (a + b + c)));
  r.epstein = { a, b, c, h1: v1.h, h2: v2.h, nu1: v1.nu, nu2: v2.nu, L1, L2, Lc, L: L1 + L2 + Lc, valida: L1 > UMBRAL_LC && L2 > UMBRAL_LC, x1: e1.x, x2: e2.x };
  const L1d = perdidaFiloCuchillo(parametroNu(-p.despeje, p.d, D - p.d, fMHz));
  r.deygout = { L1: L1d, L2: J(sec.nu), L: L1d + J(sec.nu) };   // Deygout (1966) con los mismos dos filos, sin Tc
  return r;
}

// UIT-R P.526-16 § 4.5.1 (Bullington), en metros: las cotas y ya llevan la
// curvatura (500·Ce·di·(d − di) de las ec. 49, 51 y 53, con Ce = 1/(k·6371 km)).
export function bullington(an, fMHz) {
  const lam = longitudOnda(fMHz), D = an.D, hts = an.yA, hrs = an.yB, pts = intermedios(an);
  if (!pts.length || !(D > 0)) return null;
  let Stim = -Infinity;
  for (const q of pts) Stim = Math.max(Stim, (q.y - hts) / q.x);                     // ec. (49)
  const Str = (hrs - hts) / D;                                                          // ec. (50)
  let caso, nub, dbp;
  if (Stim < Str) {                                                                     // caso 1: visión directa
    caso = 1; nub = -Infinity;
    for (const q of pts) {
      const v = (q.y - (hts * (D - q.x) + hrs * q.x) / D) * Math.sqrt((2 * D) / (lam * q.x * (D - q.x)));   // ec. (51)
      if (v > nub) { nub = v; dbp = q.x; }
    }
  } else {                                                                              // caso 2: transhorizonte
    caso = 2;
    let Srim = -Infinity;
    for (const q of pts) Srim = Math.max(Srim, (q.y - hrs) / (D - q.x));               // ec. (53)
    dbp = (hrs - hts + Srim * D) / (Stim + Srim);                                       // ec. (54)
    nub = (hts + Stim * dbp - (hts * (D - dbp) + hrs * dbp) / D) * Math.sqrt((2 * D) / (lam * dbp * (D - dbp)));   // ec. (55)
  }
  const Luc = J(nub);                                                                   // ec. (52) o (56)
  const Lb = Luc + (1 - Math.exp(-Luc / 6)) * (10 + 0.02 * (D / 1000));                // ec. (57), d en km
  return { caso, Stim, Str, dbp, nub, Luc, Lb };
}
