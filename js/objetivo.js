/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// objetivo.js — Objetivo de disponibilidad (versión 1.7.2, plan D1)
// Traduce el objetivo (99,999 %…) a tiempo de corte admitido al año y lo
// compara con la indisponibilidad por propagación de la UIT-R P.530-19
// (multitrayecto + lluvia, la de disponibilidad.js). Busca además el
// margen necesario F_nec, con U(F_nec) = U_obj, y los dB que faltan o
// sobran. Sin DOM: lo usarán también el repetidor (1.7.3) y las pruebas.
//
// Rigor: el «99,999 %» (cinco nueves) es un criterio de diseño habitual
// del sector, no un valor de la UIT. El método de lluvia de la P.530
// (§ 2.4.1, ec. 34) se ha validado entre el 0,001 % y el 1 % del tiempo:
// los cinco nueves están justo en el límite inferior.
// =====================================================================

import { MIN_ANO } from './disponibilidad.js';

export const OBJETIVOS = [99.9, 99.99, 99.995, 99.999];
export const OBJETIVO_DEFECTO = 99.999;
export const OBJETIVO_MIN = 99;          // por debajo, U > 1 %: fuera del intervalo de la ec. (34)
export const OBJETIVO_MAX = 99.9999;     // por encima, la ec. (34) ni siquiera se puede extrapolar en todas las bandas
export const F_MAX = 200;                // dB: límite de la búsqueda del margen necesario
export const P_LIMITE = 0.001;           // % del tiempo: límite inferior de validez de la ec. (34)

// ---------- UIT-R F.1703-0 (01/2005), en vigor: objetivos de disponibilidad de radioenlaces reales ----------
// Recomienda 3, ecs. (1) y (2): AR = 1 − (B_j·L/L_R + C_j) y OI = D_j·L/L_R + E_j, con L_R = 2 500 km y
// L ≥ L_mín = 50 km (las ecuaciones son objetos OLE en el Word oficial; su forma se ha comprobado con los siete
// ejemplos del anexo 1). Cuadros 1–4: B, C, D y E. Las secciones internacional (j = 1–4) y de larga distancia
// (j = 7) tienen los mismos parámetros hasta 2 500 km, y la internacional sigue igual (B = 3·10⁻³, C = 0) por encima.
// Los objetivos son para cada sentido y para todas las causas (recomienda 4: el reparto entre propagación, equipos,
// intervención humana… queda fuera de su alcance); para un enlace de varios vanos se aplican al enlace completo
// (recomienda 5). La P.530 no da el número de cortes: la OI solo se informa, no se comprueba.
export const F1703 = {
  LR: 2500, LMIN: 50, LMAX_CORTA: 250,
  acceso: { nombre: 'acceso', tramos: [{ j: 5, hasta: Infinity, B: 0, C: 5e-4, D: 0, E: 100 }] },
  corta: { nombre: 'corta distancia', tramos: [{ j: 6, hasta: Infinity, B: 0, C: 4e-4, D: 0, E: 120 }] },
  larga: { nombre: 'larga distancia o internacional', tramos: [
    { j: '1 o 7', hasta: 250, B: 1.9e-3, C: 1.1e-4, D: 150, E: 50 },
    { j: '2–4 o 7', hasta: Infinity, B: 3e-3, C: 0, D: 100, E: 55 },
  ] },
};
export const F1703_DEFECTO = { tramo: 'acceso', reparto: 100 };
export function normalizarF1703(o) {
  const r = { ...F1703_DEFECTO, ...(o && typeof o === 'object' ? o : {}) };
  if (!['acceso', 'corta', 'larga'].includes(r.tramo)) r.tramo = F1703_DEFECTO.tramo;
  const x = Number(r.reparto);
  r.reparto = Number.isFinite(x) && x >= 1 && x <= 100 ? x : F1703_DEFECTO.reparto;
  return { tramo: r.tramo, reparto: r.reparto };
}
/** Objetivo de la F.1703 para un enlace de longitud dKm (en el repetidor, A–R–B completo). */
export function objetivoF1703({ tramo, reparto, dKm }) {
  const t = F1703[tramo];
  const Lef = Math.max(dKm, F1703.LMIN);
  const p = t.tramos.find((x) => Lef <= x.hasta);
  const UR = p.B * Lef / F1703.LR + p.C;                     // ec. (1): AR = 1 − UR
  const OI = p.D * Lef / F1703.LR + p.E;                     // ec. (2), cortes al año
  const Uprop = UR * 100 * reparto / 100;                    // % del año que se deja a la propagación
  const avisos = [];
  if (tramo !== 'larga' && dKm > F1703.LMAX_CORTA) avisos.push(`La F.1703 define los objetivos de acceso y de corta distancia hasta ${F1703.LMAX_CORTA} km (nota 10); este enlace mide ${dKm.toFixed(1).replace('.', ',')} km.`);
  return {
    tramo, nombre: t.nombre, reparto, dKm, Lef, j: p.j, B: p.B, C: p.C, D: p.D, E: p.E,
    AR: 1 - UR, UR, minAR: UR * MIN_ANO, OI, Mo: (MIN_ANO - UR * MIN_ANO) / OI,   // Mo como en el anexo 1: tiempo disponible / OI (min)
    Uprop, objetivo: 100 - Uprop, avisos,
  };
}

