// Pruebas de la versión 1.7.7: difracción de varios obstáculos (UIT-R P.526-16 § 4.1 y § 4.3, comparación con
// Epstein–Peterson, Deygout y Bullington § 4.5.1) y exportaciones con el repetidor (R8).
// Ejecutar con:  node pruebas/prueba-difraccion.mjs [carpeta de salida]
import fs from 'fs';
import * as R from '../js/radio.js';
import * as M from '../js/difraccion.js';
import { puntosPerfil } from '../js/terreno.js';
import { obtenerModelo } from '../js/modelos.js';
import { evaluarEnlace } from '../js/veredicto.js';
import { construirPasos } from '../js/explicacion.js';
import * as RP from '../js/repetidor.js';
import { filasInforme, filasInformeRepetidor, filasPerfilRepetidor, aCSV } from '../js/informe.js';
import { generarPDF, generarPDFRepetidor, generarDXFPerfil, generarDXFPerfilRepetidor, generarDXFPlantaRepetidor, generarKMLRepetidor, generarKML } from '../js/planos.js';

const salida = process.argv[2] || '/tmp/difraccion';
fs.mkdirSync(salida, { recursive: true });
let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const f = (x, d = 2) => (x == null || !isFinite(x) ? '—' : x.toFixed(d).replace('.', ','));
const cerca = (a, b, t) => Math.abs(a - b) <= t;

// Generador reproducible
let semilla = 20261209;
const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };

// Perfil sintético por distancias (m): cada loma gaussiana {x (fracción), h (m), w (fracción)}
function perfilLomas(D, lomas, base = 400, n = 401) {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return { d: t * D, z: base + lomas.reduce((s, l) => s + l.h * Math.exp(-(((t - l.x) / l.w) ** 2)), 0) };
  });
}

// ---------- 1. Un solo obstáculo: idéntico a la 1.7.6 (===) ----------
let iguales = 0, unSolo = 0, N = 0;
for (let k = 0; k < 600; k++) {
  const D = 2000 + azar() * 60000, fMHz = [400, 2400, 5800, 11000, 18000, 38000][k % 6];
  const kk = [4 / 3, 1, 2 / 3, Infinity][k % 4];
  const perfil = perfilLomas(D, [{ x: 0.15 + azar() * 0.7, h: azar() * 250, w: 0.02 + azar() * 0.2 }]);
  const an = R.analizarPerfil({ perfil, hA: 5 + azar() * 40, hB: 5 + azar() * 40, fMHz, k: kk });
  const viejo = R.difraccionObstaculoPrincipal(an, fMHz), nuevo = M.difraccionMultiobstaculo(an, fMHz);
  N++;
  if (nuevo.metodo === 'un-filo') { unSolo++; if (nuevo.J === viejo.J && nuevo.nu === viejo.nu && nuevo.h === viejo.h && nuevo.d1 === viejo.d1) iguales++; }
}
comprobar(`Con un obstáculo, J, ν, h y d1 idénticos (===) a difraccionObstaculoPrincipal() de la 1.7.6 (${unSolo} de ${N} perfiles de una loma)`, iguales === unSolo && unSolo > 500, `${iguales}/${unSolo}`);
// Los relieves teóricos de los ejercicios (plano, obstáculo agudo y pendiente): siempre como antes
let teoricos = 0, teoricosIg = 0;
const A0 = { lat: 40, lon: -4.6 }, B0 = { lat: 40.09, lon: -4.6 };
for (const [modo, obst] of [['plano', null], ['obstaculo', { d: 3, z: 60 }], ['obstaculo', { d: 7, z: 140 }], ['pendiente', null]]) {
  for (const h of [2, 10, 30]) for (const fMHz of [2400, 5800]) {
    const p = puntosPerfil(A0, B0, modo, obst, { a: 100, b: 300 }).puntos;
    const an = R.analizarPerfil({ perfil: p, hA: h, hB: h, fMHz, k: 4 / 3 });
    teoricos++;
    if (M.difraccionMultiobstaculo(an, fMHz).J === R.difraccionObstaculoPrincipal(an, fMHz).J) teoricosIg++;
  }
}
comprobar(`Relieves teóricos de los ejercicios (plano, obstáculo agudo, pendiente): J idéntico (${teoricos} casos)`, teoricosIg === teoricos, `${teoricosIg}/${teoricos}`);

