/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// obstaculos.js — Árboles y edificios sobre el terreno (versión 1.8.3)
// Fuente: Modelos Digitales de Superficies normalizados del IGN/CNIG, del PNOA-LiDAR (primera cobertura,
// 2008–2015 según la zona), en el WCS https://wcs-mds.idee.es/mds:
//   · mdsn_v025: altura de la vegetación sobre el suelo, malla de 2,5 m
//   · mdsn_e025: altura de la edificación sobre el suelo, malla de 2,5 m
// Se piden en coordenadas geográficas ETRS89 (EPSG:4258) con celda de 0,0000225° (2,5 m en latitud), en
// formato ArcGrid, como el MDT. Fuera del LiDAR (fuera de España, Ceuta, Melilla, el mar) el servicio
// devuelve 0, no «sin dato»: allí no se ve ningún obstáculo (se avisa).
// Muestreo (criterio de la app): puntos cada 2 m a lo largo de A–B; cada muestra toma el valor de la celda
// que la contiene y cada punto del perfil se queda con el MÁXIMO de las muestras más cercanas a él (así no se
// salta un árbol o un edificio aislado aunque el perfil vaya cada 25 m). En los dos extremos no se pone
// ningún obstáculo: la altura de cada antena se mide desde el suelo de su emplazamiento.
// Descarga: el trayecto se parte en tramos cuya caja (alineada a la malla) no pase de MAX_CELDAS celdas; así
// un trayecto norte–sur o este–oeste va en pocas peticiones y uno en diagonal no descarga cajas enormes. Cada
// petición se guarda en la misma caché persistente que el relieve (sin conexión).
// Uso en el cálculo (decisión del autor, 10-12-2026): los EDIFICIOS son obstáculo sólido en todo (se suman al
// terreno: despeje, difracción y modelos con perfil); la VEGETACIÓN cuenta en el despeje (punto crítico, aviso
// de Fresnel y altura mínima de las antenas) pero no suma pérdida: su atenuación (UIT-R P.833-10) depende de la
// especie, la densidad, la humedad, la profundidad atravesada y la frecuencia, datos que la app no tiene. A la vegetación se le
// puede sumar un margen de crecimiento (m), 0 por defecto.
// =====================================================================
import { pedirMalla, enParalelo } from './terreno.js';

export const WCS_MDS = 'https://wcs-mds.idee.es/mds';
export const COBERTURAS = { veg: 'mdsn_v025', edif: 'mdsn_e025' };
export const CELDA = 0.0000225;       // grados por celda (2,5 m en latitud)
export const MAX_CELDAS = 6000;       // celdas por petición (≈ 36 kB de texto)
export const PASO_MUESTRA = 2;        // m entre muestras a lo largo del trayecto
export const MAX_CRECIMIENTO = 30;    // m (límite del campo)
export const FUENTE = 'IGN/CNIG · MDS normalizados de vegetación y edificación (PNOA-LiDAR, 1.ª cobertura, 2008–2015), WCS de la IDEE';

const ajustarAbajo = (x) => Math.floor(x / CELDA + 1e-9) * CELDA;
const ajustarArriba = (x) => Math.ceil(x / CELDA - 1e-9) * CELDA;

export function urlObstaculos(cobertura, caja) {
  const [oeste, sur, este, norte] = caja;
  const ancho = Math.round((este - oeste) / CELDA), alto = Math.round((norte - sur) / CELDA);
  return `${WCS_MDS}?service=WCS&version=1.0.0&request=GetCoverage&coverage=${cobertura}` +
    `&crs=EPSG:4258&bbox=${oeste.toFixed(7)},${sur.toFixed(7)},${este.toFixed(7)},${norte.toFixed(7)}` +
    `&width=${ancho}&height=${alto}&format=ArcGrid`;
}