// Nombre corto de los objetivos del selector
export const NOMBRE_OBJETIVO = { 99.9: 'tres nueves', 99.99: 'cuatro nueves', 99.999: 'cinco nueves' };

/** Objetivo guardado (número en %, entre 99 y 99,9999) o el de por defecto. */
export function normalizarObjetivo(v) {
  const x = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof x === 'number' && Number.isFinite(x) && x >= OBJETIVO_MIN && x <= OBJETIVO_MAX ? x : OBJETIVO_DEFECTO;
}

/** Indisponibilidad admitida (% del año) y minutos al año (año medio de 365,25 días = 525 960 min). */
export function tiempoAdmitido(objetivo) {
  const U = +(100 - objetivo).toFixed(10);   // sin el error de coma flotante (100 − 99,999 = 0,0010000000000047…)
  return { U, min: (U / 100) * MIN_ANO };
}

/**
 * Margen necesario: el F con U(F) = U_obj. U(F) (% del año) no crece al subir F: el multitrayecto
 * baja con F y la lluvia también (con F ≤ 0 la P.530 da el 100 %). Se busca la raíz de
 * g(F) = log10 U(F) − log10 U_obj, casi lineal en F, con regula falsi (variante de Illinois)
 * dentro de un intervalo [lo, hi] que siempre la contiene, y bisección si no avanza. Termina con
 * |hi − lo| < 1·10⁻⁹ dB o |g| < 1·10⁻¹² (U a 2·10⁻¹² relativo del objetivo).
 * @param indispCon  F → resultado de calcularDisponibilidad con ese margen
 * @returns {{F:number, r:object, alcanzable:boolean, evaluaciones:number}}
 */
export function margenNecesario(indispCon, Uobj, actual = null) {
  const lg = Math.log10(Uobj);
  let n = 0;
  const g = (r) => (r.indisp > 0 ? Math.log10(r.indisp) - lg : -Infinity);
  const ev = (F) => { n++; const r = indispCon(F); return { F, r, g: g(r) }; };
  // Extremo inferior: con F ≤ 0 la P.530 da U = 100 % (porcentajePrecipitacion), y U_obj ≤ 1 %
  let lo = { F: 0, r: null, g: 2 - lg }, hi;
  // El margen actual (si está entre 0 y F_MAX) sirve de extremo y ahorra evaluaciones
  const a = actual && actual.F > 0 && actual.F < F_MAX ? { F: actual.F, r: actual.r, g: g(actual.r) } : null;
  if (a && a.g <= 0) hi = a;
  else {
    if (a) lo = a;
    hi = ev(F_MAX);
    if (!(hi.g <= 0)) return { F: null, r: hi.r, alcanzable: false, evaluaciones: n };
  }
  if (hi.g === 0) return { F: hi.F, r: hi.r, alcanzable: true, evaluaciones: n };
  let lado = 0;
  for (let i = 0; i < 200 && hi.F - lo.F > 1e-9; i++) {
    let m = Number.isFinite(hi.g) ? (lo.F * hi.g - hi.F * lo.g) / (hi.g - lo.g) : NaN;
    if (!(m > lo.F && m < hi.F) || i % 8 === 7) m = (lo.F + hi.F) / 2;   // salvaguarda: bisección
    const x = ev(m);
    if (Math.abs(x.g) < 1e-12) { hi = x; break; }
    if (x.g > 0) { lo = x; if (lado === -1) hi = { ...hi, g: hi.g / 2 }; lado = -1; }
    else { hi = x; if (lado === 1) lo = { ...lo, g: lo.g / 2 }; lado = 1; }
  }
  return { F: hi.F, r: hi.r, alcanzable: true, evaluaciones: n };
}