// ---------- 2. Caso resuelto publicado: NTIA TR-26-580 (DeMinco, McKenna y Johnk, 2025), § 3.3 ----------
// 1500 MHz; filos de 140, 260, 200 y 220 m a 1200, 2800, 4400 y 5800 m; receptor a 6600 m; terminales a 0 m; Tierra plana
const filos = { 1200: 140, 2800: 260, 4400: 200, 5800: 220 };
const pNTIA = []; for (let d = 0; d <= 6600; d += 10) pNTIA.push({ d, z: filos[d] ?? (d === 0 || d === 6600 ? 0 : -1000) });
const anN = R.analizarPerfil({ perfil: pNTIA, hA: 0, hB: 0, fMHz: 1500, k: Infinity });
const rN = M.difraccionMultiobstaculo(anN, 1500);
const nus = rN.obstaculos.map((o) => o.cima.nu);
comprobar('NTIA: cuatro obstáculos detectados, ν = 14,13; 20,48; 16,51; 26,24 (tabla 2, pasada primaria)', rN.n === 4 && [14.13, 20.48, 16.51, 26.24].every((v, i) => cerca(nus[i], v, 0.015)), nus.map((x) => x.toFixed(3)).join('; '));
comprobar('NTIA: principal el filo 4 con L = 41,27 dB', rN.d1 === 5800 && cerca(rN.L1, 41.27, 0.005), rN.L1.toFixed(3));
comprobar("NTIA: secundario el filo 2, h' = 153,79 m y L = 34,99 dB (tabla 2)", rN.secundario.x === 2800 && cerca(rN.secundario.hPrima, 153.79, 0.005) && cerca(rN.secundario.L2, 34.99, 0.01), `${rN.secundario.hPrima.toFixed(3)} m, ${rN.secundario.L2.toFixed(3)} dB`);
comprobar('NTIA: Deygout con los dos primeros niveles = 41,27 + 34,99 dB; con filos tan altos Tc ≈ 0', cerca(rN.comparacion.deygout.L, 76.26, 0.02) && rN.secundario.Tc < 1e-3 && cerca(rN.J, rN.comparacion.deygout.L, 1e-3));
comprobar('NTIA: dos filos usados y dos fuera del cálculo', rN.metodo === 'dos-filos' && rN.fuera === 2);
// Bullington: el informe lee en la figura 8 dT ≈ 4600 m, dR ≈ 2000 m y h ≈ 550 m (ν ≈ 46,6); la construcción exacta
// (ec. 49, 53 y 54) da dbp = 1815/0,391667 = 4634,04 m y h = 0,116667·dbp = 540,64 m
const B = rN.comparacion.bullington;
comprobar('NTIA: Bullington, caso transhorizonte, punto de Bullington exacto (ec. 49, 53, 54) y ν ≈ 46 (fig. 8: ≈ 46,6 leído en la figura)', B.caso === 2 && cerca(B.dbp, 1815 / (140 / 1200 + 220 / 800), 1e-6) && cerca(B.nub, 46.03, 0.01) && B.Luc < 47 && B.Luc > 45.5, `dbp = ${B.dbp.toFixed(2)} m, ν = ${B.nub.toFixed(3)}`);
comprobar('NTIA: tendencias del informe (Bullington sin corrección < Deygout)', B.Luc < rN.comparacion.deygout.L);