// Muestras cada PASO_MUESTRA m a lo largo del perfil (interpolación lineal entre sus puntos), con el índice
// del punto del perfil más cercano (al que se asigna el máximo)
export function muestras(puntos) {
  const r = [];
  for (let i = 0; i + 1 < puntos.length; i++) {
    const p = puntos[i], q = puntos[i + 1], L = q.d - p.d;
    const n = Math.max(1, Math.ceil(L / PASO_MUESTRA));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      r.push({ lat: p.lat + (q.lat - p.lat) * t, lon: p.lon + (q.lon - p.lon) * t, punto: t < 0.5 ? i : i + 1 });
    }
  }
  const u = puntos[puntos.length - 1];
  r.push({ lat: u.lat, lon: u.lon, punto: puntos.length - 1 });
  return r;
}

// Parte las muestras en tramos seguidos cuya caja alineada a la malla no supere MAX_CELDAS
export function tramos(ms) {
  const res = [];
  let ini = 0;
  while (ini < ms.length) {
    let caja = null, fin = ini;
    for (let j = ini; j < ms.length; j++) {
      const m = ms[j];
      const c = caja ? [Math.min(caja[0], m.lon), Math.min(caja[1], m.lat), Math.max(caja[2], m.lon), Math.max(caja[3], m.lat)] : [m.lon, m.lat, m.lon, m.lat];
      const k = cajaAjustada(c);
      if (caja && celdas(k) > MAX_CELDAS) break;
      caja = c; fin = j;
    }
    res.push({ desde: ini, hasta: fin, caja: cajaAjustada(caja) });
    ini = fin + 1;
  }
  return res;
}
// Caja con una celda de margen, alineada a la malla
export function cajaAjustada([o, s, e, n]) {
  return [ajustarAbajo(o) - CELDA, ajustarAbajo(s) - CELDA, ajustarArriba(e) + CELDA, ajustarArriba(n) + CELDA];
}
export const celdas = ([o, s, e, n]) => Math.round((e - o) / CELDA) * Math.round((n - s) / CELDA);

// Valor de la celda que contiene (lat, lon); null si cae fuera
export function celdaDe(m, lat, lon) {
  const c = Math.floor((lon - m.x0) / m.dx), rAbajo = Math.floor((lat - m.y0) / m.dy);
  if (c < 0 || rAbajo < 0 || c >= m.ncols || rAbajo >= m.nrows) return null;
  const v = m.datos[(m.nrows - 1 - rAbajo) * m.ncols + c];
  return Number.isFinite(v) && v !== m.nodata && v > -1000 ? Math.max(0, v) : null;
}

// Asigna a cada punto del perfil (que ya tiene su cota del MDT en z) los campos:
//   zT (cota del terreno), edif y veg0 (alturas sobre el suelo, m), sinDato (true si no se pudo descargar)
// y deja z = zT + edif (los edificios son obstáculo sólido). Devuelve { avisos, errores, peticiones }.
export async function cargarObstaculos(puntos, { señal, alProgreso } = {}) {
  const ms = muestras(puntos);
  const ts = tramos(ms);
  const maxV = new Float64Array(puntos.length).fill(-1), maxE = new Float64Array(puntos.length).fill(-1);
  const errores = [];
  let hechos = 0;
  const tareas = [];
  for (const t of ts) for (const capa of ['veg', 'edif']) {
    tareas.push(async () => {
      try {
        const m = await pedirMalla(urlObstaculos(COBERTURAS[capa], t.caja), señal);
        const dest = capa === 'veg' ? maxV : maxE;
        for (let j = t.desde; j <= t.hasta; j++) {
          const v = celdaDe(m, ms[j].lat, ms[j].lon);
          if (v != null && v > dest[ms[j].punto]) dest[ms[j].punto] = v;
        }
      } catch (e) {
        if (e.name === 'AbortError') throw e;
        errores.push(e.message);
      }
      alProgreso?.(++hechos / tareas.length);
    });
  }
  await enParalelo(tareas, 6);
  let sinDato = 0;
  puntos.forEach((p, i) => {
    p.zT = p.zT ?? p.z;
    const extremo = i === 0 || i === puntos.length - 1;
    p.sinDato = maxV[i] < 0 || maxE[i] < 0;
    if (p.sinDato && !extremo) sinDato++;
    p.edif = extremo || maxE[i] < 0 ? 0 : maxE[i];
    p.veg0 = extremo || maxV[i] < 0 ? 0 : maxV[i];
    p.z = p.zT == null ? null : p.zT + p.edif;
  });
  const avisos = [];
  if (errores.length) avisos.push(`No se pudieron descargar los árboles y edificios de ${sinDato} de ${puntos.length} puntos (${errores[0]}): allí no se tienen en cuenta.`);
  return { avisos, errores, peticiones: tareas.length };
}