/**
 * Veredicto frente al objetivo.
 * @param o.objetivo   disponibilidad objetivo (%)
 * @param o.r          resultado de calcularDisponibilidad con el margen actual
 * @param o.indispCon  F → calcularDisponibilidad con ese margen (para el margen necesario)
 */
export function evaluarObjetivo({ objetivo, r, indispCon, f1703 = null }) {
  // Con la F.1703 el objetivo sale de U_prop, sin redondear
  const adm = f1703 ? { U: f1703.Uprop, min: (f1703.Uprop / 100) * MIN_ANO } : tiempoAdmitido(objetivo);
  if (f1703) objetivo = f1703.objetivo;
  const res = { objetivo, Uobj: adm.U, minObj: adm.min, f1703, avisos: f1703 ? [...f1703.avisos] : [] };
  if (!r || r.pendiente) return { ...res, pendiente: r?.pendiente || 'Esperando el perfil del terreno.' };
  if (r.error) return { ...res, error: r.error };
  const nec = margenNecesario(indispCon, adm.U, { F: r.F, r });
  Object.assign(res, {
    F: r.F, U: r.indisp, min: r.minAno, pMp: r.mp.pAnual, pLluvia: r.ll.p,
    cumple: r.indisp <= adm.U,
    alcanzable: nec.alcanzable, Fnec: nec.F, dF: nec.alcanzable ? r.F - nec.F : null,
    pMpNec: nec.r.mp.pAnual, pLluviaNec: nec.r.ll.p, fueraNec: nec.r.ll.fuera,
  });
  // Mayor parte del tiempo de corte con el margen actual
  res.domina = res.pMp > res.pLluvia ? 'multitrayecto' : 'lluvia';
  if (adm.U < P_LIMITE * (1 - 1e-9)) res.avisos.push(`El objetivo admite menos del 0,001 % del año de corte: queda por debajo del intervalo en que la P.530 ha validado su método de lluvia (§ 2.4.1, ec. 34: del 0,001 % al 1 % del tiempo). El margen necesario es una extrapolación.`);
  else if (adm.U <= P_LIMITE * (1 + 1e-9)) res.avisos.push(`Con este objetivo se admite un 0,001 % del año de corte: es justo el límite inferior del intervalo en que la P.530 ha validado su método de lluvia (§ 2.4.1, ec. 34: del 0,001 % al 1 % del tiempo). Tómalo como una estimación.`);
  else if (nec.alcanzable && nec.r.ll.fuera === 'bajo') res.avisos.push('Con el margen necesario, la lluvia lo superaría menos del 0,001 % del año: el margen necesario es una extrapolación de la ec. (34) de la P.530.');
  if (!nec.alcanzable) res.avisos.push(`Ni con ${F_MAX} dB de margen se llega al objetivo con el método de la P.530 (queda fuera de su intervalo de validez).`);
  return res;
}

// Tiempo al año en la unidad que mejor se lee
export function textoTiempo(m, f) {
  if (m < 1) return `${f(m * 60, 0)} s`;
  if (m < 120) return `${f(m, 1)} min`;
  return `${f(m / 60, 1)} h (${f(m, 0)} min)`;
}
// Porcentaje con las cifras justas (sin notación E hasta 10⁻⁴)
export const textoPorcentaje = (x, f) => {
  if (x === 0) return '0';
  const dec = Math.min(8, Math.max(2, Math.ceil(-Math.log10(Math.abs(x))) + 2));   // 3 cifras significativas
  return f(x, dec).replace(/(,\d*?[1-9])0+$/, '$1').replace(/,0+$/, '');
};
export const textoObjetivo = (obj, f) => {
  const s = String(obj).split('.')[1] || '';
  return `${f(obj, Math.min(s.length, 4)).replace(/(,\d*?[1-9])0+$/, '$1').replace(/,0+$/, '')} %`;
};
// Nombre del objetivo en los veredictos: «del 99,999 %» o «de la UIT-R F.1703 (acceso, 99,95 %)»
export const nombreObjetivo = (o, f) => (!o.f1703 ? `del ${textoObjetivo(o.objetivo, f)}`
  : `de la UIT-R F.1703 (${o.f1703.nombre}, ${textoObjetivo(o.objetivo, f)}${o.f1703.reparto === 100 ? '' : ` con el ${f(o.f1703.reparto, 0)} % para la propagación`})`);

