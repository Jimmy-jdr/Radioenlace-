// Pruebas del objetivo de disponibilidad (versión 1.7.2, D1): node pruebas/prueba-objetivo.mjs
// Traducción a tiempo de corte, valores escritos a mano, objetivo de la UIT-R F.1703 (anexo 1), veredicto frente a la indisponibilidad de la
// UIT-R P.530-19, margen necesario (U(F_nec) = U_obj), dB que faltan o sobran, avisos del límite de validez
// de la ec. (34) (0,001 %), objetivo inalcanzable, pasos, filas del CSV y tiempo de cálculo.
import * as D from '../js/disponibilidad.js';
import * as O from '../js/objetivo.js';

let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const f = (x, d) => x.toFixed(d).replace('.', ',');

// 1. Tiempo admitido (año medio de 365,25 días = 525 960 min)
const esperado = { 99.9: [0.1, 525.96], 99.99: [0.01, 52.596], 99.995: [0.005, 26.298], 99.999: [0.001, 5.2596] };
comprobar('Cuatro objetivos en el selector, por defecto el 99,999 %', O.OBJETIVOS.join() === '99.9,99.99,99.995,99.999' && O.OBJETIVO_DEFECTO === 99.999);
for (const [obj, [U, min]] of Object.entries(esperado)) {
  const t = O.tiempoAdmitido(+obj);
  comprobar(`${obj} % → ${U} % del año → ${min} min/año`, t.U === U && Math.abs(t.min - min) < 1e-9, `${t.U} · ${t.min}`);
}
comprobar('Cinco nueves ≈ 5,3 min/año', O.textoTiempo(O.tiempoAdmitido(99.999).min, f) === '5,3 min');
comprobar('Tres nueves: 8,8 h (526 min)', O.textoTiempo(O.tiempoAdmitido(99.9).min, f) === '8,8 h (526 min)');

// 2. Valores guardados o escritos a mano
const norm = [[undefined, 99.999], [null, 99.999], ['', 99.999], ['abc', 99.999], [100, 99.999], [98.99, 99.999], [99.99995, 99.999],
  [99, 99], [99.9999, 99.9999], ['99,95', 99.95], ['99.995', 99.995], [99.98, 99.98]];
comprobar('normalizarObjetivo: por defecto, rango 99–99,9999 % y coma decimal', norm.every(([v, e]) => O.normalizarObjetivo(v) === e),
  norm.filter(([v, e]) => O.normalizarObjetivo(v) !== e).map(([v]) => String(v)).join(' '));

