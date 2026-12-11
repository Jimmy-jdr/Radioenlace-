/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// diagramas.js — Diagramas de radiación de las antenas (versión 1.5.2). Sin DOM.
// Lectores de archivos de fabricante y modelo interno normalizado:
//   · MSI/Planet (.msi, .pln): GAIN (dBd si no se indica unidad), HORIZONTAL y VERTICAL con
//     atenuación positiva; horizontal 0° = eje, sentido horario visto desde arriba; vertical
//     0° = eje hacia el horizonte, 90° = hacia el suelo, 270° = hacia el cielo.
//   · Radio Mobile (.ant): 720 valores relativos (dB); 360 del plano horizontal desde el eje en
//     sentido horario y 360 del vertical desde el cénit (línea 361) bajando por delante (eje en la
//     línea 451), nadir (541) y detrás (631). La ganancia máxima no está en el archivo.
//   · NSMA WG16.99.050 / TIA-804-B (.adf): GUNITS, LW/MD/HGGAIN, PATFRE, PATCUT (H, V, AZ, EL),
//     POLARI (H/H, V/V copolares; H/V, V/H contrapolares), FSTLST y datos «ángulo,valor».
//     Elevación positiva hacia arriba (en el ejemplo de la norma, con ELTILT 4°, el máximo está en −4°).
//   · CSV/TXT propio «ángulo;dB» (ver LEEME § 17).
// Modelo interno: ganancia máxima (dBi) y cortes H y V, copolar y contrapolar, en dB relativos
// al máximo (≤ 0). Ángulos: corte H = acimut en el marco de la antena (+ a la derecha);
// corte V = ángulo en el plano vertical del eje: 0° eje, +90° cénit, ±180° detrás, −90° nadir.
// Ganancia en una dirección: interpolación ponderada de los dos cortes (Gil et al., 2001);
// diagramas de norma: ángulo fuera de eje real (o acimut y elevación en la F.1336).
// Acoplamiento A–B con polarización cruzada: UIT-R F.699-9, rec. 7.1 (ecs. 1 y 2 del anexo 2).
// =====================================================================
import {
  DBD_A_DBI, XPD_DEFECTO, f1245, f699, f1336Omni, f1336Sector31, f1336Sector32, f1336Baja, etsi,
  dlDesdeGanancia, dlDesdeHaz, haz3Omni, haz3Sector, rangoEtsi, elevacionInclinada, semiHazDesdeDl,
} from './diagramas-norma.js';

const log10 = Math.log10;
export const FORMATOS = { msi: 'MSI/Planet', ant: 'Radio Mobile (.ant)', adf: 'NSMA WG16.99.050 / TIA-804-B', csv: 'CSV/TXT (ángulo;dB)' };

// ---------- utilidades ----------
const envolver = (a) => { let x = ((a + 180) % 360 + 360) % 360 - 180; if (x === -180) x = 180; return x; };
function numero(t) {
  if (t == null) return NaN;
  const s = String(t).trim().replace(/\s+/g, '').replace(/^\+/, '');
  if (!/^[-+]?\d*([.,]\d+)?([eE][-+]?\d+)?$/.test(s) || s === '' || s === '-') return NaN;
  return parseFloat(s.replace(',', '.'));
}
function lineas(texto) { return String(texto).replace(/^﻿/, '').split(/\r\n|\r|\n/); }

// Ordena y limpia un corte: [[ángulo, dB]] con ángulos en (−180, 180], sin repetidos
function ordenarCorte(pts) {
  const m = new Map();
  for (const [a, v] of pts) if (Number.isFinite(a) && Number.isFinite(v)) m.set(envolver(a), v);
  return [...m.entries()].sort((p, q) => p[0] - q[0]);
}

// Completa un corte que solo cubre 0…180° (envolventes simétricas) por simetría
function completarSimetrico(pts) {
  if (!pts.length) return pts;
  const min = pts[0][0], max = pts[pts.length - 1][0];
  if (min >= -0.001 && max >= 179 && max - min < 359) {
    const espejo = pts.filter(([a]) => a > 0 && a < 180).map(([a, v]) => [-a, v]);
    return ordenarCorte([...pts, ...espejo]);
  }
  return pts;
}

// Valor de un corte en un ángulo: recta entre muestras, circular (de 180° a −180° pasando por detrás)
export function valorCorte(pts, ang) {
  const n = pts.length;
  if (!n) return NaN;
  if (n === 1) return pts[0][1];
  const a = envolver(ang);
  let i = 0, j = n - 1;
  if (a <= pts[0][0] || a >= pts[n - 1][0]) {        // tramo que cruza ±180°
    const [a0, v0] = pts[n - 1], [a1, v1] = pts[0];
    const ancho = a1 + 360 - a0;
    if (ancho <= 0) return v0;
    const t = ((a >= a0 ? a : a + 360) - a0) / ancho;
    return v0 + (v1 - v0) * t;
  }
  while (j - i > 1) { const m = (i + j) >> 1; if (pts[m][0] <= a) i = m; else j = m; }
  const [a0, v0] = pts[i], [a1, v1] = pts[j];
  return a1 === a0 ? v1 : v0 + ((v1 - v0) * (a - a0)) / (a1 - a0);
}

// Rango de ángulos cubierto por un corte (para avisos)
function cobertura(pts) { return pts.length ? pts[pts.length - 1][0] - pts[0][0] : 0; }