const NOTA = 'El 99,999 % («cinco nueves») es un criterio de diseño habitual del sector, no un valor de la UIT. El objetivo se compara solo con los cortes por propagación que calcula la P.530 (multitrayecto y lluvia, sumados como en el § 7); los de los equipos, la alimentación o el mantenimiento van aparte. Año medio de 365,25 días (525 960 min).';

// ---------- Cálculos paso a paso ----------
export function pasosObjetivo(o, f) {
  if (!o || o.pendiente || o.error || o.U == null) return [];
  const G = 'Disponibilidad (UIT-R P.530-19)';
  const pc = (x) => textoPorcentaje(x, f);
  const pasos = [];
  const g = o.f1703;
  if (g) pasos.push({
    grupo: G, id: 'disp-f1703', titulo: 'Objetivo de la UIT-R F.1703 (todas las causas)',
    corta: 'AR = 1 − (B<sub>j</sub>·L/L<sub>R</sub> + C<sub>j</sub>)',
    datos: `Tramo de red: ${g.nombre} (j = ${g.j}; cuadros 1 a 4: B = ${pc(g.B)}, C = ${pc(g.C)}, D = ${f(g.D, 0)}, E = ${f(g.E, 0)}); L = ${f(g.dKm, 3)} km${g.dKm < g.Lef ? ' → L<sub>mín</sub> = 50 km' : ''}; parte para la propagación r = ${f(g.reparto, 0)} %`,
    formula: 'AR = 1 − (B<sub>j</sub>·L/L<sub>R</sub> + C<sub>j</sub>) (ec. 1);  OI = D<sub>j</sub>·L/L<sub>R</sub> + E<sub>j</sub> (ec. 2), con L<sub>R</sub> = 2 500 km y L ≥ 50 km;  U<sub>obj</sub> = (1 − AR)·100·r',
    sustitucion: `AR = 1 − (${pc(g.B)}·${f(g.Lef, 3)}/2 500 + ${pc(g.C)}) = ${pc(g.AR * 100)} %;  OI = ${f(g.D, 0)}·${f(g.Lef, 3)}/2 500 + ${f(g.E, 0)} = ${f(g.OI, 1)} cortes al año;  U<sub>obj</sub> = ${pc(g.UR * 100)}·${f(g.reparto / 100, 2)}`,
    resultado: `U<sub>obj</sub> = ${pc(o.Uobj)} % (D<sub>obj</sub> = ${textoObjetivo(o.objetivo, f)})`,
    nota: `UIT-R F.1703-0 (01/2005), en vigor. Objetivos para cada sentido y para todas las causas: ${textoTiempo(g.minAR, f)} al año de corte en total. La Recomendación no reparte ese tiempo entre la propagación, los equipos y las demás causas (recomienda 4)${g.reparto === 100 ? ': con el 100 % para la propagación, cumplirlo es una condición necesaria; los cortes por equipos van aparte' : `; aquí se deja el ${f(g.reparto, 0)} % para la propagación`}. En un enlace de varios vanos el objetivo es del enlace completo (recomienda 5). La OI (número de cortes al año) solo se informa: la P.530 no da el número de cortes.`,
  });
  return pasos.concat([{
    grupo: G, id: 'disp-objetivo', titulo: 'Objetivo de disponibilidad',
    corta: 'U ≤ U<sub>obj</sub> = 100 − D<sub>obj</sub>',
    datos: g ? `Objetivo D<sub>obj</sub> = 100 − U<sub>obj</sub> = ${textoObjetivo(o.objetivo, f)} (UIT-R F.1703, paso anterior)` : `Objetivo D<sub>obj</sub> = ${textoObjetivo(o.objetivo, f)} (pestaña Datos)`,
    formula: 'U<sub>obj</sub> = 100 − D<sub>obj</sub>;  t<sub>obj</sub> = U<sub>obj</sub>/100 · 525 960 min;  F<sub>nec</sub>: U(F<sub>nec</sub>) = U<sub>obj</sub> (bisección);  ΔF = F − F<sub>nec</sub>',
    sustitucion: `U<sub>obj</sub> = ${g ? '' : `100 − ${textoObjetivo(o.objetivo, f).replace(' %', '')} = `}${pc(o.Uobj)} %;  t<sub>obj</sub> = ${textoTiempo(o.minObj, f)};  U = ${pc(o.U)} % (${textoTiempo(o.min, f)})${o.alcanzable ? `;  F<sub>nec</sub> = ${f(o.Fnec, 2)} dB;  ΔF = ${f(o.F, 2)} − ${f(o.Fnec, 2)}` : ''}`,
    resultado: `${o.cumple ? 'Cumple' : 'No cumple'}${o.alcanzable ? (o.dF >= 0 ? ` (sobran ${f(o.dF, 1)} dB)` : ` (faltan ${f(-o.dF, 1)} dB)`) : ''}`,
    nota: `${NOTA}${o.avisos.length ? ` ${o.avisos.join(' ')}` : ''}`,
  }]);
}

