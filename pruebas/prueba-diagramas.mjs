// Pruebas de los diagramas de radiación (versión 1.5.2): node pruebas/prueba-diagramas.mjs
// Lectores (MSI/Planet, .ant, NSMA .adf, CSV), convenios de ángulos, diagramas de norma
// (UIT-R F.1245-3, F.699-9, F.1336-5 y clases ETSI EN 302 217-4 V2.2.1), geometría de
// apuntamiento, interpolación de Gil et al., acoplamiento con polarización cruzada (F.699-9
// rec. 7.1), compartir en enlaces y comportamiento sin diagrama.
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as D from '../js/diagramas.js';
import * as N from '../js/diagramas-norma.js';
import * as A from '../js/apuntamiento.js';

let fallos = 0, n = 0;
const ok = (nombre, c, extra = '') => { n++; if (!c) fallos++; console.log(`${c ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const cerca = (a, b, t = 1e-9) => Math.abs(a - b) <= t;
const log10 = Math.log10;

// Diagrama analítico de prueba (relativo, dB): H(φ) y V(α) distintos y asimétricos
const relH = (a) => Math.max(-40, -12 * (a / 20) ** 2) - (a > 0 ? 0.01 * a : 0);
const relV = (a) => Math.max(-45, -12 * ((a + 3) / 9) ** 2);
const env = (a) => { let x = ((a + 180) % 360 + 360) % 360 - 180; return x === -180 ? 180 : x; };

// ---------- MSI ----------
{
  const l = ['NAME PRUEBA-MSI', 'MAKE Fabricante', 'FREQUENCY 5800', 'GAIN 27.85', 'POLARIZATION VERTICAL', 'HORIZONTAL 360'];
  for (let j = 0; j < 360; j++) l.push(`${j}.0 ${(-relH(env(j))).toFixed(3)}`);
  l.push('VERTICAL 360');
  for (let i = 0; i < 360; i++) l.push(`${i}.0 ${(-relV(env(-i))).toFixed(3)}`);   // 90 = suelo → α = −90
  const d = D.leerDiagrama(l.join('\r\n'), 'prueba.msi');
  const c = D.cortesParaFrecuencia(d, 5800);
  ok('MSI: formato, nombre y GAIN sin unidad en dBd (+2,15 dB)', d.formato === 'msi' && d.nombre === 'PRUEBA-MSI' && cerca(d.gmax, 30) && d.avisos.some((a) => /dBd/.test(a)));
  const errH = Math.max(...[-170, -91, -30, -7, 0, 3, 45, 135, 179].map((a) => Math.abs(D.valorCorte(c.cortes.H.co, a) - relH(a))));
  const errV = Math.max(...[-90, -60, -3, 0, 12, 89, 150, -150].map((a) => Math.abs(D.valorCorte(c.cortes.V.co, a) - relV(a))));
  ok('MSI: corte H (0° = eje, horario) y V (90° = suelo) en los ángulos medidos', errH < 6e-4 && errV < 6e-4, `${errH.toExponential(1)} ${errV.toExponential(1)}`);
  ok('MSI: «GAIN 21 dBi» se toma en dBi', cerca(D.leerMSI('NAME X\nGAIN 21 dBi\nHORIZONTAL 2\n0 0\n180 20\n').gmax, 21));
  ok('MSI: frecuencia en GHz y en intervalo', D.leerMSI('NAME X\nFREQUENCY 5.8 GHz\nHORIZONTAL 2\n0 0\n180 20\n').frecuencias[0].fMHz === 5800 && D.leerMSI('NAME X\nFREQUENCY 5725-5875\nHORIZONTAL 2\n0 0\n180 20\n').banda[1] === 5875);
}

// ---------- Radio Mobile .ant ----------
{
  const v = [];
  for (let j = 0; j < 360; j++) v.push(relH(env(j)).toFixed(3));
  for (let i = 0; i < 360; i++) v.push(relV(env(90 - i)).toFixed(3));        // línea 361 = cénit, 451 = eje
  const d = D.leerDiagrama(v.join('\n'), 'prueba.ant');
  const c = D.cortesParaFrecuencia(d, 5800);
  const err = Math.max(...[-120, -3, 0, 7, 90, 180].map((a) => Math.abs(D.valorCorte(c.cortes.H.co, a) - relH(a))), ...[-90, -3, 0, 45, 90, 179].map((a) => Math.abs(D.valorCorte(c.cortes.V.co, a) - relV(a))));
  ok('.ant: 720 valores, línea 451 = eje, cénit en la 361, ganancia de «Datos»', d.formato === 'ant' && d.gmax === null && err < 6e-4 && d.avisos.some((a) => /Datos/.test(a)));
  ok('.ant: con 360 valores se usa el horizontal como vertical', D.leerANT(v.slice(0, 360).join('\n')).avisos.some((a) => /360/.test(a)));
  ok('.ant: número de valores incorrecto → error', (() => { try { D.leerANT(v.slice(0, 500).join('\n')); return false; } catch { return true; } })());
  const g = D.gananciaHacia(d, 5800, 25, { phi: 0, theta: 0, psi: 0 });
  ok('.ant: en el eje, ganancia de «Datos» + corte vertical en 0° (H = 0 dB)', cerca(g.co, 25 + relV(0), 1e-3));
}

// ---------- NSMA (ejemplo del anexo C de la norma, con ELTILT 4°) ----------
const ejemplo = fileURLToPath(new URL('../../verificacion/datos-diagramas/nsma_wg16_99_050_anexo_c.adf', import.meta.url));
if (fs.existsSync(ejemplo)) {
  const d = D.leerDiagrama(fs.readFileSync(ejemplo, 'utf8'), 'ejemplo.adf');
  const c = D.cortesParaFrecuencia(d, 851, 'V');
  const maxV = c.cortes.V.co.reduce((p, q) => (q[1] > p[1] ? q : p));
  ok('NSMA (anexo C): fabricante, modelo, MDGAIN 16,8 dBi, banda 806–896 MHz, ELTILT 4°', d.formato === 'adf' && d.fabricante === 'ABC Antenna Company' && d.modelo === '800A-065-25-4N' && d.gmax === 16.8 && d.banda[0] === 806 && d.inclinacionElectrica === 4);
  ok('NSMA (anexo C): máximo del corte EL en −4° (elevación positiva hacia arriba)', maxV[0] === -4 && maxV[1] === 0);
  ok('NSMA (anexo C): 180 puntos EL y 179 AZ (el ejemplo omite −6° del AZ)', c.cortes.V.co.length === 180 && c.cortes.H.co.length === 179);
  ok('NSMA: fuera de banda → aviso', D.cortesParaFrecuencia(d, 960).avisos.some((a) => /fuera de la banda/.test(a)));
} else console.log('AVISO NSMA: el ejemplo del anexo C está en el kit de desarrollo (verificacion/datos-diagramas); se omiten sus 4 comprobaciones');
{
  // Archivo con dos frecuencias, copolar y contrapolar, envolvente 0…180° (simétrica) y datos en dBi
  const bloque = (f, g) => [`PATFRE:,${f}`, 'NUMCUT:,4',
    ...['H/H', 'H/V'].flatMap((p) => ['PATCUT:,H', `POLARI:,${p}`, 'NUPOIN:,181', 'FSTLST:,0,180', ...Array.from({ length: 181 }, (_, a) => `${a},${(g + relH(a) - (p === 'H/V' ? 30 : 0)).toFixed(3)}`)]),
    ...['H/H', 'H/V'].flatMap((p) => ['PATCUT:,V', `POLARI:,${p}`, 'NUPOIN:,181', 'FSTLST:,0,180', ...Array.from({ length: 181 }, (_, a) => `${a},${(g + relV(a) - (p === 'H/V' ? 30 : 0)).toFixed(3)}`)])];
  const t = ['REVNUM:,TIA/EIA-804-B', 'ANTMAN:,Prueba', 'MODNUM:,P-2', 'LOWFRQ:,10700', 'HGHFRQ:,11700', 'GUNITS:,DBI/DBI', 'LWGAIN:,38.0', 'MDGAIN:,38.5', 'HGGAIN:,39.0', 'PATTYP:,envelope', 'NOFREQ:,2', ...bloque(10700, 38), ...bloque(11700, 39), 'ENDFIL:,EOF'].join('\n');
  const d = D.leerDiagrama(t, 'p.adf');
  const c = D.cortesParaFrecuencia(d, 11600, 'H');
  ok('NSMA: cortes de la frecuencia más próxima y ganancia de la ficha a la frecuencia del enlace', c.fMHz === 11700 && cerca(D.cortesParaFrecuencia(d, 11200, 'H').gmax, 38.5) && cerca(c.gmax, 38.9) && cerca(D.cortesParaFrecuencia(d, 10500, 'H').gmax, 38));
  ok('NSMA: envolvente 0…180° completada por simetría y datos DBI pasados a relativos', cerca(D.valorCorte(c.cortes.H.co, -25), relH(25), 6e-4) && cerca(D.valorCorte(c.cortes.H.co, 25), relH(25), 6e-4));
  ok('NSMA: corte contrapolar H/V (30 dB por debajo)', cerca(D.valorCorte(c.cortes.H.x, 0), -30, 6e-4));
  ok('NSMA: pedir V/V sin datos V/V → usa H/H con aviso', D.cortesParaFrecuencia(d, 11600, 'V').avisos.some((a) => /H\/H/.test(a)));
}

// ---------- CSV propio ----------
{
  const t = ['# diagrama de prueba', 'NOMBRE;Parábola 0,6 m', 'GANANCIA;30,5', 'FRECUENCIA;5800', 'CORTE;H', '-180;-40', '0;0', '10;-3,5', '180;-40', 'CORTE;V', '-180;-42', '0;0', '5;-3', '180;-42', 'POLARIZACION;X', '-180;-60', '0;-28', '180;-60'].join('\n');
  const d = D.leerDiagrama(t, 'p.csv');
  const c = D.cortesParaFrecuencia(d, 5800);
  ok('CSV: cabeceras, coma decimal, dos cortes y contrapolar', d.formato === 'csv' && d.gmax === 30.5 && cerca(D.valorCorte(c.cortes.H.co, 5), -1.75) && cerca(D.valorCorte(c.cortes.V.co, 2.5), -1.5) && cerca(D.valorCorte(c.cortes.V.x, 0), -28));
  const d2 = D.leerDiagrama('ángulo,dB\n0,0\n90,15\n180,30\n-90,15\n', 'q.csv');
  ok('CSV: con «,» y valores positivos = atenuación; un solo corte → también vertical', cerca(D.valorCorte(D.cortesParaFrecuencia(d2, 1000).cortes.V.co, 45), -7.5) && d2.avisos.length === 2);
}

// ---------- Interpolación de Gil et al. ----------
{
  ok('Gil: sobre el corte horizontal (V = 0 dB) devuelve H; sobre el vertical, V', cerca(D.interpolarGil(-7.3, 0), -7.3) && cerca(D.interpolarGil(0, -11.1), -11.1) && D.interpolarGil(0, 0) === 0);
  let dentro = true;
  for (let i = 0; i < 2000; i++) { const h = -40 * Math.random(), v = -40 * Math.random(), g = D.interpolarGil(h, v); if (g < Math.min(h, v) - 1e-12 || g > Math.max(h, v) + 1e-12) dentro = false; }
  ok('Gil: el resultado queda entre los dos cortes (2000 casos)', dentro);
}

// ---------- Diagramas de norma ----------
{
  const dl = N.dlDesdeGanancia(38), g1 = 2 + 15 * log10(dl);
  ok('F.699-9 rec. 3 y 4: D/λ y ganancia', cerca(N.gananciaDesdeDl(dl), 38) && cerca(N.dlDesdeHaz(2), 35) && cerca(N.gananciaDesdeHaz(1), 44.5));
  const pm = (20 / dl) * Math.sqrt(38 - g1);
  ok('F.1245-3 y F.699-9: lóbulo principal continuo con G1 en φm', cerca(N.f1245(pm - 1e-9, { gmax: 38, dl, fGHz: 7 }), g1, 1e-6) && cerca(N.f699(pm - 1e-9, { gmax: 38, dl, fGHz: 7 }), g1, 1e-6));
  ok('F.1245-3: media 3 dB por debajo de la F.699-9 en los lóbulos lejanos (nota 1)', cerca(N.f699(20, { gmax: 50, dl: N.dlDesdeGanancia(50), fGHz: 7 }) - N.f1245(20, { gmax: 50, dl: N.dlDesdeGanancia(50), fGHz: 7 }), 3) && N.f1245(100, { gmax: 50, dl: 1000, fGHz: 7 }) === -13);
  ok('F.1245-3 y F.699-9: tramos de 70–86 GHz y más allá (−23/−20 dBi detrás, hasta 120°)', N.f1245(130, { gmax: 50, dl: 200, fGHz: 80 }) === -23 && N.f699(130, { gmax: 50, dl: 200, fGHz: 150 }) === -20 && cerca(N.f699(100, { gmax: 50, dl: 200, fGHz: 80 }), 32 - 50));
  ok('F.699-9 rec. 2.3 (< 1 GHz): −2 − 5 log(D/λ) detrás', cerca(N.f699(170, { gmax: 15, dl: 2, fGHz: 0.4 }), -2 - 5 * log10(2)));
  ok('F.1245-3: semihaz a −3 dB = √1200/(D/λ)', cerca(N.f1245(N.semiHazDesdeDl(dl), { gmax: 38, dl, fGHz: 7 }), 35, 1e-9));
  const t3 = N.haz3Omni(10);
  ok('F.1336-5 omni: θ3 de la ec. (1b) y −3 dB en θ3/2', cerca(t3, 107.6 * 10 ** -1) && cerca(N.f1336Omni(t3 / 2, { g0: 10, theta3: t3, k: 0 }), 7) && cerca(N.f1336Omni(t3 / 2, { g0: 10, theta3: t3, k: 0, tipo: 'medio' }), 7));
  ok('F.1336-5 omni: inclinación eléctrica (ec. 1e): máximo en −β', cerca(N.elevacionInclinada(-4, 4), 0) && cerca(N.elevacionInclinada(90, 4), 90) && cerca(N.elevacionInclinada(-90, 4), -90));
  const s = { g0: 17, phi3: 65, theta3: N.haz3Sector(17, 65) };
  ok('F.1336-5 rec. 3.1: G0 en el eje, −3 dB en φ3/2 y en θ3/2, Ghr continua en xh = 0,5', cerca(N.f1336Sector31(0, 0, s), 17) && cerca(N.f1336Sector31(32.5, 0, s), 14) && cerca(N.f1336Sector31(0, s.theta3 / 2, s), 14) && cerca(N.f1336Sector31(32.5 + 1e-9, 0, s), 14, 1e-6));
  const s2 = { g0: 20, phi3: 90, theta3: 5 };
  ok('F.1336-5 rec. 3.2: G0 en el eje, −3 dB en φ3/2 y θ3/2', cerca(N.f1336Sector32(0, 0, s2), 20) && cerca(N.f1336Sector32(45, 0, s2), 17, 1e-9) && cerca(N.f1336Sector32(0, 2.5, s2), 17, 1e-9));
  ok('F.1336-5 rec. 4.1: baja ganancia (G0 − 14 entre 1,08 φ3 y φ1; −8 dBi detrás)', cerca(N.f1336Baja(1.5 * N.haz3BajaGanancia(15), { g0: 15 }), 1) && N.f1336Baja(170, { g0: 15 }) === -8);
}

// ---------- ETSI EN 302 217-4 ----------
{
  let bien = true, nclases = 0;
  for (const r of N.ETSI_RANGOS) for (const [k, c] of Object.entries(r.clases)) {
    nclases++;
    for (const pts of [c.co, c.coH, c.coV, c.x].filter(Boolean)) {
      if (pts[pts.length - 1][0] !== 180 || pts[0][0] < 5) bien = false;
      for (let i = 1; i < pts.length; i++) if (pts[i][0] < pts[i - 1][0]) bien = false;
      for (const [a, g] of pts) { const e = N.envolvente(pts, a); if (!(cerca(e, g) || pts.some(([a2, g2]) => a2 === a && cerca(e, g2)))) bien = false; }
    }
  }
  ok(`ETSI: ${nclases} clases en 10 márgenes de frecuencia, ángulos crecientes de ≥ 5° a 180°`, bien && nclases === 38);
  ok('ETSI: valores de muestra (fig. 14 clase 4, fig. 30 clase 3B H/V, fig. 38 en 88,75°, escalón de la fig. 11)',
    N.envolvente(N.rangoEtsi(7).clases[4].co, 85) === -24 && N.envolvente(N.rangoEtsi(40).clases['3B'].coH, 10) === 11 && N.envolvente(N.rangoEtsi(40).clases['3B'].coV, 10) === 9
    && N.envolvente(N.rangoEtsi(80).clases[2].co, 88.75) === -7 && N.envolvente(N.rangoEtsi(7).clases[1].co, 169.999) < -7.99 && N.envolvente(N.rangoEtsi(7).clases[1].co, 170) === -6);
  ok('ETSI: sin definir por debajo del primer ángulo y huecos de frecuencia (86–92 GHz)', N.envolvente(N.rangoEtsi(7).clases[2].co, 4) === null && N.rangoEtsi(90) === null && N.xpdEtsi(7) === 27 && N.xpdEtsi(80) === 25 && N.xpdEtsi(60) === null);
  const dl = N.dlDesdeGanancia(38);
  const e0 = N.etsi(0, { gmax: 38, dl, fGHz: 7, clase: 3 }), e30 = N.etsi(30, { gmax: 38, dl, fGHz: 7, clase: 3 });
  ok('ETSI: Gmax en el eje, XPD 27 dB, envolvente a 30° (clase 3, 3–14 GHz)', e0.co === 38 && e0.x === 11 && cerca(e30.co, 8 + (-13 * 10) / 50) && cerca(e30.x, -5.5));
}

// ---------- Geometría de apuntamiento ----------
{
  let maxS = 0, maxAp = 0;
  for (let i = 0; i < 500; i++) {
    const hA = 2000 * Math.random(), hB = 2000 * Math.random(), d = 0.5 + 99.5 * Math.random(), k = [4 / 3, 1, 2 / 3, 1.5][i % 4];
    const s = A.elevacionAparente(hA, hB, d, k) + A.elevacionAparente(hB, hA, d, k) + (d / (k * 6371)) * (180 / Math.PI);
    maxS = Math.max(maxS, Math.abs(s));
    const el = A.elevacionAparente(hA, hB, d, k);
    if (Math.abs(el) < 5) maxAp = Math.max(maxAp, Math.abs(el - A.elevacionAproximada(hA, hB, d, k)));
  }
  ok('Elevaciones: θAB + θBA = −d/(kR) (identidad de la esfera), 500 casos', maxS < 1e-9, maxS.toExponential(1));
  ok('Elevaciones: la aproximación Δh/d − d/(2kR) difiere < 0,02° con elevaciones de menos de 5°', maxAp < 0.02, maxAp.toFixed(4));
  let maxPsi = 0, maxAuto = 0;
  for (let i = 0; i < 500; i++) {
    const az0 = 360 * Math.random(), el0 = -30 + 60 * Math.random(), azT = 360 * Math.random(), elT = -60 + 120 * Math.random();
    const dir = A.direccionEnAntena(azT, elT, az0, el0);
    const u = A.vectorENU(azT, elT), b = A.vectorENU(az0, el0);
    const psi = Math.acos(Math.max(-1, Math.min(1, u[0] * b[0] + u[1] * b[1] + u[2] * b[2]))) * 180 / Math.PI;
    maxPsi = Math.max(maxPsi, Math.abs(psi - dir.psi), Math.abs(Math.cos(dir.psi * Math.PI / 180) - Math.cos(dir.phi * Math.PI / 180) * Math.cos(dir.theta * Math.PI / 180)));
    maxAuto = Math.max(maxAuto, A.direccionEnAntena(az0, el0, az0, el0).psi);
  }
  ok('Marco de la antena: ψ = ángulo entre vectores y cos ψ = cos φ′·cos θ′ (500 casos)', maxPsi < 1e-9, maxPsi.toExponential(1));
  ok('Apuntada al otro extremo: ψ = 0', maxAuto < 1e-12);
  const dA = A.direccionEnAntena(90, 0, 90, 5), dR = A.direccionEnAntena(95, 0, 90, 0);
  ok('Inclinación mecánica: con la antena 5° arriba el objetivo en el horizonte queda a θ′ = −5°; 5° a la derecha → φ′ = +5°', cerca(dA.theta, -5, 1e-9) && cerca(dA.phi, 0, 1e-9) && cerca(dR.phi, 5, 1e-9));
  const g = A.geometriaEnlace({ lat: 39.96, lon: -4.83, cota: 371, h: 30 }, { lat: 40.04, lon: -4.71, cota: 900, h: 10 }, 4 / 3);
  ok('Enlace A–B apuntado: ψ = 0 en los dos extremos y elevaciones de signo opuesto', g.dirA.psi < 1e-12 && g.dirB.psi < 1e-12 && g.elAB > 0 && g.elBA < 0);
  const gm = A.geometriaEnlace({ lat: 39.96, lon: -4.83, cota: 371, h: 30 }, { lat: 40.04, lon: -4.71, cota: 900, h: 10 }, 4 / 3, { modo: 'manual', az: g.azAB + 2, el: g.elAB });
  ok('Apuntamiento manual 2° desviado en acimut: ψA ≈ 2°', cerca(gm.dirA.psi, 2, 0.02));
  ok('Campo lejano 2D²/λ (1,2 m a 18 GHz ≈ 173 m)', cerca(A.campoLejanoM(1.2, 18000), 172.9, 0.1));
}

// ---------- Acoplamiento, ganancia sin diagrama y compartir ----------
{
  ok('F.699-9 anexo 2: ejemplo copolar −9,8 dBi (ec. 2)', cerca(D.sumaGanancias({ co: 10, x: -2 }, { co: -20, x: -21.6 }, false), -9.81, 0.01));
  ok('F.699-9 rec. 7.1 (polarización cruzada): 10·log(10^((10−21,6)/10) + 10^((−2−20)/10)) = −11,22 dBi', cerca(D.sumaGanancias({ co: 10, x: -2 }, { co: -20, x: -21.6 }, true), -11.2210, 1e-3));
  ok('B girada 90° con XPD 27 dB en los dos extremos: pérdida ≈ 24 dB', cerca(D.sumaGanancias({ co: 30, x: 3 }, { co: 30, x: 3 }, false) - D.sumaGanancias({ co: 30, x: 3 }, { co: 30, x: 3 }, true), 23.99, 0.01));
  const g = D.gananciaHacia(null, 5800, 27.3, { phi: 40, theta: -10, psi: 41 });
  ok('Sin diagrama: la ganancia es la de «Datos» en cualquier dirección (como hasta ahora)', g.co === 27.3 && g.x === 27.3 - 27);
  const dn = D.crearDiagramaNorma({ norma: 'ETSI', clase: '3B', tipo: undefined, xpd: 30, beta: 0 });
  const vuelta = D.desdeEnlace(JSON.parse(JSON.stringify(D.paraEnlace(dn))));
  ok('Compartir: un diagrama de norma va y vuelve igual; uno de archivo no viaja', JSON.stringify(vuelta) === JSON.stringify(dn) && D.paraEnlace({ origen: 'archivo' }) === null && JSON.stringify(D.paraEnlace(D.crearDiagramaNorma({}))) === '{"n":"F.1245"}');
  ok('Normalizar lo guardado: norma reconstruida; objetos inválidos → null', D.normalizarDiagrama(JSON.parse(JSON.stringify(dn))).norma === 'ETSI' && D.normalizarDiagrama({ v: 2 }) === null && D.normalizarDiagrama(null) === null);
  const gn = D.gananciaHacia(D.crearDiagramaNorma({}), 7000, 38, { phi: 0, theta: 0, psi: 0 });
  ok('Diagrama de norma: en el eje, Gmax; X = Gmax − XPD', gn.co === 38 && gn.x === 11);
  const cd = D.cortesDibujo(D.crearDiagramaNorma({ norma: 'F.1336-sector', phi3: 90 }), 3500, 17, 'V', 5);
  ok('Cortes para dibujar: 72 puntos por corte, máximo en 0°', cd.H.length === 72 && cd.H.find((p) => p[0] === 0)[1] === 17 && cd.V.find((p) => p[0] === 0)[1] === 17);
}

// ---------- 1.5.3: diagrama «fijo» de los enlaces compartidos y Tierra plana ----------
{
  const d = D.leerDiagrama('GANANCIA;30\nCORTE;H\n0;0\n10;-20\n180;-40\n', 'x.csv');
  const g = D.gananciaHacia(d, 5800, 0, { phi: 3, theta: 1, psi: 3.16 }, 'V', 27);
  const o = JSON.parse(JSON.stringify(D.compartible(d, g)));
  const fj = D.desdeCompartido(o);
  const g2 = D.gananciaHacia(fj, 5800, 99, { phi: 90, theta: -40, psi: 90 }, 'H', 10);
  ok('Compartir un archivo: viaja la ganancia hacia el otro extremo y da la misma en cualquier dirección', fj.origen === 'fijo' && cerca(g2.co, g.co, 1e-6) && cerca(g2.x, g.x, 1e-6) && g2.gmax === g2.co && D.normalizarDiagrama(JSON.parse(JSON.stringify(fj))).co === fj.co);
  ok('Compartir una norma: igual que paraEnlace', JSON.stringify(D.compartible(D.crearDiagramaNorma({ norma: 'F.699' }), null)) === '{"n":"F.699"}' && D.desdeCompartido({ n: 'F.699' }).norma === 'F.699');
  ok('k = ∞ (Tierra plana): elevación = atan(Δh/d)', cerca(A.elevacionAparente(100, 1100, 10, Infinity), Math.atan(0.1) * 180 / Math.PI, 1e-12) && cerca(A.elevacionAproximada(100, 1100, 10, Infinity), 0.1 * 180 / Math.PI, 1e-12));
}

// ---------- Versión 1.5.6: ancho del haz a −3 dB en el plano horizontal ----------
{
  // F.1245-3, lóbulo principal G = Gmax − 2,5·10⁻³·(D·φ/λ)² → −3 dB en φ = √(3/2,5·10⁻³)/(D/λ) = √1200/(D/λ)
  const f1 = D.crearDiagramaNorma({ norma: 'F.1245', xpd: 27 });
  const h1 = D.semihazH(f1, 5800, 30, 'V', 27), e1 = Math.sqrt(1200) / N.dlDesdeGanancia(30);
  ok('Haz −3 dB, F.1245-3 con 30 dBi (D/λ de la ganancia): √1200/(D/λ) a cada lado', h1 && cerca(h1.der, e1, 1e-9) && cerca(h1.izq, e1, 1e-9), `${h1?.der} / ${e1}`);
  const f2 = D.crearDiagramaNorma({ norma: 'F.1245', fuenteDl: 'diametro', D: 1.2, xpd: 27 });
  const dl2 = 1.2 / (299792458 / 18e9), h2 = D.semihazH(f2, 18000, 44, 'V', 27);
  ok('Haz −3 dB, F.1245-3 con un diámetro de 1,2 m a 18 GHz (D/λ = 72,05)', h2 && cerca(h2.der, Math.sqrt(1200) / dl2, 1e-9), `${h2?.der} / ${Math.sqrt(1200) / dl2}`);
  const ar = D.leerDiagrama('GANANCIA;20\nCORTE;H\n-180;-40\n-6;-9\n0;0\n4;-6\n180;-40\n', 'h.csv');
  const h3 = D.semihazH(ar, 5800, 20, 'V', 27);
  ok('Haz −3 dB de un archivo CSV asimétrico (interpolación lineal en dB): 2° a la derecha y 2° a la izquierda', h3 && cerca(h3.der, 2, 1e-9) && cerca(h3.izq, 2, 1e-9), JSON.stringify(h3));
  ok('Sin diagrama, con ganancia fija u omnidireccional en el plano horizontal: sin haz', D.semihazH(null, 5800, 30) === null && D.semihazH(D.desdeCompartido({ f: [30, 3] }), 5800, 30) === null
    && D.semihazH(D.crearDiagramaNorma({ norma: 'F.1336-omni', xpd: 27 }), 2400, 10, 'V', 27) === null);
}

console.log(`\n${fallos ? `${fallos} FALLOS de ${n}` : `Todas las pruebas de diagramas superadas (${n})`}`);
process.exit(fallos ? 1 : 0);