// ---------- Detección del formato ----------
export function detectarFormato(texto, nombre = '') {
  const ext = (nombre.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  const t = String(texto).slice(0, 4000);
  if (/^\s*(REVNUM|ANTMAN|PATCUT|GUNITS)\s*:/im.test(t)) return 'adf';
  if (/^\s*(HORIZONTAL|VERTICAL)\s+\d+/im.test(t) && /^\s*(NAME|GAIN|FREQUENCY|HORIZONTAL)\b/im.test(t)) return 'msi';
  if (ext === 'adf') return 'adf';
  if (ext === 'msi' || ext === 'pln') return 'msi';
  const nums = lineas(texto).map((l) => l.trim()).filter((l) => l !== '');
  if (ext === 'ant' || ((nums.length === 720 || nums.length === 360) && nums.every((l) => Number.isFinite(numero(l))))) return 'ant';
  return 'csv';
}

// ---------- Ganancia con unidades ----------
function leerGanancia(txt, porDefecto = 'dBd') {
  const s = String(txt || '');
  const m = s.match(/[-+]?\d+(?:[.,]\d+)?/);
  if (!m) return { valor: NaN };
  const v = numero(m[0]);
  const u = /dbi/i.test(s) ? 'dBi' : /dbd/i.test(s) ? 'dBd' : porDefecto;
  return { valor: u === 'dBd' ? v + DBD_A_DBI : v, unidad: u, explicita: /db[id]/i.test(s) };
}
function leerFrecuenciaMHz(txt) {
  const s = String(txt || '');
  const ns = (s.match(/\d+(?:[.,]\d+)?/g) || []).map(numero);
  if (!ns.length) return { f: null, banda: null };
  const escala = /ghz/i.test(s) ? 1000 : /khz/i.test(s) ? 1e-3 : 1;
  const vals = ns.map((x) => x * escala);
  return vals.length >= 2 ? { f: (vals[0] + vals[1]) / 2, banda: [Math.min(vals[0], vals[1]), Math.max(vals[0], vals[1])] } : { f: vals[0], banda: null };
}
function polDe(txt) {
  const s = String(txt || '').toUpperCase();
  if (/\bV(ERT|\b)|VERTICAL/.test(s)) return 'V';
  if (/\bH(OR|\b)|HORIZONTAL/.test(s)) return 'H';
  return null;
}

// ---------- MSI / Planet ----------
export function leerMSI(texto, nombre = '') {
  const L = lineas(texto), cab = {}, avisos = [];
  let modo = null, quedan = 0; const H = [], V = [];
  for (const raw of L) {
    const l = raw.trim();
    if (!l) continue;
    const kw = l.match(/^([A-Za-z_]+)\s*(.*)$/);
    if (quedan > 0) {
      const p = l.split(/[\s;\t]+/).filter(Boolean);
      const a = numero(p[0]), v = numero(p[1]);
      if (Number.isFinite(a) && Number.isFinite(v)) { (modo === 'H' ? H : V).push([a, v]); quedan--; continue; }
      quedan = 0;
    }
    if (kw) {
      const k = kw[1].toUpperCase(), resto = kw[2].trim();
      if (k === 'HORIZONTAL' || k === 'VERTICAL') { modo = k[0]; quedan = parseInt(resto, 10) || 0; continue; }
      cab[k] = resto;
    }
  }
  if (H.length < 2 && V.length < 2) throw new Error('El archivo MSI no tiene datos HORIZONTAL ni VERTICAL.');
  const g = leerGanancia(cab.GAIN);
  if (cab.GAIN && !g.explicita) avisos.push('La ganancia del archivo no indica la unidad: se toma en dBd, como establece el formato MSI (+2,15 dB para pasar a dBi).');
  const fr = leerFrecuenciaMHz(cab.FREQUENCY);
  if (H.some(([, v]) => v < 0) || V.some(([, v]) => v < 0)) avisos.push('Hay atenuaciones negativas en el archivo (el formato MSI las da positivas): se usan tal cual.');
  let cH = ordenarCorte(H.map(([a, v]) => [a, -v]));
  let cV = ordenarCorte(V.map(([a, v]) => [-a, -v]));       // 0° horizonte, 90° suelo → α = −ángulo
  if (!cH.length) { cH = cV.map(([a, v]) => [a, v]); avisos.push('Sin corte horizontal: se usa el vertical.'); }
  if (!cV.length) { cV = cH.map(([a, v]) => [a, v]); avisos.push('Sin corte vertical: se usa el horizontal (antena de simetría circular).'); }
  const tilt = numero((cab.ELECTRICAL_TILT || '').match(/[-+]?\d+(?:[.,]\d+)?/)?.[0]);
  return {
    v: 1, origen: 'archivo', formato: 'msi', archivo: nombre,
    nombre: cab.NAME || nombre, fabricante: cab.MAKE || '', modelo: cab.NAME || '',
    gmax: Number.isFinite(g.valor) ? g.valor : null, unidadOriginal: g.unidad || null,
    banda: fr.banda, pol: polDe(cab.POLARIZATION), inclinacionElectrica: Number.isFinite(tilt) ? tilt : null,
    frecuencias: [{ fMHz: fr.f, gmax: Number.isFinite(g.valor) ? g.valor : null, cortes: { H: { co: completarSimetrico(cH), x: null }, V: { co: completarSimetrico(cV), x: null } } }],
    avisos,
  };
}

// ---------- Radio Mobile (.ant) ----------
export function leerANT(texto, nombre = '') {
  const vals = lineas(texto).map((l) => l.trim()).filter((l) => l !== '').map(numero);
  if (vals.some((x) => !Number.isFinite(x))) throw new Error('El archivo .ant debe tener un número por línea.');
  const avisos = [];
  if (vals.length !== 720 && vals.length !== 360) throw new Error(`El archivo .ant debe tener 720 valores (tiene ${vals.length}).`);
  const H = vals.slice(0, 360).map((v, j) => [j, v]);
  let V;
  if (vals.length === 720) V = vals.slice(360).map((v, i) => [90 - i, v]);   // línea 361 = cénit, 451 = eje
  else { V = H.map(([a, v]) => [a, v]); avisos.push('El archivo solo tiene 360 valores: se usa el corte horizontal también como vertical.'); }
  if (vals.length === 720) {
    if (Math.abs(vals[0] - vals[450]) > 0.05) avisos.push(`El eje no coincide en los dos cortes (línea 1: ${vals[0]} dB; línea 451: ${vals[450]} dB).`);
    if (Math.abs(vals[180] - vals[630]) > 0.05) avisos.push(`La parte de atrás no coincide en los dos cortes (línea 181: ${vals[180]} dB; línea 631: ${vals[630]} dB).`);
  }
  const mx = Math.max(...vals);
  if (Math.abs(mx) > 0.05) avisos.push(`El máximo del archivo es ${mx.toFixed(2)} dB (no 0 dB): los valores se suman tal cual a la ganancia de «Datos».`);
  return {
    v: 1, origen: 'archivo', formato: 'ant', archivo: nombre, nombre: nombre.replace(/\.[^.]+$/, ''), fabricante: '', modelo: '',
    gmax: null, banda: null, pol: null, inclinacionElectrica: null,
    frecuencias: [{ fMHz: null, gmax: null, cortes: { H: { co: ordenarCorte(H), x: null }, V: { co: ordenarCorte(V), x: null } } }],
    avisos: [...avisos, 'El formato .ant no guarda la ganancia: se usa la ganancia de la antena en «Datos».'],
  };
}

// ---------- NSMA WG16.99.050 / TIA-804-B (.adf) ----------
export function leerADF(texto, nombre = '') {
  const cab = {}, bloques = [], avisos = [];
  let fr = null, cut = null;
  for (const raw of lineas(texto)) {
    const l = raw.replace(/!.*$/, '').trim();               // todo lo que sigue a «!» es comentario
    if (!l) continue;
    const m = l.match(/^([A-Za-z0-9]{6})\s*:\s*,?\s*(.*)$/);
    if (m) {
      const k = m[1].toUpperCase(), v = m[2].replace(/,\s*$/, '').trim();
      if (k === 'PATFRE') { fr = { fMHz: numero(v.split(',')[0]), cortes: [] }; bloques.push(fr); cut = null; continue; }
      if (k === 'PATCUT') { if (!fr) { fr = { fMHz: null, cortes: [] }; bloques.push(fr); } cut = { tipo: v.toUpperCase(), pol: null, pts: [] }; fr.cortes.push(cut); continue; }
      if (k === 'POLARI' && cut) { cut.pol = v.toUpperCase().replace(/\s+/g, ''); continue; }
      if ((k === 'NUPOIN' || k === 'FSTLST') && cut) { cut[k] = v; continue; }
      if (k === 'ENDFIL') break;
      if (!cut) cab[k] = v;
      continue;
    }
    if (cut) {
      const p = l.split(',').map((x) => x.trim());
      const a = numero(p[0]), val = numero(p[1]);
      if (Number.isFinite(a) && Number.isFinite(val)) cut.pts.push([a, val]);
    }
  }
  if (!bloques.length) throw new Error('El archivo NSMA no tiene cortes (PATCUT).');
  const [uG, uP] = String(cab.GUNITS || 'DBI/DBR').toUpperCase().split('/').map((s) => s.trim());
  const gEn = (txt) => { const v = numero(String(txt || '').split(',')[0]); return !Number.isFinite(v) ? null : (uG === 'DBD' ? v + DBD_A_DBI : v); };
  const gmid = gEn(cab.MDGAIN), glo = gEn(cab.LWGAIN), ghi = gEn(cab.HGGAIN);
  const flo = numero(cab.LOWFRQ), fhi = numero(cab.HGHFRQ);
  if (gmid == null) avisos.push('El archivo no trae MDGAIN: se usa la ganancia de «Datos».');
  if (!uP) avisos.push('GUNITS no indica la unidad de los datos: se suponen dB relativos (DBR).');
  const frecuencias = bloques.map((b) => {
    let g = gananciaBanda(b.fMHz, { flo, fhi, glo, gmid, ghi });
    if (g == null && uP === 'DBI') g = Math.max(...b.cortes.flatMap((c) => c.pts.map((q) => q[1])));
    const porTipo = { H: {}, V: {} };
    for (const c of b.cortes) {
      const t = /^(H|AZ)$/.test(c.tipo) ? 'H' : /^(V|EL)$/.test(c.tipo) ? 'V' : null;
      if (!t) { avisos.push(`Corte «${c.tipo}» (de coordenadas esféricas) no admitido: se omite.`); continue; }
      const pol = c.pol && /^[HV]\/[HV]$/.test(c.pol) ? c.pol : 'X/X';
      const rel = c.pts.map(([a, v]) => [a, uP === 'DBI' ? v - (g ?? 0) : uP === 'DBD' ? v + DBD_A_DBI - (g ?? 0) : uP === 'LIN' ? 20 * log10(Math.max(v, 1e-12)) : v]);
      porTipo[t][pol] = completarSimetrico(ordenarCorte(rel));
    }
    return { fMHz: b.fMHz, gmax: g, cortesPol: porTipo };
  });
  const tilt = numero(String(cab.ELTILT || '').split(',')[0]);
  return {
    v: 1, origen: 'archivo', formato: 'adf', archivo: nombre,
    nombre: [cab.ANTMAN, cab.MODNUM].filter(Boolean).join(' ') || nombre, fabricante: cab.ANTMAN || '', modelo: cab.MODNUM || '',
    gmax: gmid, banda: Number.isFinite(flo) && Number.isFinite(fhi) ? [flo, fhi] : null, pol: null,
    inclinacionElectrica: Number.isFinite(tilt) ? tilt : null, tipoPatron: (cab.PATTYP || '').toLowerCase(),
    gananciasBanda: { flo, fhi, glo, gmid, ghi }, frecuencias, avisos,
  };
}

// Ganancia a una frecuencia con los valores de banda de la ficha (recta entre baja, media y alta)
export function gananciaBanda(f, { flo, fhi, glo, gmid, ghi }) {
  if (gmid == null) return null;
  if (!Number.isFinite(f) || !Number.isFinite(flo) || !Number.isFinite(fhi) || glo == null || ghi == null) return gmid;
  const fm = (flo + fhi) / 2;
  if (f <= flo) return glo;
  if (f >= fhi) return ghi;
  return f <= fm ? glo + ((gmid - glo) * (f - flo)) / (fm - flo) : gmid + ((ghi - gmid) * (f - fm)) / (fhi - fm);
}

// ---------- CSV/TXT propio ----------
// Líneas de cabecera opcionales «CLAVE;valor»: NOMBRE, GANANCIA (dBi), FRECUENCIA (MHz), UNIDADES (dB | dBi),
// y para cada bloque CORTE (H | V) y POLARIZACION (CO | X). Datos: «ángulo;valor» (coma decimal admitida
// con «;» o tabulador). H: acimut (+ a la derecha). V: elevación (+ hacia arriba; ±180° = detrás).
export function leerCSV(texto, nombre = '') {
  const cab = {}, bloques = { H: { co: [], x: [] }, V: { co: [], x: [] } }, avisos = [];
  let corte = 'H', pol = 'co', hayCorte = false;
  for (const raw of lineas(texto)) {
    const l = raw.trim();
    if (!l || /^[#*]/.test(l)) continue;
    const sep = l.includes(';') ? ';' : l.includes('\t') ? '\t' : ',';
    const p = l.split(sep).map((x) => x.trim());
    const a = sep === ',' ? parseFloat(p[0]) : numero(p[0]);
    const v = sep === ',' ? parseFloat(p[1]) : numero(p[1]);
    if (p.length >= 2 && Number.isFinite(a) && Number.isFinite(v) && /^[-+]?[\d.,]+$/.test(p[0])) { bloques[corte][pol].push([a, v]); continue; }
    const k = p[0].toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const val = p.slice(1).join(sep).trim();
    if (k === 'CORTE') { corte = /^V/i.test(val) ? 'V' : 'H'; hayCorte = true; continue; }
    if (k === 'POLARIZACION') { pol = /^(X|CONTRA|CRUZ|CROSS)/i.test(val) ? 'x' : 'co'; continue; }
    cab[k] = val;
  }
  if (bloques.H.co.length < 2 && bloques.V.co.length < 2) throw new Error('No se han encontrado pares «ángulo;dB» en el archivo.');
  const gTxt = cab.GANANCIA ?? cab.GAIN;
  const gmax = gTxt != null ? leerGanancia(gTxt, 'dBi').valor : null;
  const enDBi = /dbi/i.test(cab.UNIDADES || '');
  const todos = [...bloques.H.co, ...bloques.V.co];
  const max = Math.max(...todos.map((q) => q[1]));
  const atenuacion = !enDBi && todos.every((q) => q[1] >= 0) && max > 0;
  if (atenuacion) avisos.push('Todos los valores son positivos: se interpretan como atenuación respecto al máximo.');
  const ref = enDBi ? (Number.isFinite(gmax) ? gmax : max) : 0;
  const conv = (pts) => ordenarCorte(pts.map(([a, v]) => [a, atenuacion ? -v : v - ref]));
  let H = conv(bloques.H.co), V = conv(bloques.V.co);
  if (!hayCorte || !V.length) { V = H.map((q) => q.slice()); avisos.push('Solo hay un corte: se usa también como vertical (antena de simetría circular).'); }
  if (!H.length) H = V.map((q) => q.slice());
  const xH = bloques.H.x.length ? conv(bloques.H.x) : null, xV = bloques.V.x.length ? conv(bloques.V.x) : null;
  const fr = leerFrecuenciaMHz(cab.FRECUENCIA ?? cab.FREQUENCY);
  return {
    v: 1, origen: 'archivo', formato: 'csv', archivo: nombre, nombre: cab.NOMBRE || nombre.replace(/\.[^.]+$/, ''), fabricante: '', modelo: '',
    gmax: Number.isFinite(gmax) ? gmax : (enDBi ? max : null), banda: fr.banda, pol: null, inclinacionElectrica: null,
    frecuencias: [{ fMHz: fr.f, gmax: Number.isFinite(gmax) ? gmax : (enDBi ? max : null), cortes: { H: { co: completarSimetrico(H), x: xH && completarSimetrico(xH) }, V: { co: completarSimetrico(V), x: xV && completarSimetrico(xV) } } }],
    avisos,
  };
}

// ---------- Lectura general ----------
export function leerDiagrama(texto, nombre = '') {
  const formato = detectarFormato(texto, nombre);
  const d = formato === 'msi' ? leerMSI(texto, nombre) : formato === 'ant' ? leerANT(texto, nombre) : formato === 'adf' ? leerADF(texto, nombre) : leerCSV(texto, nombre);
  for (const f of d.frecuencias) {
    const cs = f.cortes ? [f.cortes.H.co, f.cortes.V.co] : Object.values(f.cortesPol).flatMap((o) => Object.values(o));
    if (cs.some((c) => c && c.length && cobertura(c) < 179)) d.avisos.push('Algún corte no cubre media vuelta: fuera de lo medido se interpola entre los extremos.');
  }
  d.avisos = [...new Set(d.avisos)];
  return d;
}

// Cortes que se usan a la frecuencia f (la medida más próxima) y polarización pol ('H' | 'V')
export function cortesParaFrecuencia(d, fMHz, pol = 'V') {
  const avisos = [];
  const fs = d.frecuencias;
  let b = fs[0];
  for (const x of fs) if (Number.isFinite(x.fMHz) && Number.isFinite(fMHz) && Math.abs(x.fMHz - fMHz) < Math.abs((b.fMHz ?? Infinity) - fMHz)) b = x;
  if (Number.isFinite(fMHz)) {
    if (d.banda && (fMHz < d.banda[0] || fMHz > d.banda[1])) avisos.push(`La frecuencia (${fMHz} MHz) está fuera de la banda del archivo (${d.banda[0]}–${d.banda[1]} MHz).`);
    else if (!d.banda && Number.isFinite(b.fMHz) && Math.abs(b.fMHz - fMHz) / fMHz > 0.1) avisos.push(`El diagrama es de ${b.fMHz} MHz y el enlace de ${fMHz} MHz: puede no ser representativo.`);
  }
  const gmaxF = d.gananciasBanda && d.gananciasBanda.gmid != null && Number.isFinite(fMHz) ? gananciaBanda(fMHz, d.gananciasBanda) : b.gmax;
  if (b.cortes) return { fMHz: b.fMHz, gmax: b.gmax, cortes: b.cortes, avisos };
  const q = pol === 'H' ? 'H' : 'V', o = q === 'H' ? 'V' : 'H';
  const elige = (t) => {
    const P = b.cortesPol[t];
    const co = P[`${q}/${q}`] || P[`${o}/${o}`] || P['X/X'] || null;
    const usada = P[`${q}/${q}`] ? q : P[`${o}/${o}`] ? o : null;
    const x = usada ? P[`${usada}/${usada === 'H' ? 'V' : 'H'}`] || null : null;
    if (usada && usada !== q) avisos.push(`El corte ${t} no tiene datos ${q}/${q}: se usa ${usada}/${usada}.`);
    return { co, x };
  };
  const H = elige('H'), V = elige('V');
  if (!H.co && !V.co) throw new Error('El archivo no tiene cortes horizontal ni vertical copolares.');
  if (!H.co) { H.co = V.co; H.x = H.x || V.x; avisos.push('Sin corte horizontal: se usa el vertical.'); }
  if (!V.co) { V.co = H.co; V.x = V.x || H.x; avisos.push('Sin corte vertical: se usa el horizontal (antena de simetría circular).'); }
  return { fMHz: b.fMHz, gmax: gmaxF, cortes: { H, V }, avisos };
}

// Interpolación de Gil et al. (2001) entre los cortes horizontal y vertical:
// G = (GH·w1 + GV·w2)/(w1 + w2), w1 = v·(1 − h), w2 = h·(1 − v), con h y v los cortes en potencia (0…1)
export function interpolarGil(gh, gv) {
  const h = Math.min(1, 10 ** (gh / 10)), v = Math.min(1, 10 ** (gv / 10));
  const w1 = v * (1 - h), w2 = h * (1 - v);
  if (!(w1 + w2 > 0)) return Math.max(gh, gv);
  return (gh * w1 + gv * w2) / (w1 + w2);
}

// Ángulo del corte vertical para una dirección (φ', θ') del marco de la antena
export function anguloVertical(phi, theta) {
  if (Math.abs(phi) <= 90) return theta;
  return theta >= 0 ? 180 - theta : -180 - theta;
}

// ---------- Diagramas de norma ----------
// p = { norma, gmax, fuenteDl: 'ganancia'|'haz'|'diametro', haz (°), D (m), tipo: 'medio'|'pico',
//       phi3, theta3, k, clase, beta (inclinación eléctrica, °), xpd }
export function crearDiagramaNorma(p) {
  const norma = p.norma || 'F.1245';
  return {
    v: 1, origen: 'norma', norma,
    nombre: { 'F.1245': 'UIT-R F.1245-3', 'F.699': 'UIT-R F.699-9', 'F.1336-omni': 'UIT-R F.1336-5 omnidireccional', 'F.1336-sector': 'UIT-R F.1336-5 sectorial', 'F.1336-baja': 'UIT-R F.1336-5 baja ganancia', ETSI: `ETSI EN 302 217-4 clase ${p.clase ?? 2}` }[norma] || norma,
    params: {
      fuenteDl: p.fuenteDl || 'ganancia', haz: p.haz ?? null, D: p.D ?? null, tipo: p.tipo || (norma.startsWith('F.1336') ? 'medio' : undefined),
      phi3: p.phi3 ?? null, theta3: p.theta3 ?? null, k: p.k ?? null, clase: p.clase ?? 2, beta: p.beta ?? 0, mejorada: !!p.mejorada,
    },
    xpd: Number.isFinite(p.xpd) ? p.xpd : XPD_DEFECTO,
  };
}

// Parámetros resueltos de un diagrama de norma a la frecuencia y con la ganancia dadas
export function resolverNorma(d, fMHz, gmax) {
  const p = d.params, fGHz = fMHz / 1000, avisos = [];
  const lam = 299792458 / (fMHz * 1e6);
  let dl = p.fuenteDl === 'haz' && p.haz > 0 ? dlDesdeHaz(p.haz) : p.fuenteDl === 'diametro' && p.D > 0 ? p.D / lam : dlDesdeGanancia(gmax);
  const r = { fGHz, gmax, dl, avisos };
  if (d.norma === 'F.1245' && (fGHz < 1 || fGHz > 86)) avisos.push('La UIT-R F.1245-3 es para 1–86 GHz: fuera de ese margen el diagrama es orientativo.');
  if (d.norma === 'F.699' && (fGHz < 0.1 || fGHz > 174.8)) avisos.push('La UIT-R F.699-9 es para 100 MHz – 174,8 GHz.');
  if (d.norma === 'F.699' && fGHz < 1 && dl <= 0.63) avisos.push('Por debajo de 1 GHz la F.699-9 pide D/λ > 0,63 (Gmax > 3,7 dBi).');
  if (d.norma.startsWith('F.1336') && (fGHz < 0.4 || fGHz > 70)) avisos.push('La UIT-R F.1336-5 es para 400 MHz – 70 GHz.');
  if (d.norma === 'F.1336-baja' && (fGHz < 1 || fGHz > 3 || gmax > 20)) avisos.push('El diagrama de baja ganancia de la F.1336-5 es para 1–3 GHz y Gmax ≲ 20 dBi.');
  if (d.norma === 'F.1336-omni') {
    r.theta3 = p.theta3 > 0 ? p.theta3 : haz3Omni(gmax);
    r.k = Number.isFinite(p.k) ? p.k : (fGHz < 3 && !p.mejorada ? 0.7 : 0);       // recs. 2.3 y 2.4
  }
  if (d.norma === 'F.1336-sector') {
    r.phi3 = p.phi3 > 0 ? p.phi3 : 65;
    r.theta3 = p.theta3 > 0 ? p.theta3 : haz3Sector(gmax, r.phi3);                // ec. (3a)
    if (r.phi3 > 120) avisos.push('La ec. (3a) de la F.1336-5 es para haces de menos de unos 120° en acimut.');
    if (fGHz <= 6 && r.theta3 >= 20) avisos.push('El factor C de la F.1336-5 solo vale para θ3 < 20° (nota 3).');
    r.kh = p.mejorada ? 0.7 : 0.8; r.kv = p.mejorada ? 0.3 : 0.7;
  }
  if (d.norma === 'ETSI') {
    const rg = rangoEtsi(fGHz);
    if (!rg) avisos.push(`La EN 302 217-4 no define clases de antena a ${fGHz} GHz.`);
    else if (!rg.clases[p.clase]) avisos.push(`La EN 302 217-4 no define la clase ${p.clase} en ${rg.fmin}–${rg.fmax} GHz.`);
    avisos.push('La EN 302 217-4 no define la envolvente cerca del eje: se completa con el lóbulo principal y el primer lóbulo lateral de la UIT-R F.699-9.');
  }
  r.semiHaz = semiHazDesdeDl(dl);
  return r;
}

// Ganancia de un diagrama de norma (dBi) hacia la dirección dir = {phi, theta, psi} del marco de la antena
export function gananciaNorma(d, fMHz, gmax, dir, pol = 'V') {
  const r = resolverNorma(d, fMHz, gmax), p = d.params, xpd = d.xpd;
  let co;
  switch (d.norma) {
    case 'F.699': co = f699(dir.psi, r); break;
    case 'F.1336-omni': co = f1336Omni(elevacionInclinada(dir.theta, p.beta), { g0: gmax, theta3: r.theta3, k: r.k, tipo: p.tipo }); break;
    case 'F.1336-sector': {
      const th = elevacionInclinada(dir.theta, p.beta);
      co = r.fGHz <= 6 ? f1336Sector31(dir.phi, th, { g0: gmax, phi3: r.phi3, theta3: r.theta3, kh: r.kh, kv: r.kv, tipo: p.tipo })
        : f1336Sector32(dir.phi, th, { g0: gmax, phi3: r.phi3, theta3: r.theta3, tipo: p.tipo });
      break;
    }
    case 'F.1336-baja': co = f1336Baja(dir.psi, { g0: gmax }); break;
    case 'ETSI': {
      const e = etsi(dir.psi, { gmax, dl: r.dl, fGHz: r.fGHz, clase: p.clase, pol, xpd });
      if (!e) return { co: NaN, x: NaN, avisos: r.avisos };
      return { co: e.co, x: e.x, avisos: r.avisos };
    }
    default: co = f1245(dir.psi, r);
  }
  return { co, x: co - xpd, avisos: r.avisos };
}

// Ganancia de un diagrama de archivo (dBi) hacia dir; gmaxDatos = ganancia de «Datos» (si el archivo no la trae)
export function gananciaArchivo(d, fMHz, gmaxDatos, dir, pol = 'V', xpd = XPD_DEFECTO) {
  const c = cortesParaFrecuencia(d, fMHz, pol);
  const gmax = Number.isFinite(c.gmax) ? c.gmax : gmaxDatos;
  const av = anguloVertical(dir.phi, dir.theta);
  const co = gmax + interpolarGil(valorCorte(c.cortes.H.co, dir.phi), valorCorte(c.cortes.V.co, av));
  let x;
  if (c.cortes.H.x || c.cortes.V.x) {
    const xh = c.cortes.H.x ? valorCorte(c.cortes.H.x, dir.phi) : valorCorte(c.cortes.V.x, dir.phi);
    const xv = c.cortes.V.x ? valorCorte(c.cortes.V.x, av) : valorCorte(c.cortes.H.x, av);
    x = gmax + interpolarGil(xh, xv);
  } else x = co - xpd;
  return { co, x, gmax, avisos: c.avisos };
}

// Ganancia de cualquier diagrama. Sin diagrama: la ganancia de «Datos» en cualquier dirección (como hasta ahora).
export function gananciaHacia(d, fMHz, gmaxDatos, dir, pol = 'V', xpd) {
  if (!d) return { co: gmaxDatos, x: gmaxDatos - (Number.isFinite(xpd) ? xpd : XPD_DEFECTO), gmax: gmaxDatos, avisos: [] };
  if (d.origen === 'fijo') return { co: d.co, x: d.x, gmax: d.co, avisos: [] };
  if (d.origen === 'norma') return { ...gananciaNorma(d, fMHz, gmaxDatos, dir, pol), gmax: gmaxDatos };
  return gananciaArchivo(d, fMHz, gmaxDatos, dir, pol, Number.isFinite(xpd) ? xpd : XPD_DEFECTO);
}

// Ganancia máxima efectiva de un diagrama (la de la ficha o la de «Datos»)
export function gananciaMaxima(d, fMHz, gmaxDatos, pol = 'V') {
  if (!d || d.origen === 'norma') return gmaxDatos;
  if (d.origen === 'fijo') return d.co;
  const c = cortesParaFrecuencia(d, fMHz, pol);
  return Number.isFinite(c.gmax) ? c.gmax : gmaxDatos;
}

// Suma de ganancias del enlace (dB) según la UIT-R F.699-9, rec. 7.1 y anexo 2:
//   misma polarización (ec. 2):   10·log(10^((GAco+GBco)/10) + 10^((GAx+GBx)/10))
//   B girada 90° (ec. de la rec. 7.1): 10·log(10^((GAco+GBx)/10) + 10^((GAx+GBco)/10))
export function sumaGanancias(gA, gB, girada = false) {
  const t1 = girada ? gA.co + gB.x : gA.co + gB.co;
  const t2 = girada ? gA.x + gB.co : gA.x + gB.x;
  const m = Math.max(t1, t2);
  return m + 10 * log10(10 ** ((t1 - m) / 10) + 10 ** ((t2 - m) / 10));
}

// Cortes para dibujar (polares): G(φ) en el plano horizontal y G(α) en el vertical, cada «paso» grados
export function cortesDibujo(d, fMHz, gmaxDatos, pol = 'V', paso = 1, xpd) {
  const H = [], V = [];
  for (let a = -180; a < 180; a += paso) {
    const gh = gananciaHacia(d, fMHz, gmaxDatos, { phi: a, theta: 0, psi: Math.abs(a) }, pol, xpd);
    const th = Math.abs(a) <= 90 ? a : (a > 0 ? 180 - a : -180 - a);
    const ph = Math.abs(a) <= 90 ? 0 : 180;
    const gv = gananciaHacia(d, fMHz, gmaxDatos, { phi: ph, theta: th, psi: Math.abs(a) }, pol, xpd);
    H.push([a, gh.co, gh.x]); V.push([a, gv.co, gv.x]);
  }
  return { H, V };
}

// ---------- Compartir (D16) ----------
// Solo viajan los diagramas de norma (identificador y parámetros); los de archivo no.
export function paraEnlace(d) {
  if (!d || d.origen !== 'norma') return null;
  const p = d.params, o = { n: d.norma };
  if (p.fuenteDl !== 'ganancia') o.fd = p.fuenteDl;
  for (const [k, c] of [['haz', 'h'], ['D', 'D'], ['tipo', 't'], ['phi3', 'p3'], ['theta3', 't3'], ['k', 'k'], ['clase', 'c'], ['beta', 'b']]) {
    if (p[k] == null || p[k] === '' || (k === 'beta' && p[k] === 0) || (k === 'clase' && d.norma !== 'ETSI')) continue;
    if (k === 'tipo' && p[k] === 'medio' && d.norma.startsWith('F.1336')) continue;
    o[c] = p[k];
  }
  if (p.mejorada) o.m = 1;
  if (d.xpd !== XPD_DEFECTO) o.x = d.xpd;
  return o;
}
export function desdeEnlace(o) {
  if (!o || typeof o !== 'object' || !o.n) return null;
  return crearDiagramaNorma({ norma: o.n, fuenteDl: o.fd, haz: o.h, D: o.D, tipo: o.t, phi3: o.p3, theta3: o.t3, k: o.k, clase: o.c, beta: o.b, mejorada: !!o.m, xpd: o.x });
}

// Diagrama «fijo» (1.5.3): lo que llega en un enlace compartido en lugar de un diagrama de archivo
// (D16): la ganancia copolar y contrapolar hacia el otro extremo, iguales en cualquier dirección.
export function crearDiagramaFijo(co, x, nombre = '') {
  return { v: 1, origen: 'fijo', nombre: String(nombre).slice(0, 80), co: +co, x: +x };
}
// Para el enlace compartido: norma → identificador y parámetros; archivo → ganancias ya calculadas
export function compartible(d, g) {
  if (!d) return null;
  if (d.origen === 'norma') return paraEnlace(d);
  const r = (v) => Math.round(v * 1e6) / 1e6;
  return { f: [r(g.co), r(g.x)], nm: String(d.nombre || d.archivo || '').slice(0, 60) };
}
export function desdeCompartido(o) {
  if (o && Array.isArray(o.f) && o.f.length === 2 && o.f.every(Number.isFinite)) return crearDiagramaFijo(o.f[0], o.f[1], o.nm || '');
  return desdeEnlace(o);
}

// Versión 1.8.5: un diagrama «de archivo» guardado (localStorage o proyecto) se comprueba entero antes de usarlo:
// cada frecuencia con su frecuencia y ganancia numéricas (o vacías) y unos cortes con la forma que dejan las
// funciones de lectura (listas de pares [ángulo, dB] finitos y ordenados por ángulo). Uno dañado no se usa (null):
// la antena queda sin diagrama, con la ganancia de «Datos», en lugar de romper el cálculo.
const MAX_MUESTRAS = 20000;
const numOVacio = (x) => x == null || Number.isFinite(x);
function corteValido(p) {
  if (!Array.isArray(p) || p.length > MAX_MUESTRAS) return false;
  for (let i = 0; i < p.length; i++) {
    const q = p[i];
    if (!Array.isArray(q) || q.length < 2 || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return false;
    if (i && q[0] < p[i - 1][0]) return false;
  }
  return true;
}
function frecuenciaValida(f) {
  if (!f || typeof f !== 'object' || !numOVacio(f.fMHz) || !numOVacio(f.gmax)) return false;
  if (f.cortes) {
    return ['H', 'V'].every((t) => f.cortes[t] && typeof f.cortes[t] === 'object' && corteValido(f.cortes[t].co) && (f.cortes[t].x == null || corteValido(f.cortes[t].x)));
  }
  const P = f.cortesPol;
  if (!P || typeof P !== 'object' || ['H', 'V'].some((t) => !P[t] || typeof P[t] !== 'object')) return false;
  const pols = ['H/H', 'V/V', 'H/V', 'V/H', 'X/X'];
  if (!['H', 'V'].every((t) => Object.entries(P[t]).every(([k, v]) => pols.includes(k) && corteValido(v)))) return false;
  return ['H', 'V'].some((t) => P[t]['H/H'] || P[t]['V/V'] || P[t]['X/X']);
}
export function archivoValido(d) {
  return Array.isArray(d.frecuencias) && d.frecuencias.length > 0 && d.frecuencias.length <= 500 && d.frecuencias.every(frecuenciaValida);
}

// Valida un diagrama guardado (localStorage) o devuelve null
export function normalizarDiagrama(d) {
  if (!d || typeof d !== 'object' || d.v !== 1) return null;
  if (d.origen === 'fijo') return Number.isFinite(d.co) && Number.isFinite(d.x) ? crearDiagramaFijo(d.co, d.x, d.nombre) : null;
  if (d.origen === 'norma') return crearDiagramaNorma({ norma: d.norma, ...d.params, xpd: d.xpd });
  if (d.origen === 'archivo' && archivoValido(d)) return d;
  return null;
}

// ---------------------------------------------------------------------
// Versión 1.5.6: ancho del haz a −3 dB en el corte horizontal (para dibujarlo en el mapa y en los planos)
// Devuelve { izq, der } en grados desde el eje (der: φ′ > 0, a la derecha, en sentido horario visto desde arriba;
// izq: φ′ < 0) o null si el diagrama no cae 3 dB en el plano horizontal (omnidireccional) o no hay diagrama.
// Barrido cada 0,25° desde el eje y bisección (40 pasos) en el tramo donde la ganancia cruza G(0) − 3 dB.
// ---------------------------------------------------------------------
export function semihazH(d, fMHz, gmaxDatos, pol = 'V', xpd) {
  if (!d || d.origen === 'fijo') return null;
  const g = (a) => gananciaHacia(d, fMHz, gmaxDatos, { phi: a, theta: 0, psi: Math.abs(a) }, pol, xpd).co;
  const ref = g(0) - 3;
  if (!Number.isFinite(ref)) return null;
  const lado = (s) => {
    let a0 = 0;
    for (let a = 0.25; a <= 180 + 1e-9; a += 0.25) {
      if (g(s * a) <= ref) {
        let lo = a0, hi = a;
        for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (g(s * mid) <= ref) hi = mid; else lo = mid; }
        return hi;
      }
      a0 = a;
    }
    return null;
  };
  const der = lado(1), izq = lado(-1);
  return der == null || izq == null ? null : { izq, der };
}
