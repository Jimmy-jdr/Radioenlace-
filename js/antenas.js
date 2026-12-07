/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// antenas.js — Ganancia de cada antena hacia el otro extremo de un enlace o de un salto
// (versión 1.7.4). Es el cálculo de antenasActuales() de app.js (versión 1.5.3) sacado a un
// módulo sin DOM, sin cambiar ni una operación, para que el enlace A–B y cada salto del
// repetidor (A–R y R–B) usen exactamente el mismo camino:
//   · elevación con la k de «Datos» y las cotas de los extremos del perfil (0 m sin perfil);
//   · dirección del otro extremo en el marco de cada antena (apuntamiento «al otro extremo» o a mano);
//   · ganancia con el diagrama (sin diagrama, la de la tabla en cualquier dirección);
//   · L_pol = G_A + G_B − suma con polarización (UIT-R F.699-9, rec. 7.1; anexo 2, ec. 2 sin girar).
// =====================================================================
import * as R from './radio.js';
import * as DG from './diagramas.js';
import { geometriaEnlace, campoLejanoM } from './apuntamiento.js';
import { dlDesdeGanancia } from './diagramas-norma.js';

const fmt0 = (x) => String(Math.round(x));

/**
 * @param o.extA, o.extB  extremos: { nombre, lat, lon, h, g (ganancia de la tabla), diag, apunt, pol }
 * @param o.k, o.fMHz, o.dKm, o.girada (el extremo B girado 90°), o.xpd
 * @param o.puntos  perfil del enlace o del salto (de A a B) o null (cotas a 0 m, provisional)
 * @param o.f       formato de números de los avisos (el de la app)
 */
export function antenasEnlace({ extA, extB, k, fMHz, dKm, girada = false, xpd, puntos = null, f = fmt0 }) {
  const pts = puntos;
  const zA = pts ? (pts.find((p) => p.z != null)?.z ?? 0) : 0, zB = pts ? ([...pts].reverse().find((p) => p.z != null)?.z ?? 0) : 0;
  const geo = geometriaEnlace({ lat: extA.lat, lon: extA.lon, cota: zA, h: extA.h }, { lat: extB.lat, lon: extB.lon, cota: zB, h: extB.h },
    k, extA.apunt, extB.apunt);
  const avisos = [];
  if (!pts) avisos.push('Sin el perfil del terreno, las elevaciones se calculan con las cotas a 0 m (provisional).');
  const lado = (s) => {
    const x = s === 'a' ? extA : extB, n = x.nombre;
    const d = x.diag, pol = x.pol, gmaxDatos = x.g;
    const dir = s === 'a' ? geo.dirA : geo.dirB;
    let g;
    try { g = DG.gananciaHacia(d && d.origen === 'norma' ? { ...d, xpd } : d, fMHz, gmaxDatos, dir, pol, xpd); }
    catch (err) { avisos.push(`Antena ${n}: ${err.message}`); g = DG.gananciaHacia(null, fMHz, gmaxDatos, dir, pol, xpd); }
    if (!Number.isFinite(g.co)) { avisos.push(`Antena ${n}: el diagrama no da ganancia a esta frecuencia; se usa la de la tabla.`); g = DG.gananciaHacia(null, fMHz, gmaxDatos, dir, pol, xpd); }
    for (const a of g.avisos || []) avisos.push(`Antena ${n}: ${a}`);
    const gmax = g.gmax ?? gmaxDatos;
    // Campo cercano: 2D²/λ con el diámetro (dado o equivalente a la ganancia, F.699-9 rec. 3)
    const lam = R.longitudOnda(fMHz);
    const Dm = d?.origen === 'norma' && d.params.fuenteDl === 'diametro' && d.params.D > 0 ? d.params.D : dlDesdeGanancia(gmax) * lam;
    if (d && dKm * 1000 < campoLejanoM(Dm, fMHz)) avisos.push(`Antena ${n}: el otro extremo está en su campo cercano (d < 2D²/λ = ${f(campoLejanoM(Dm, fMHz), 0)} m); el diagrama no es aplicable.`);
    if (!d && x.apunt?.modo === 'manual') avisos.push(`Antena ${n}: sin diagrama, el apuntamiento a mano no cambia la ganancia.`);
    const hacia = s === 'a' ? { az: geo.azAB, el: geo.elAB } : { az: geo.azBA, el: geo.elBA };
    return { diag: d, pol, dir, g, gmax, Ldes: gmax - g.co, haciaAz: hacia.az, haciaEl: hacia.el, apunt: s === 'a' ? geo.apuntA : geo.apuntB };
  };
  const a = lado('a'), b = lado('b');
  const activo = !!(extA.diag || extB.diag || girada);
  const lpol = a.g.co + b.g.co - DG.sumaGanancias(a.g, b.g, girada);
  return { activo, a, b, lpol, girada, xpd, geo, avisos: [...new Set(avisos)] };
}

/**
 * Haz a −3 dB en el plano horizontal de una antena (versión 1.5.6, hacesDe de app.js): sector desde la
 * antena, centrado en su acimut de apuntamiento, con el ancho del corte H y de longitud dKm. null sin haz.
 */
export function hazDe({ id, pos, diag, g, pol, xpd, fMHz, apunt, dKm }) {
  let hz = null;
  try { hz = DG.semihazH(diag && diag.origen === 'norma' ? { ...diag, xpd } : diag, fMHz, g, pol, xpd); } catch { hz = null; }
  if (!hz) return null;
  const v = { lat: pos.lat, lon: pos.lon }, az = apunt.az;
  const puntos = [v];
  const n = Math.max(8, Math.ceil(hz.izq + hz.der));
  for (let k = 0; k <= n; k++) puntos.push(R.destino(v, az - hz.izq + ((hz.izq + hz.der) * k) / n, dKm));
  return { id, az, el: apunt.el, izq: hz.izq, der: hz.der, ancho: hz.izq + hz.der, L: dKm, puntos,
    nombre: !diag ? '' : diag.origen === 'norma' ? diag.nombre : diag.nombre || diag.archivo || 'diagrama' };
}