// ---------- 3. Dos filos de la § 4.3 con una reescritura de las ec. (41) a (43) ----------
function tcIndep(a, b, c, h1, h2, lam) {
  const p = Math.sqrt((2 / lam) * (a + b + c) / ((b + c) * a)) * h1;
  const q = Math.sqrt((2 / lam) * (a + b + c) / ((a + b) * c)) * h2;
  const alfa = Math.atan(Math.sqrt(b * (a + b + c) / (a * c)));
  return q <= 0 ? 0 : (12 - 20 * Math.log10(2 / (1 - alfa / Math.PI))) * Math.pow(q / p, 2 * p);
}
let casos2 = 0, bien2 = 0, conTc = 0, lado = { A: 0, B: 0 }, limitados = 0;
for (let k = 0; k < 800; k++) {
  const D = 5000 + azar() * 45000, fMHz = [900, 2400, 5800, 13000, 23000][k % 5];
  const x1 = 0.15 + azar() * 0.3, x2 = x1 + 0.12 + azar() * 0.35;
  const perfil = perfilLomas(D, [{ x: x1, h: 40 + azar() * 160, w: 0.012 }, { x: Math.min(x2, 0.9), h: 40 + azar() * 160, w: 0.012 }], 400, 801);
  const an = R.analizarPerfil({ perfil, hA: 10 + azar() * 50, hB: 10 + azar() * 50, fMHz, k: 4 / 3 });
  const r = M.difraccionMultiobstaculo(an, fMHz);
  if (r.metodo !== 'dos-filos') continue;
  casos2++;
  const s = r.secundario, lam = R.longitudOnda(fMHz);
  const Tc = tcIndep(s.a, s.b, s.c, r.h, s.h2, lam);
  const L = Math.max(r.L1, r.L1 + s.L2 - Tc);
  if (cerca(s.Tc, Tc, 1e-9) && cerca(r.J, L, 1e-9) && r.J >= r.L1 && r.J <= r.L1 + s.L2 + 1e-12) bien2++;
  if (s.Tc > 0.01) conTc++;
  if (s.limitado) limitados++;
  lado[s.lado]++;
}
comprobar(`Dos filos: Tc (ec. 41–42) y J = L1 + L2 − Tc (ec. 43) iguales a una reescritura; L1 ≤ J ≤ L1 + L2 (${casos2} casos)`, bien2 === casos2 && casos2 > 300, `${bien2}/${casos2}`);
comprobar('Dos filos: hay casos con Tc apreciable y con el secundario a cada lado del principal', conTc > 20 && lado.A > 20 && lado.B > 20, `Tc > 0,01 dB en ${conTc}; lado A ${lado.A}, lado B ${lado.B}; limitados por C4 ${limitados}`);
// Simetría: el mismo perfil al revés (A ↔ B) da la misma pérdida
let sim = 0, simOk = 0;
for (let k = 0; k < 200; k++) {
  const D = 8000 + azar() * 30000, fMHz = 5800, hA = 10 + azar() * 40, hB = 10 + azar() * 40;
  const perfil = perfilLomas(D, [{ x: 0.3, h: 60 + azar() * 120, w: 0.015 }, { x: 0.62 + azar() * 0.2, h: 60 + azar() * 120, w: 0.015 }], 400, 601);
  const inv = perfil.map((p) => ({ d: D - p.d, z: p.z })).reverse();
  const r1 = M.difraccionMultiobstaculo(R.analizarPerfil({ perfil, hA, hB, fMHz, k: Infinity }), fMHz);
  const r2 = M.difraccionMultiobstaculo(R.analizarPerfil({ perfil: inv, hA: hB, hB: hA, fMHz, k: Infinity }), fMHz);
  sim++; if (cerca(r1.J, r2.J, 1e-6)) simOk++;
}
comprobar(`Simetría: el perfil al revés (A ↔ B) da la misma J (${sim} casos)`, simOk === sim, `${simOk}/${sim}`);
// C3: secundario que no corta la línea A–B (q ≤ 0) → sin Tc. Pasa con un principal rasante por debajo de la línea
// (ν1 ≈ −0,18): la recta del subtrayecto queda por debajo de la línea A–B y el secundario (h2 < 0) aún tiene ν' > −0,78.
{
  const D = 20000, fMHz = 5800;
  const perfil = perfilLomas(D, [{ x: 0.5, h: 38, w: 0.01 }, { x: 0.8, h: 37.5, w: 0.01 }], 400, 801);
  const an = R.analizarPerfil({ perfil, hA: 40, hB: 40, fMHz, k: Infinity });
  const r = M.difraccionMultiobstaculo(an, fMHz);
  comprobar('C3: secundario por debajo de la línea A–B pero sobre el subtrayecto → q ≤ 0 y Tc = 0', r.metodo === 'dos-filos' && r.secundario.q <= 0 && r.secundario.Tc === 0 && cerca(r.J, r.L1 + r.secundario.L2, 1e-12), r.secundario ? `q = ${r.secundario.q.toFixed(3)}` : 'sin secundario');
}
// Epstein–Peterson con Lc (ec. 39–40)
{
  const D = 30000, fMHz = 2400;
  const perfil = perfilLomas(D, [{ x: 0.35, h: 300, w: 0.01 }, { x: 0.6, h: 290, w: 0.01 }], 400, 1201);
  const an = R.analizarPerfil({ perfil, hA: 60, hB: 60, fMHz, k: Infinity });
  const r = M.difraccionMultiobstaculo(an, fMHz), e = r.comparacion.epstein;
  const Lc = 10 * Math.log10(((e.a + e.b) * (e.b + e.c)) / (e.b * (e.a + e.b + e.c)));
  comprobar('Epstein–Peterson: Lc de la ec. (39) y L = L1 + L2 + Lc (ec. 40); válida con L1 y L2 > 15 dB', cerca(e.Lc, Lc, 1e-12) && cerca(e.L, e.L1 + e.L2 + Lc, 1e-12) && e.valida === (e.L1 > 15 && e.L2 > 15), `L1 = ${e.L1.toFixed(2)}, L2 = ${e.L2.toFixed(2)}, Lc = ${e.Lc.toFixed(2)}`);
  comprobar('Horquilla: Bullington sin corrección ≤ Epstein–Peterson ≤ Deygout sin corrección, y la app ≤ Deygout', r.comparacion.bullington.Luc <= e.L + 1e-9 && e.L <= r.comparacion.deygout.L + 1e-9 && r.J <= r.comparacion.deygout.L + 1e-12,
    `B ${r.comparacion.bullington.Luc.toFixed(2)} · EP ${e.L.toFixed(2)} · app ${r.J.toFixed(2)} · D ${r.comparacion.deygout.L.toFixed(2)}`);
}
// Bullington con visión directa (caso 1): con un solo filo, Luc = J(ν) del filo
{
  const perfil = []; for (let d = 0; d <= 10000; d += 50) perfil.push({ d, z: d === 4000 ? 95 : 0 });
  const an = R.analizarPerfil({ perfil, hA: 100, hB: 100, fMHz: 5800, k: Infinity });
  const r = M.difraccionMultiobstaculo(an, 5800), b = r.comparacion.bullington;
  comprobar('Bullington con visión directa (ec. 51–52): con un filo, Luc = J(ν) del filo; Lb con la corrección (ec. 57)', b.caso === 1 && cerca(b.Luc, r.L1, 1e-9) && cerca(b.Lb, b.Luc + (1 - Math.exp(-b.Luc / 6)) * (10 + 0.02 * 10), 1e-9), `ν = ${b.nub.toFixed(3)}, Luc = ${b.Luc.toFixed(3)}, Lb = ${b.Lb.toFixed(3)}`);
}
// Detección (C1): rachas de puntos seguidos con ν > −0,78
{
  const D = 30000, fMHz = 5800;
  const perfil = perfilLomas(D, [{ x: 0.2, h: 100, w: 0.01 }, { x: 0.5, h: 130, w: 0.01 }, { x: 0.75, h: 110, w: 0.01 }], 400, 1201);
  const an = R.analizarPerfil({ perfil, hA: 80, hB: 80, fMHz, k: 4 / 3 });
  const r = M.difraccionMultiobstaculo(an, fMHz);
  comprobar('C1: tres lomas → tres obstáculos; se combinan dos y uno queda fuera', r.n === 3 && r.metodo === 'dos-filos' && r.fuera === 1);
  const pasos = construirPasos({ e: { fMHz, hA: 20, hB: 20, k: 4 / 3, ptxDbm: 20, pUnidad: 'dBm', gtx: 30, grx: 30, ltx: 0, lrx: 0, sens: -80 }, a: { lat: 40, lon: -4 }, b: { lat: 40.27, lon: -4 }, dKm: 30, modelo: obtenerModelo('espacio-libre'), resModelo: { perdida: 137, incluyeTerreno: false }, pres: { pire: 50, prx: -57, margen: 23 }, an, dif: r }, f);
  comprobar('Pasos: lista de obstáculos, ν y L1, secundario, Tc, total y margen corregido', ['dif-obst', 'nu', 'difraccion', 'dif-sec', 'dif-tc', 'dif-total', 'margendif'].every((id) => pasos.some((p) => p.id === id)));
  const ev = evaluarEnlace({ margen: 60 }, an, r, f, { incluyeTerreno: false });
  comprobar('Veredicto: «sin visión directa» con la pérdida de dos obstáculos y el aviso de los que quedan fuera', /dos obstáculos según la UIT-R P\.526-16 § 4\.3 \([\d,]+ dB\).*Hay 3 obstáculos y la norma combina como máximo dos\.$/.test(ev.texto) && cerca(ev.J, r.J, 1e-12) && !/suele ser optimista/.test(ev.texto), ev.texto);
}
// Velocidad (móvil): un perfil de 1601 puntos con varias lomas
{
  const perfil = perfilLomas(80000, Array.from({ length: 12 }, (_, i) => ({ x: 0.05 + i * 0.08, h: 80 + 40 * Math.sin(i), w: 0.006 })), 400, 1601);
  const an = R.analizarPerfil({ perfil, hA: 20, hB: 20, fMHz: 5800, k: 4 / 3 });
  const t0 = performance.now(); for (let i = 0; i < 20; i++) M.difraccionMultiobstaculo(an, 5800); const t = (performance.now() - t0) / 20;
  comprobar('Rápido: < 20 ms por cálculo con 1601 puntos y 12 lomas', t < 20, `${t.toFixed(2)} ms`);
}