// Aplica el margen de crecimiento de la vegetación: veg = veg0 + crecimiento donde hay vegetación
export function aplicarCrecimiento(puntos, crecimiento = 0) {
  const c = Math.max(0, Math.min(MAX_CRECIMIENTO, +crecimiento || 0));
  for (const p of puntos) if (p.veg0 != null) p.veg = p.veg0 > 0 ? p.veg0 + c : 0;
  return c;
}

// Resumen para los textos: altura máxima de vegetación y de edificios y en cuántos puntos hay cada cosa
export function resumenObstaculos(puntos) {
  let veg = 0, edif = 0, nVeg = 0, nEdif = 0;
  for (const p of puntos) {
    if (p.veg > 0) { nVeg++; veg = Math.max(veg, p.veg); }
    if (p.edif > 0) { nEdif++; edif = Math.max(edif, p.edif); }
  }
  return { veg, edif, nVeg, nEdif };
}

// Versión 1.8.5: los edificios se dibujan en escalones (techo plano y paredes verticales), no en «pico».
// Cada cota del perfil representa el tramo que va del punto medio con la cota anterior al punto medio con la
// siguiente; su altura es la máxima de ese tramo (la que usa el cálculo). Devuelve un polígono cerrado por cada
// grupo de cotas seguidas con edificio, en coordenadas del perfil [d (m), z (m)]: arriba, el techo de cada tramo;
// abajo, el suelo (las mismas rectas entre cotas que dibuja el relieve). Solo cambia el dibujo, no el cálculo.
// tr: cotas de un tramo sin huecos; alto(p): altura sobre el suelo; suelo(p): cota del suelo.
export function escalonesEdificio(tr, alto, suelo) {
  const res = [];
  const n = tr.length;
  const medio = (i, j) => [(tr[i].d + tr[j].d) / 2, (suelo(tr[i]) + suelo(tr[j])) / 2];
  const hay = (p) => alto(p) > 0 && suelo(p) != null;
  for (let i = 0; i < n; i++) {
    if (!hay(tr[i])) continue;
    let j = i;
    while (j + 1 < n && hay(tr[j + 1])) j++;
    // bordes del grupo: a mitad de camino con la cota vecina (o la propia cota en los extremos del tramo)
    const izq = i > 0 ? medio(i - 1, i) : [tr[i].d, suelo(tr[i])];
    const der = j < n - 1 ? medio(j, j + 1) : [tr[j].d, suelo(tr[j])];
    const techo = [];
    for (let k = i; k <= j; k++) {
      const x0 = k === i ? izq[0] : (tr[k - 1].d + tr[k].d) / 2;
      const x1 = k === j ? der[0] : (tr[k].d + tr[k + 1].d) / 2;
      const z = suelo(tr[k]) + alto(tr[k]);
      techo.push([x0, z], [x1, z]);
    }
    const base = [der];
    for (let k = j; k >= i; k--) base.push([tr[k].d, suelo(tr[k])]);
    base.push(izq);
    res.push([[izq[0], izq[1]], ...techo, ...base.slice(0, -1)]);
    i = j;
  }
  return res;
}