// 3. Enlaces de prueba (clima con valores propios, como en los ejercicios del nivel 8)
const clima = (p) => D.datosClima(null, { lat: 40, lon: -4 }, 0.6, p);
const CASOS = [
  { nombre: '18 GHz, 15 km, lluvia y nieve húmeda', ent: { dKm: 15, fGHz: 18, pol: 'V', yA: 620, yB: 640, ht: 550, F: 38, nieve: true, clima: clima({ K: 10 ** -4.2, dN75: 40, R001: 30, P0: 3, h0: 2.8 }) } },
  { nombre: '23 GHz, 8 km, solo lluvia (H)', ent: { dKm: 8, fGHz: 23, pol: 'H', yA: 300, yB: 280, ht: 200, F: 30, nieve: false, clima: clima({ K: 10 ** -4.5, dN75: 30, R001: 45, P0: 4, h0: 3.2 }) } },
  { nombre: '7 GHz, 40 km, sobre todo multitrayecto', ent: { dKm: 40, fGHz: 7, pol: 'V', yA: 900, yB: 750, ht: 600, F: 35, nieve: true, clima: clima({ K: 10 ** -3.9, dN75: 50, R001: 25, P0: 2, h0: 3 }) } },
  { nombre: '13 GHz, 4 km (sin multitrayecto)', ent: { dKm: 4, fGHz: 13, pol: 'V', yA: 100, yB: 120, ht: 60, F: 25, nieve: false, clima: clima({ K: 10 ** -4, dN75: 40, R001: 35, P0: 3, h0: 3.5 }) } },
];
const evaluar = (ent, objetivo) => O.evaluarObjetivo({ objetivo, r: D.calcularDisponibilidad(ent), indispCon: (F) => D.calcularDisponibilidad({ ...ent, F }) });
let peorRel = 0, consistente = true, independiente = true, tiempos = [];
for (const c of CASOS) {
  for (const obj of [99.9, 99.99, 99.995, 99.999, 99.9995]) {
    const t0 = performance.now();
    const o = evaluar(c.ent, obj);
    tiempos.push(performance.now() - t0);
    if (!o.alcanzable) { consistente = false; continue; }
    const U = D.calcularDisponibilidad({ ...c.ent, F: o.Fnec }).indisp;
    peorRel = Math.max(peorRel, Math.abs(U / o.Uobj - 1));
    if (o.cumple !== (o.dF >= -1e-9) || (o.cumple && o.U > o.Uobj) || (!o.cumple && o.U <= o.Uobj)) consistente = false;
    if (Math.abs(o.dF - (c.ent.F - o.Fnec)) > 1e-12) consistente = false;
    // El margen necesario no depende del margen actual
    for (const F of [5, 20, 60]) { const o2 = evaluar({ ...c.ent, F }, obj); if (Math.abs(o2.Fnec - o.Fnec) > 1e-6) independiente = false; }
  }
}
comprobar('U(F_nec) = U_obj en 20 casos', peorRel < 1e-9, peorRel.toExponential(1));
comprobar('Veredicto coherente: cumple ⇔ U ≤ U_obj ⇔ ΔF ≥ 0; ΔF = F − F_nec', consistente);
comprobar('F_nec no depende del margen actual (F = 5, 20 y 60 dB)', independiente);
const o99 = (obj) => evaluar(CASOS[0].ent, obj);
comprobar('Objetivo más exigente → más margen necesario', o99(99.9).Fnec < o99(99.99).Fnec && o99(99.99).Fnec < o99(99.995).Fnec && o99(99.995).Fnec < o99(99.999).Fnec);
comprobar('Caso de 18 GHz: cumple el 99,99 % y no el 99,999 %', o99(99.99).cumple && !o99(99.999).cumple && o99(99.999).dF < 0);
const c4 = evaluar(CASOS[3].ent, 99.99);
comprobar('Sin multitrayecto (d ≤ 5 km): todo el corte es lluvia', c4.pMp === 0 && c4.domina === 'lluvia');
const c3 = evaluar(CASOS[2].ent, 99.99);
comprobar('40 km a 7 GHz: el corte lo domina el multitrayecto', c3.domina === 'multitrayecto', `${c3.pMp} · ${c3.pLluvia}`);

// 4. Avisos del límite de validez de la ec. (34) (0,001–1 %)
const av = (obj) => o99(obj).avisos.join(' ');
comprobar('99,999 %: aviso «justo el límite inferior» del 0,001 %', /justo el límite inferior/.test(av(99.999)) && /0,001 % al 1 %/.test(av(99.999)));
comprobar('99,9995 %: aviso de extrapolación', /por debajo del intervalo/.test(av(99.9995)) && /extrapolación/.test(av(99.9995)));
comprobar('99,99 %: sin aviso del límite', !/límite inferior|por debajo del intervalo/.test(av(99.99)));

// 5. Casos extremos
const sinMargen = evaluar({ ...CASOS[1].ent, F: -3 }, 99.99);
comprobar('Margen negativo: U = 100 %, no cumple y sí da el margen necesario', sinMargen.U === 100 && !sinMargen.cumple && sinMargen.alcanzable && sinMargen.Fnec > 0);
const alto = { dKm: 3, fGHz: 100, pol: 'H', yA: 50, yB: 50, ht: 10, F: 40, nieve: false, clima: clima({ K: 1e-4, dN75: 40, R001: 40, P0: 3, h0: 3 }) };
const inal = evaluar(alto, 99.9999);
comprobar('100 GHz y 99,9999 %: la ec. (34) no llega (suelo de la inversa) → inalcanzable con aviso', !inal.alcanzable && inal.Fnec === null && inal.avisos.some((a) => /Ni con 200 dB/.test(a)));
const pend = O.evaluarObjetivo({ objetivo: 99.999, r: { pendiente: 'Cargando los mapas climáticos de la UIT…' } });
comprobar('Sin datos: pendiente, con el tiempo admitido ya calculado', pend.pendiente && pend.Uobj === 0.001);
const err = O.evaluarObjetivo({ objetivo: 99.999, r: { error: 'Faltan datos climáticos' } });
comprobar('Error de la P.530: se propaga', err.error === 'Faltan datos climáticos' && O.pasosObjetivo(err, f).length === 0 && O.filasObjetivo(err).length === 0);