// ---------- 4. Exportaciones con el repetidor (R8) ----------
const EST = { a: { lat: 40.0, lon: -4.6, h: 20, g: 32, l: 1, nombre: 'Alfa' }, b: { lat: 40.25, lon: -4.6, h: 20, g: 32, l: 1, nombre: 'Beta' }, f: { v: 5.8, u: 'GHz' }, p: { v: 20, u: 'dBm' }, sens: -78, k: '4/3' };
const OPC = { k: 4 / 3, modelo: 'espacio-libre', itm: { clima: 5, n0: 301, suelo: 'medio', pol: 'V', tiempo: 50 }, gases: false, datos: null, disp: { nieve: true, propios: {} } };
for (const tipo of ['activo', 'pasivo']) {
  const REP = RP.normalizarRepetidor({ activo: true, tipo, lat: 40.12, lon: -4.58, hA: 25, hB: 25, gA: 33, gB: 33, nombre: 'Peñón' });
  const saltos = RP.saltosDesdeEstado(EST, REP);
  const perfiles = saltos.map((s, i) => puntosPerfil(s.a, s.b, 'obstaculo', { d: i ? 4 : 6, z: 85 }));
  const puntos = perfiles.map((p) => p.puntos);
  let c, h;
  if (tipo === 'pasivo') { c = RP.calcularPasivo(saltos, OPC, puntos, { objetivo: 99.99 }); h = c.saltos; }
  else { h = saltos.map((s, i) => RP.calcularSalto(s, { ...OPC, puntos: puntos[i] })); c = RP.combinarActivo(h[0], h[1], { objetivo: 99.99 }); }
  const R_ = { lat: REP.lat, lon: REP.lon, nombre: REP.nombre };
  const sctx = h.map((x, i) => {
    const ctx = { e: x.e, a: i ? { ...R_ } : { ...EST.a }, b: i ? { ...EST.b } : { ...R_ }, dKm: x.dKm, modelo: x.modelo, resModelo: x.resModelo, pres: x.pres, gases: x.gases, ant: null, an: x.an, dif: x.dif, alt: x.alt,
      disp: null, nombres: x.s.nombres, perfil: { ...perfiles[i], avisos: [], faltan: 0 } };
    ctx.pasos = construirPasos(ctx, f);
    return ctx;
  });
  const pasosComb = tipo === 'pasivo' ? RP.pasosPasivo(c, f) : RP.pasosRepetidor(c, f);
  const cr = { a: { ...EST.a }, b: { ...EST.b }, r: R_, tipo, saltos: sctx, rep: c, pasos: pasosComb, obj: c.objetivo, cap: null, haces: [], fecha: new Date(2026, 11, 9) };
  const T = tipo === 'pasivo' ? 'Tramo' : 'Salto';
  const csv = aCSV(filasInformeRepetidor(cr));
  fs.writeFileSync(`${salida}/${tipo}_informe.csv`, csv);
  comprobar(`${tipo}: informe CSV con A → R → B, los dos ${T.toLowerCase()}s y el bloque del enlace`, csv.includes('Alfa → Peñón → Beta') && csv.includes(`${T} 1 (A → R) · `) && csv.includes(`${T} 2 (R → B) · `) && csv.includes(`Enlace con repetidor ${tipo} A–R–B`) && csv.includes('Evaluación global del enlace'));
  comprobar(`${tipo}: una sola cabecera de columnas y una sola lista de fuentes`, (csv.match(/apartado;magnitud/g) || []).length === 1 && (csv.match(/^Fuentes;/gm) || []).length === (aCSV(filasInforme({ ...sctx[0], fecha: new Date() })).match(/^Fuentes;/gm) || []).length);
  if (tipo === 'pasivo') comprobar('pasivo: los tramos no dan margen, PIRE ni evaluación propios (están en el presupuesto único)', !/^Tramo [12] \(.*\) · Presupuesto[^;]*;Margen/m.test(csv) && !/^Tramo [12] \(.*\) · Evaluación global/m.test(csv) && csv.includes('Margen'));
  else comprobar('activo: cada salto con su margen y su evaluación', /^Salto 1 \(A → R\) · Presupuesto[^;]*;Margen/m.test(csv) && /^Salto 2 \(R → B\) · Evaluación global/m.test(csv));
  const per = filasPerfilRepetidor(sctx, tipo);
  fs.writeFileSync(`${salida}/${tipo}_perfil.csv`, aCSV(per));
  const n1 = puntos[0].length, n2 = puntos[1].length;
  const ult = per[per.length - 1];
  comprobar(`${tipo}: perfil CSV con los dos ${T.toLowerCase()}s (${n1} + ${n2} puntos), la columna «${T.toLowerCase()}» y la distancia por A–R–B`, per.length === 1 + n1 + n2 && per[0][0] === T.toLowerCase() && per[0][1].includes('A–R–B') && cerca(parseFloat(ult[1].replace(',', '.')), c.dKm, 1e-3) && ult[0] === '2 · R–B');
  const pdf = Buffer.from(generarPDFRepetidor(cr, { formato: 'A4', exag: 10, fecha: new Date(2026, 11, 9) })).toString('latin1');
  fs.writeFileSync(`${salida}/${tipo}_plano.pdf`, pdf, 'latin1');
  comprobar(`${tipo}: PDF de dos láminas, una por ${T.toLowerCase()}, con R en la planta`, /\/Count 2/.test(pdf) && pdf.includes(`(Perfil longitudinal del ${T.toLowerCase()} 1 \\(A \\226 R\\) del radioenlace Alfa \\226 Pe\\361\\363n \\226 Beta)`) && pdf.includes(`(Perfil longitudinal del ${T.toLowerCase()} 2 \\(R \\226 B\\)`) && /\(R: X [\d,]+ \\267 Y/.test(pdf) && (pdf.match(/\/Type \/Page /g) || []).length === 2);
  const dxf = generarDXFPerfilRepetidor(cr, 10);
  fs.writeFileSync(`${salida}/${tipo}_perfil.dxf`, dxf);
  comprobar(`${tipo}: DXF del perfil con las capas de cada ${T.toLowerCase()} (_S1, _S2) declaradas y usadas`, ['TERRENO_S1', 'TERRENO_S2', 'FRESNEL_S1', 'LINEA_VISION_S2'].every((k) => dxf.includes(`LAYER\n2\n${k}\n`) && dxf.includes(`\n8\n${k}\n`)) && dxf.trimEnd().endsWith('EOF'));
  const pl = generarDXFPlantaRepetidor(cr);
  comprobar(`${tipo}: planta DXF con A, R y B y el trazado en dos líneas`, pl.includes('R \\U+00B7 Pe\\U+00F1\\U+00F3n') && (pl.match(/\nLINE\n8\nENLACE\n/g) || []).length === 2);
  const kml = generarKMLRepetidor(cr);
  fs.writeFileSync(`${salida}/${tipo}.kml`, kml);
  comprobar(`${tipo}: KML con A, R y B, y una línea de visión por ${T.toLowerCase()}`, (kml.match(/<Placemark><name>[ARB] · /g) || []).length === 3 && (kml.match(/Línea de visión del/g) || []).length === 2 && kml.includes('Peñón'));
}
// Sin repetidor, los planos de siempre (una lámina; con un obstáculo, como en la 1.7.6)
{
  const a = { lat: 40, lon: -4.6, nombre: 'Alfa' }, b = { lat: 40.1, lon: -4.6, nombre: 'Beta' };
  const p = puntosPerfil(a, b, 'obstaculo', { d: 5, z: 70 });
  const e = { fValor: 5.8, fUnidad: 'GHz', fMHz: 5800, pValor: 20, pUnidad: 'dBm', ptxDbm: 20, gtx: 30, grx: 30, ltx: 1, lrx: 1, sens: -80, hA: 20, hB: 20, k: 4 / 3 };
  const dKm = R.distanciaKm(a, b), modelo = obtenerModelo('espacio-libre'), resModelo = modelo.calcular({ dKm, fMHz: 5800, perfil: p.puntos, hA: 20, hB: 20 });
  const an = R.analizarPerfil({ perfil: p.puntos, hA: 20, hB: 20, fMHz: 5800, k: 4 / 3 });
  const c = { e, a, b, dKm, modelo, resModelo, pres: R.presupuesto({ ptxDbm: 20, gtx: 30, grx: 30, ltx: 1, lrx: 1, perdidaTrayecto: resModelo.perdida, sensibilidad: -80 }), an, dif: M.difraccionMultiobstaculo(an, 5800), perfil: { ...p, avisos: [], faltan: 0 } };
  c.pasos = construirPasos(c, f);
  const pdf = Buffer.from(generarPDF(c, { fecha: new Date(2026, 11, 9) })).toString('latin1');
  comprobar('Sin repetidor: PDF de una lámina, KML y DXF como siempre', /\/Count 1/.test(pdf) && generarKML(c).includes('Línea de visión A–B') && generarDXFPerfil(c, 10).includes('\n8\nTERRENO\n'));
}

console.log(`\n${mal ? `${mal} FALLOS de ${ok + mal}` : `Todas las pruebas de la difracción y de las exportaciones con R superadas (${ok})`}`);
process.exit(mal ? 1 : 0);