// ---------- Filas del informe CSV ----------
export function filasObjetivo(o) {
  if (!o || o.pendiente || o.error || o.U == null) return [];
  const D = 'Objetivo de disponibilidad';
  const g = o.f1703;
  const filas = g ? [
    [D, 'Criterio', '', '', `UIT-R F.1703-0 (01/2005), tramo de ${g.nombre}`, '', false],
    [D, 'Longitud del enlace (L)', 'L ≥ L_mín = 50 km', '', g.Lef, 'km'],
    [D, 'Parámetros B_j y C_j (cuadros 1 y 2)', '', '', `B = ${String(g.B).replace('.', ',')}; C = ${String(g.C).replace('.', ',')}`, '', false],
    [D, 'Disponibilidad, todas las causas (AR)', 'AR = 1 − (B_j·L/2 500 + C_j)', '', g.AR * 100, '%'],
    [D, 'Corte admitido, todas las causas', '(1 − AR) · 525 960 min', '', g.minAR, 'min/año'],
    [D, 'Cortes al año (OI, solo informativo)', 'OI = D_j·L/2 500 + E_j', '', g.OI, ''],
    [D, 'Parte para la propagación (r)', '', '', g.reparto, '%'],
  ] : [];
  filas.push(
    [D, 'Objetivo de disponibilidad (D_obj)', g ? 'D_obj = 100 − (1 − AR)·100·r' : '', '', o.objetivo, '%'],
    [D, 'Indisponibilidad admitida (U_obj)', g ? 'U_obj = (1 − AR)·100·r' : 'U_obj = 100 − D_obj', '', o.Uobj, '%'],
    [D, 'Tiempo de corte admitido', 'U_obj/100 · 525 960 min', '', o.minObj, 'min/año'],
    [D, 'Indisponibilidad por propagación (P.530-19)', 'U = p_multitrayecto + p_lluvia', '', o.U, '%'],
    [D, 'Tiempo fuera de servicio por propagación', 'U/100 · 525 960 min', '', o.min, 'min/año'],
    [D, 'Margen frente a desvanecimientos (F)', '', '', o.F, 'dB'],
    [D, 'Margen necesario para el objetivo (F_nec)', 'U(F_nec) = U_obj', '', o.alcanzable ? o.Fnec : 'no se alcanza', o.alcanzable ? 'dB' : '', o.alcanzable],
    [D, o.alcanzable && o.dF < 0 ? 'Margen que falta' : 'Margen que sobra', 'F − F_nec', '', o.alcanzable ? Math.abs(o.dF) : '—', o.alcanzable ? 'dB' : '', o.alcanzable],
    [D, 'Veredicto', 'U ≤ U_obj', '', o.cumple ? 'Cumple' : 'No cumple', '', false],
    [D, 'Nota', '', '', g ? `${NOTA} La F.1703 fija objetivos para todas las causas y no los reparte; ${g.reparto === 100 ? 'con el 100 % para la propagación es una condición necesaria: los cortes por equipos van aparte.' : `se deja el ${g.reparto} % para la propagación.`}` : NOTA, '', false],
  );
  o.avisos.forEach((a, i) => filas.push([D, `Aviso ${i + 1}`, '', '', a, '', false]));
  return filas;
}