// 6. Pasos y CSV
const o = o99(99.999);
const pasos = O.pasosObjetivo(o, f);
comprobar('Paso «Objetivo de disponibilidad» con fórmula, sustitución y veredicto', pasos.length === 1 && pasos[0].id === 'disp-objetivo' &&
  /U<sub>obj<\/sub> = 100 − D<sub>obj<\/sub>/.test(pasos[0].formula) && /99,999/.test(pasos[0].sustitucion) && /^No cumple \(faltan/.test(pasos[0].resultado));
comprobar('El paso dice que los cinco nueves no son un valor de la UIT y avisa del límite', /no un valor de la UIT/.test(pasos[0].nota) && /límite inferior/.test(pasos[0].nota));
const filas = O.filasObjetivo(o);
const fila = (t) => filas.find((x) => x[1].startsWith(t));
comprobar('CSV: objetivo, U_obj, min/año, U, F_nec, dB que faltan y veredicto', fila('Objetivo')[4] === 99.999 && fila('Indisponibilidad admitida')[4] === 0.001 &&
  Math.abs(fila('Tiempo de corte admitido')[4] - 5.2596) < 1e-9 && fila('Margen que falta')[4] > 0 && fila('Veredicto')[4] === 'No cumple' && filas.some((x) => x[1] === 'Aviso 1'));

// 7. UIT-R F.1703-0: los siete ejemplos del anexo 1 (año de 525 960 min; Mo = tiempo disponible / OI)
const ej = [
  ['larga', 30, 99.985, 78, 53, 9922], ['larga', 80, 99.983, 90, 55, 9596], ['larga', 1056, 99.873, 667, 97, 5402],
  ['acceso', 30, 99.95, 263, 100, 5257], ['corta', 105, 99.96, 210, 120, 4381], ['larga', 960, 99.88, 606, 93, 5627],
];
const r1 = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const malos = ej.filter(([t, L, AR, min, OI, Mo]) => {
  const g = O.objetivoF1703({ tramo: t, reparto: 100, dKm: L });
  const dec = String(AR).split('.')[1].length;
  return r1(g.AR * 100, dec) !== AR || Math.abs(g.minAR - min) > 1 || Math.round(g.OI) !== OI || Math.abs(g.Mo / Mo - 1) > 1e-3;
});
comprobar('F.1703: los seis casos sencillos del anexo 1 (AR y OI como allí; min/año ±1 y Mo ±0,1 %, por los redondeos del anexo)', !malos.length, JSON.stringify(malos));
const p4 = ['acceso', 'corta', 'larga'].map((t, i) => O.objetivoF1703({ tramo: t, reparto: 100, dKm: [30, 105, 960][i] }));
const UR4 = p4.reduce((s, g) => s + g.UR, 0), OI4 = p4.reduce((s, g) => s + g.OI, 0);
comprobar('F.1703: caso 4 del anexo 1 (AR 99,79 %, OI 313, Mo 1674; la suma de minutos da 1 079, no 1 114: errata del anexo)',
  r1((1 - UR4) * 100, 2) === 99.79 && Math.round(OI4) === 313 && Math.abs((525960 - UR4 * 525960) / OI4 / 1674 - 1) < 1e-3 && Math.round(UR4 * 525960) === 1079);
const g249 = O.objetivoF1703({ tramo: 'larga', reparto: 100, dKm: 250 }), g251 = O.objetivoF1703({ tramo: 'larga', reparto: 100, dKm: 250 + 1e-9 });
comprobar('F.1703: continua en 250 km (AR y OI) y L < 50 km → 50 km', Math.abs(g249.UR - g251.UR) < 1e-12 && Math.abs(g249.OI - g251.OI) < 1e-6 && O.objetivoF1703({ tramo: 'larga', reparto: 100, dKm: 3 }).Lef === 50);
comprobar('F.1703: acceso 99,95 % y corta distancia 99,96 % a cualquier longitud', [5, 80, 200].every((L) => Math.abs(O.objetivoF1703({ tramo: 'acceso', reparto: 100, dKm: L }).AR - 0.9995) < 1e-15 && Math.abs(O.objetivoF1703({ tramo: 'corta', reparto: 100, dKm: L }).AR - 0.9996) < 1e-15));
comprobar('F.1703: aviso de acceso o corta distancia por encima de 250 km (nota 10)', O.objetivoF1703({ tramo: 'corta', reparto: 100, dKm: 300 }).avisos.length === 1 && !O.objetivoF1703({ tramo: 'larga', reparto: 100, dKm: 300 }).avisos.length);
comprobar('F.1703: normalizar tramo y reparto (1–100 %, por defecto acceso y 100 %)', JSON.stringify(O.normalizarF1703()) === '{"tramo":"acceso","reparto":100}'
  && JSON.stringify(O.normalizarF1703({ tramo: 'larga', reparto: 30 })) === '{"tramo":"larga","reparto":30}' && O.normalizarF1703({ tramo: 'x', reparto: 0 }).reparto === 100 && O.normalizarF1703({ tramo: 'x' }).tramo === 'acceso');
const gF = O.objetivoF1703({ tramo: 'acceso', reparto: 40, dKm: 15 });
const oF = O.evaluarObjetivo({ objetivo: null, f1703: gF, r: D.calcularDisponibilidad(CASOS[0].ent), indispCon: (F) => D.calcularDisponibilidad({ ...CASOS[0].ent, F }) });
comprobar('F.1703 con el 40 % para la propagación: U_obj = 0,05 %·0,4 = 0,02 % y D_obj = 99,98 %', Math.abs(oF.Uobj - 0.02) < 1e-15 && Math.abs(oF.objetivo - 99.98) < 1e-12
  && Math.abs(D.calcularDisponibilidad({ ...CASOS[0].ent, F: oF.Fnec }).indisp / 0.02 - 1) < 1e-9);
comprobar('F.1703: nombre del veredicto con el tramo y el reparto', O.nombreObjetivo(oF, f) === 'de la UIT-R F.1703 (acceso, 99,98 % con el 40 % para la propagación)', O.nombreObjetivo(oF, f));
const pF = O.pasosObjetivo(oF, f), fF = O.filasObjetivo(oF);
comprobar('F.1703: paso propio (ec. 1 y 2, recomienda 4 y 5) antes del del objetivo, y filas del CSV', pF.map((x) => x.id).join() === 'disp-f1703,disp-objetivo'
  && /ec\. 1/.test(pF[0].formula) && /recomienda 4/.test(pF[0].nota) && /recomienda 5/.test(pF[0].nota) && fF[0][4].includes('F.1703-0') && fF.some((x) => x[1].startsWith('Cortes al año (OI')));
const pF100 = O.pasosObjetivo(O.evaluarObjetivo({ objetivo: null, f1703: O.objetivoF1703({ tramo: 'acceso', reparto: 100, dKm: 15 }), r: D.calcularDisponibilidad(CASOS[0].ent), indispCon: (F) => D.calcularDisponibilidad({ ...CASOS[0].ent, F }) }), f);
comprobar('F.1703 con el 100 %: «condición necesaria; los cortes por equipos van aparte»', /condición necesaria/.test(pF100[0].nota) && /equipos van aparte/.test(pF100[0].nota));

// 8. Tiempo de cálculo (se recalcula con cada cambio de los datos)
const medio = tiempos.reduce((s, x) => s + x, 0) / tiempos.length;
comprobar('Tiempo medio por veredicto < 40 ms', medio < 40, `${medio.toFixed(1)} ms`);

console.log(mal ? `\n${ok} de ${ok + mal} correctas · ${mal} FALLOS` : `\nTodas las pruebas del objetivo de disponibilidad superadas (${ok})`);
process.exit(mal ? 1 : 0);
