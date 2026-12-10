/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// informe.js — Exportación del radioenlace a CSV
//   · Informe: una fila por dato o cálculo
//     (apartado; magnitud; fórmula; sustitución numérica; valor; unidad)
//   · Perfil: una fila por cada punto del trayecto
// Formato para Excel con configuración regional española:
//   UTF-8 con BOM, separador «;», coma decimal y saltos de línea CRLF.
// Las fórmulas y sustituciones se toman de los mismos pasos que se ven
// en pantalla (explicacion.js), así que siempre coinciden con ellos.
// Con Longley–Rice se añaden sus parámetros y todos sus pasos intermedios.
// =====================================================================
import { R_TIERRA_KM, rumbo, dbmAW, perdidasEspacioLibre } from './radio.js';
import { FUENTES_BIBLIO } from './fuentes.js';
import { evaluarEnlace } from './veredicto.js';
import { NOMBRE, VERSION, AUTOR, LICENCIA, REGISTRO } from './version.js';
import { CLIMAS } from './itm.js';
import { ITM_SITUACIONES, ITM_MDVAR } from './modelos.js';
import { filasLinea } from './lineas.js';
import { filasDisponibilidad } from './disponibilidad.js';
import { filasCapacidad } from './capacidad.js';
import { filasObjetivo } from './objetivo.js';

export { VERSION };
const SEP = ';';
const FIN = '\r\n';

// Número para la columna «valor»: coma decimal, signo menos ASCII y sin
// separador de miles, para que Excel lo reconozca como número.
export function num(x, dec = 2) {
  if (x == null || Number.isNaN(x)) return '';
  if (!Number.isFinite(x)) return x > 0 ? 'infinito' : '-infinito';
  const r = Number(x.toFixed(dec));
  return (Object.is(r, -0) ? 0 : r).toFixed(dec).replace('.', ',');
}

// Número dentro de un texto (sustituciones): signo menos tipográfico «−»
const numT = (x, dec = 2) => num(x, dec).replace(/^-/, '−');

// Texto de las explicaciones (HTML) → texto plano legible en una celda
export function textoPlano(html) {
  if (html == null) return '';
  return String(html)
    .replace(/<sup>(.*?)<\/sup>/g, '^$1')
    .replace(/log<sub>10<\/sub>/g, 'log10')
    .replace(/<sub>(.*?)<\/sub>/g, '_$1')
    .replace(/<br\s*\/?>/g, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// Celda CSV segura: comillas cuando hace falta y protección frente a
// textos que Excel interpretaría como fórmula (=, +, -, @).
export function celda(v, esNumero = false) {
  let t = v == null ? '' : String(v);
  if (!esNumero && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  if (/[;"\r\n]/.test(t)) t = `"${t.replace(/"/g, '""')}"`;
  return t;
}

export function aCSV(filas) {
  // La 5.ª columna de cada fila del informe es numérica (columna «valor»)
  return '﻿' + filas.map((f) => f.map((c, i) => celda(c, f.numericas?.includes(i))).join(SEP)).join(FIN) + FIN;
}

function fila(apartado, magnitud, formula, sustitucion, valor, unidad, esNumero = true) {
  const r = [apartado, magnitud, formula, sustitucion, valor, unidad];
  r.numericas = esNumero ? [4] : [];
  return r;
}

// ---------------------------------------------------------------------
// Informe del radioenlace
// ctx = { e, a, b, dKm, modelo, resModelo, pres, an, perfil, pasos, ejemplo, fecha }
// ---------------------------------------------------------------------
export function filasInforme(ctx, opc = {}) {
  const { e, a, b, dKm, modelo, resModelo, pres, an, perfil, pasos = [], ejemplo, fecha = new Date() } = ctx;
  // Versión 1.7.7 (R8): con el repetidor, cada salto o tramo pasa por aquí con opc.salto (sin la cabecera general,
  // ni las fuentes, ni el objetivo y la capacidad, que son del enlace) y su nombre delante de cada apartado.
  const sal = opc.salto || null;
  const paso = (id) => pasos.find((p) => p.id === id) || {};
  const F = (id) => textoPlano(paso(id).formula);
  const S = (id) => textoPlano(paso(id).sustitucion);
  const filas = [];
  if (!sal) {
    const cab = ['apartado', 'magnitud', 'fórmula', 'sustitución numérica', 'valor', 'unidad'];
    cab.numericas = [];
    filas.push(cab);
  }

  // 1. Datos del informe
  const T = 'Informe';
  if (!sal) {
    filas.push(fila(T, 'Aplicación', '', '', `${NOMBRE} ${VERSION}`, '', false));
    filas.push(fila(T, 'Autor de la aplicación', '', '', `${AUTOR} · ${LICENCIA} · Safe Creative ${REGISTRO}`, '', false));
    filas.push(fila(T, 'Fecha y hora de exportación', '', '', fecha.toLocaleString('es-ES'), '', false));
    if (ejemplo) filas.push(fila(T, 'Ejemplo o ejercicio', '', '', ejemplo, '', false));
    filas.push(fila(T, 'Enlace', '', '', `${a.nombre || 'A'} → ${b.nombre || 'B'}`, '', false));
  } else {
    filas.push(fila(T, `${sal.tipo === 'pasivo' ? 'Tramo' : 'Salto'} ${sal.n}`, '', '', `${a.nombre || sal.nombres[0]} → ${b.nombre || sal.nombres[1]}`, '', false));
    filas.push(fila(T, 'Letras de este bloque', '', '', `En este bloque, «A» es ${sal.nombres[0]} (${a.nombre || sal.nombres[0]}) y «B» es ${sal.nombres[1]} (${b.nombre || sal.nombres[1]}): los extremos del ${sal.tipo === 'pasivo' ? 'tramo' : 'salto'}`, '', false));
  }
  filas.push(fila(T, 'Modelo de propagación', '', '', modelo.nombre, '', false));
  if (perfil) {
    filas.push(fila(T, 'Fuente del relieve', '', '', perfil.fuente.nombre, '', false));
    filas.push(fila(T, 'Resolución del relieve', '', '', perfil.fuente.resolucion, '', false));
    filas.push(fila(T, 'Número de cotas del perfil', '', '', String(perfil.puntos.length), '', true));
    filas.push(fila(T, 'Separación entre cotas', '', '', num(perfil.paso, 1), 'm'));
    filas.push(fila(T, 'Cotas sin dato', '', '', String(perfil.faltan || 0), '', true));
    if (perfil.lidar) filas.push(fila(T, 'Árboles y edificios', '', '', 'LiDAR del IGN (MDS normalizados de vegetación y edificación, malla de 2,5 m, 2008–2015): edificios como obstáculo sólido; árboles en el despeje, sin pérdida', '', false));
    (perfil.avisos || []).forEach((av, i) => filas.push(fila(T, `Aviso ${i + 1}`, '', '', av, '', false)));
  } else {
    filas.push(fila(T, 'Perfil del terreno', '', '', 'No disponible: el informe no incluye el despeje', '', false));
  }

  // 2. Datos de entrada
  const D = 'Datos de entrada';
  filas.push(fila(D, 'Frecuencia (valor introducido)', '', '', num(e.fValor, 4), e.fUnidad));
  filas.push(fila(D, 'Frecuencia', e.fUnidad === 'GHz' ? 'f(MHz) = f(GHz) · 1000' : '', e.fUnidad === 'GHz' ? `f = ${numT(e.fValor, 4)} · 1000` : '', num(e.fMHz, 3), 'MHz'));
  filas.push(fila(D, 'Potencia del transmisor (valor introducido)', '', '', num(e.pValor, 4), e.pUnidad));
  filas.push(fila(D, 'Altura de la antena A sobre el suelo', '', '', num(e.hA, 2), 'm'));
  filas.push(fila(D, 'Altura de la antena B sobre el suelo', '', '', num(e.hB, 2), 'm'));
  if (ctx.ant) {   // versión 1.5.3: ganancia máxima y ganancia hacia el otro extremo
    filas.push(fila(D, 'Ganancia máxima de la antena A', '', '', num(ctx.ant.a.gmax, 2), 'dBi'));
    filas.push(fila(D, 'Ganancia máxima de la antena B', '', '', num(ctx.ant.b.gmax, 2), 'dBi'));
  }
  filas.push(fila(D, ctx.ant ? 'Ganancia de la antena A hacia B (G_A)' : 'Ganancia de la antena A (G_A)', '', '', num(e.gtx, 2), 'dBi'));
  filas.push(fila(D, ctx.ant ? 'Ganancia de la antena B hacia A (G_B)' : 'Ganancia de la antena B (G_B)', '', '', num(e.grx, 2), 'dBi'));
  if (ctx.ant) {
    const AN = 'Antenas y apuntamiento';
    for (const [s, o] of [['a', 'B'], ['b', 'A']]) {
      const x = ctx.ant[s], d = x.diag, S = s.toUpperCase();
      filas.push(fila(AN, `Diagrama de la antena ${S}`, '', '', !d ? 'Sin diagrama' : d.origen === 'norma' ? d.nombre : d.origen === 'fijo' ? 'Ganancia recibida en un enlace compartido' : `${d.archivo || d.nombre} (${d.formato})`, '', false));
      filas.push(fila(AN, `Rumbo de ${S} hacia ${o}`, '', '', num(x.haciaAz, 3), '°'));
      filas.push(fila(AN, `Elevación de ${S} hacia ${o}`, 'θ = atan2(rB·cos γ − rA, rB·sen γ)', '', num(x.haciaEl, 4), '°'));
      filas.push(fila(AN, `Apuntamiento de ${S} (acimut)`, '', '', num(x.apunt.az, 3), '°'));
      filas.push(fila(AN, `Apuntamiento de ${S} (elevación)`, '', '', num(x.apunt.el, 4), '°'));
      filas.push(fila(AN, `Ángulo fuera del eje de ${S} (ψ)`, 'cos ψ = cos φ′ · cos θ′', '', num(x.dir.psi, 4), '°'));
      filas.push(fila(AN, `Ganancia contrapolar de ${S} hacia ${o}`, '', '', num(x.g.x, 2), 'dBi'));
      filas.push(fila(AN, `Pérdida por desapuntamiento de ${S}`, 'L_des = G_máx − G', `L_des = ${numT(x.gmax, 2)} − ${numT(x.g.co, 2)}`, num(x.Ldes, 3), 'dB'));
    }
    filas.push(fila(AN, 'Antena B girada 90° (polarización cruzada)', '', '', ctx.ant.girada ? 'Sí' : 'No', '', false));
    filas.push(fila(AN, 'XPD sin corte contrapolar', '', '', num(ctx.ant.xpd, 1), 'dB'));
    filas.push(fila(AN, 'Pérdida por polarización (L_pol)', 'UIT-R F.699-9 rec. 7.1', '', num(ctx.ant.lpol, 3), 'dB'));
  }
  filas.push(fila(D, 'Pérdidas del lado A (L_A)', '', '', num(e.ltx, 2), 'dB'));
  filas.push(fila(D, 'Pérdidas del lado B (L_B)', '', '', num(e.lrx, 2), 'dB'));
  // Versión 1.5: desglose de las pérdidas calculadas (línea y accesorios)
  for (const [lado, letra] of [[ctx.a, 'A'], [ctx.b, 'B']]) {
    for (const x of filasLinea(lado, letra, e.fMHz)) {
      filas.push(fila('Línea y accesorios', x.magnitud, x.formula, x.sustitucion, x.valor == null ? '' : num(x.valor, 3), 'dB'));
      if (x.fuente) filas.push(fila('Línea y accesorios', `   Fuente: ${x.fuente.texto}`, '', '', x.fuente.url || '', '', false));
    }
  }
  filas.push(fila(D, 'Sensibilidad del receptor (S_rx)', '', '', num(e.sens, 2), 'dBm'));
  filas.push(fila(D, 'Factor de radio terrestre equivalente (k)', '', '', num(e.k, 4), ''));
  filas.push(fila(D, 'Radio terrestre (R)', '', '', num(R_TIERRA_KM, 0), 'km'));
  filas.push(fila(D, 'Criterio de despeje (UIT-R P.526: inicio de la zona de difracción)', 'c ≥ 0,6 · r1', '', num(60, 0), '% de r1'));
  if (modelo.id === 'longley-rice') {
    const Pm = resModelo.parametros, Sm = resModelo.suelo;
    const L = 'Parámetros de Longley–Rice';
    filas.push(fila(L, 'Clima radioeléctrico', '', '', `${Pm.clima} · ${CLIMAS[Pm.clima]}`, '', false));
    filas.push(fila(L, 'Refractividad de referencia (N0)', '', '', num(Pm.n0, 0), 'unidades N'));
    filas.push(fila(L, 'Suelo', '', '', Sm.nombre, '', false));
    filas.push(fila(L, 'Permitividad relativa del suelo (εr)', '', '', num(Sm.epsilon, 0), ''));
    filas.push(fila(L, 'Conductividad del suelo (σ)', '', '', num(Sm.sigma, 3), 'S/m'));
    filas.push(fila(L, 'Polarización', '', '', Pm.pol === 'V' ? 'Vertical' : 'Horizontal', '', false));
    filas.push(fila(L, 'Modo de variabilidad', '', '', `Accidental, sin variabilidad de ubicaciones (mdvar = ${ITM_MDVAR})`, '', false));
    filas.push(fila(L, 'Porcentaje de tiempo (fiabilidad)', '', '', num(Pm.tiempo, 1), '%'));
    filas.push(fila(L, 'Porcentaje de situaciones (confianza)', '', '', num(ITM_SITUACIONES, 0), '%'));
    if (resModelo.aviso) filas.push(fila(L, 'Aviso', '', '', resModelo.aviso, '', false));
  }

  // 3. Emplazamientos
  const E = 'Emplazamientos';
  for (const [id, s, h, z] of [['A', a, e.hA, an?.zA], ['B', b, e.hB, an?.zB]]) {
    filas.push(fila(E, `Nombre de ${id}`, '', '', s.nombre || id, '', false));
    filas.push(fila(E, `Latitud de ${id}`, '', '', num(s.lat, 6), '° (ETRS89/WGS84)'));
    filas.push(fila(E, `Longitud de ${id}`, '', '', num(s.lon, 6), '° (ETRS89/WGS84)'));
    if (an) {
      filas.push(fila(E, `Cota del terreno en ${id} (z_${id})`, '', '', num(z, 2), 'm'));
      filas.push(fila(E, `Cota de la antena ${id} (y_${id})`, `y_${id} = z_${id} + h_${id}`, `y_${id} = ${numT(z, 2)} + ${numT(h, 2)}`, num(z + h, 2), 'm'));
    }
  }
  filas.push(fila(E, 'Rumbo de A hacia B', '', '', num(rumbo(a, b), 2), '° (desde el norte)'));

  // 4. Distancia y potencia
  filas.push(fila('Distancia', 'Distancia entre A y B (d)', F('distancia'), S('distancia'), num(dKm, 4), 'km'));
  if (e.pUnidad === 'W') {
    filas.push(fila('Potencia', 'Conversión de W a dBm (P_tx)', F('potencia'), S('potencia'), num(e.ptxDbm, 2), 'dBm'));
  } else {
    filas.push(fila('Potencia', 'Potencia del transmisor (P_tx)', '', '', num(e.ptxDbm, 2), 'dBm'));
    filas.push(fila('Potencia', 'Equivalente en vatios', F('potencia'), S('potencia'), num(dbmAW(e.ptxDbm), 4), 'W'));
  }
  filas.push(fila('Longitud de onda', 'Longitud de onda (λ)', F('lambda'), S('lambda'), num(299792458 / (e.fMHz * 1e6), 5), 'm'));

  // 5. Longley–Rice: pasos intermedios
  const det = resModelo.detalle;
  if (det) {
    const v = det.inter, c = v.coef;
    const I = 'Longley–Rice (ITM)';
    filas.push(fila(I, 'Cotas del perfil usadas por el modelo', '', '', String(det.pfl.n), '', true));
    filas.push(fila(I, 'Separación entre cotas', '', '', num(det.pfl.paso, 2), 'm'));
    filas.push(fila(I, 'Cota media del trayecto (h_s)', 'media sin el 10 % de cada extremo', '', num(v.h_sys__meter, 2), 'm'));
    filas.push(fila(I, 'Refractividad en superficie (N_s)', F('itm-refractividad'), S('itm-refractividad'), num(v.N_s, 3), 'unidades N'));
    filas.push(fila(I, 'Radio terrestre efectivo (a_e)', 'a_e = 1 / γ_e', '', num(v.a_e__meter / 1000, 1), 'km'));
    filas.push(fila(I, 'Factor k equivalente del ITM', 'k = a_e / 6370 km', '', num(v.a_e__meter / 6370e3, 4), ''));
    filas.push(fila(I, 'Irregularidad del terreno (Δh)', F('itm-deltah'), S('itm-deltah'), num(v.delta_h__meter, 2), 'm'));
    filas.push(fila(I, 'Altura efectiva de la antena A (h_e1)', '', '', num(v.h_e__meter[0], 2), 'm'));
    filas.push(fila(I, 'Altura efectiva de la antena B (h_e2)', '', '', num(v.h_e__meter[1], 2), 'm'));
    filas.push(fila(I, 'Distancia al horizonte desde A (d_L1)', '', '', num(v.d_hzn__meter[0] / 1000, 3), 'km'));
    filas.push(fila(I, 'Distancia al horizonte desde B (d_L2)', '', '', num(v.d_hzn__meter[1] / 1000, 3), 'km'));
    filas.push(fila(I, 'Ángulo de horizonte en A (θ1)', '', '', num(v.theta_hzn[0] * 1000, 3), 'mrad'));
    filas.push(fila(I, 'Ángulo de horizonte en B (θ2)', '', '', num(v.theta_hzn[1] * 1000, 3), 'mrad'));
    filas.push(fila(I, 'Horizonte en tierra lisa (d_Ls)', 'd_Ls = √(2·h_e1·a_e) + √(2·h_e2·a_e)', '', num(c.d_sML__meter / 1000, 3), 'km'));
    filas.push(fila(I, 'Modo de propagación', '', '', det.modoTexto, '', false));
    filas.push(fila(I, 'Atenuación de referencia (A_ref)', F('itm-aref'), S('itm-aref'), num(v.A_ref__db, 3), 'dB'));
    filas.push(fila(I, 'Pérdidas en espacio libre del ITM (L_bf)', F('itm-afs'), S('itm-afs'), num(v.A_fs__db, 3), 'dB'));
    filas.push(fila(I, 'Corrección climática del valor mediano (V_med)', '', '', num(v.V_med__db, 3), 'dB'));
    filas.push(fila(I, 'Desviación por el porcentaje de tiempo (Y_T)', 'Y_T = σ_T · z_T', `z_T = ${numT(v.z_T, 4)}`, num(v.Y_R__db, 3), 'dB'));
    filas.push(fila(I, 'Desviación por situaciones (Y_S)', '', `z_S = ${numT(v.z_S, 4)}`, num(v.Y_S__db, 3), 'dB'));
    filas.push(fila(I, 'Atenuación sobre el espacio libre (A)', F('itm-variabilidad'), S('itm-variabilidad'), num(v.corregida__db, 3), 'dB'));
    filas.push(fila(I, 'Avisos del modelo', '', '', det.avisos.length ? det.avisos.join(' ') : 'Ninguno', '', false));
  }

  // 6. Presupuesto
  const P = det ? 'Presupuesto con Longley–Rice' : 'Presupuesto en espacio libre';
  if (det) filas.push(fila(P, 'Pérdidas en espacio libre (referencia, UIT-R P.525)', '', '', num(perdidasEspacioLibre(dKm, e.fMHz), 2), 'dB'));
  filas.push(fila(P, `Pérdidas de propagación · ${modelo.nombre}`, F('perdida'), S('perdida'), num(resModelo.perdida, 2), 'dB'));
  if (ctx.gases) {   // versión 1.5
    const g = ctx.gases;
    filas.push(fila(P, 'Temperatura del aire (T)', '', g.origen, num(g.T, 2), 'K'));
    filas.push(fila(P, 'Densidad de vapor de agua (ρ)', '', g.origen, num(g.rho, 3), 'g/m³'));
    filas.push(fila(P, 'Presión total (P.835-7)', 'P = 1013,25·(288,15/(288,15 − 6,5·h))^(−34,1632/6,5)', `h = ${numT(g.altKm, 3)} km`, num(g.P, 2), 'hPa'));
    filas.push(fila(P, 'Atenuación específica del oxígeno (γo, P.676-13)', '', '', num(g.go, 5), 'dB/km'));
    filas.push(fila(P, 'Atenuación específica del vapor de agua (γw, P.676-13)', '', '', num(g.gw, 5), 'dB/km'));
    filas.push(fila(P, 'Atenuación por gases (Aa)', textoPlano(paso('gases').formula), textoPlano(paso('gases').sustitucion), num(g.A, 3), 'dB'));
  }
  filas.push(fila(P, 'PIRE', F('pire'), S('pire'), num(pres.pire, 2), 'dBm'));
  filas.push(fila(P, 'Potencia recibida (P_rx)', F('prx'), S('prx'), num(pres.prx, 2), 'dBm'));
  filas.push(fila(P, 'Margen respecto a la sensibilidad (M)', F('margen'), S('margen'), num(pres.margen, 2), 'dB'));
  filas.push(fila(P, 'Evaluación del presupuesto', 'M ≥ 0 dB', `M = ${numT(pres.margen, 2)} dB`,
    pres.margen < 0 ? 'Insuficiente: no alcanza la sensibilidad'
      : det ? `Suficiente según Longley–Rice durante el ${numT(resModelo.parametros.tiempo, Number.isInteger(resModelo.parametros.tiempo) ? 0 : 1)} % del tiempo (incluye el relieve)`
      : (an && an.estado !== 'despejado' ? 'Suficiente solo en espacio libre: el trayecto no está despejado (ver difracción)' : 'Suficiente: la señal supera la sensibilidad'), '', false));

  // 7. Despeje de Fresnel
  if (an) {
    const R = 'Despeje de Fresnel';
    filas.push(fila(R, 'Radio de la 1.ª zona de Fresnel en el punto medio (r1)', F('r1medio'), S('r1medio'), num(an.r1Medio, 2), 'm'));
    filas.push(fila(R, 'Flecha de la Tierra en el punto medio (h)', F('flecha'), S('flecha'), num(an.flechaMedio, 2), 'm'));
    const p = an.peor;
    if (p) {
      filas.push(fila(R, 'Distancia del transmisor (A) al punto más comprometido (d1)', '', '', num(p.d / 1000, 3), 'km'));
      filas.push(fila(R, 'Distancia del punto más comprometido al receptor (d2)', 'd2 = d − d1', `d2 = ${numT(an.D / 1000, 3)} − ${numT(p.d / 1000, 3)}`, num((an.D - p.d) / 1000, 3), 'km'));
      filas.push(fila(R, 'Cota del terreno en el punto más comprometido (z)', '', '', num(p.z, 2), 'm'));
      filas.push(fila(R, 'Flecha de la Tierra en ese punto (h)', 'h = d1 · d2 / (2 · k · R)',
        isFinite(e.k) ? `h = ${numT(p.d / 1000, 3)} km · ${numT((an.D - p.d) / 1000, 3)} km / (2 · ${numT(e.k, 3)} · ${numT(R_TIERRA_KM, 0)} km) · 1000 m/km` : 'k = ∞ → h = 0',
        num(p.flecha, 3), 'm'));
      filas.push(fila(R, 'Altura de la línea de visión en ese punto (y_LOS)', 'y_LOS = y_A + (y_B − y_A) · d1 / d',
        `y_LOS = ${numT(an.yA, 2)} + (${numT(an.yB, 2)} − ${numT(an.yA, 2)}) · ${numT(p.d / 1000, 3)} / ${numT(an.D / 1000, 3)}`, num(p.los, 2), 'm'));
      filas.push(fila(R, 'Radio de la 1.ª zona de Fresnel en ese punto (r1)', 'r1 = √(λ · d1 · d2 / d)',
        `r1 = √(${numT(299792458 / (e.fMHz * 1e6), 5)} m · ${numT(p.d, 1)} m · ${numT(an.D - p.d, 1)} m / ${numT(an.D, 1)} m)`, num(p.r1, 2), 'm'));
      // Versión 1.8.3: con árboles y edificios del LiDAR, la cota que se compara es la del obstáculo (z + o)
      const o = p.zEf - p.flecha - p.z;
      if (o > 0.001) {
        filas.push(fila(R, `Altura sobre el suelo de ${p.causa === 'vegetacion' ? 'los árboles' : 'el edificio'} en ese punto (o, LiDAR del IGN)`, '', '', num(o, 2), 'm'));
        filas.push(fila(R, 'Despeje sobre el obstáculo (c)', 'c = y_LOS − (z + o + h)', `c = ${numT(p.los, 2)} − (${numT(p.z, 2)} + ${numT(o, 2)} + ${numT(p.flecha, 3)})`, num(p.despeje, 2), 'm'));
      } else filas.push(fila(R, 'Despeje sobre el relieve (c)', 'c = y_LOS − (z + h)', `c = ${numT(p.los, 2)} − (${numT(p.z, 2)} + ${numT(p.flecha, 3)})`, num(p.despeje, 2), 'm'));
      filas.push(fila(R, 'Despeje relativo (c / r1)', 'c / r1 · 100', `${numT(p.despeje, 2)} / ${numT(p.r1, 2)} · 100`, num(p.relacion * 100, 1), '% de r1'));
      const req = 0.6 * p.r1;
      filas.push(fila(R, 'Despeje necesario para el 60 %', '0,6 · r1', `0,6 · ${numT(p.r1, 2)}`, num(req, 2), 'm'));
      const dif = p.despeje - req;
      filas.push(fila(R, dif >= 0 ? 'Sobra respecto al 60 % de despeje' : 'Falta para cumplir el 60 % de despeje',
        'c − 0,6 · r1', `${numT(p.despeje, 2)} − ${numT(req, 2)}`, num(dif, 2), 'm'));
    }
    const ev = { despejado: 'Despejado: se cumple el 60 % de la 1.ª zona de Fresnel', fresnel: 'Fresnel invadido: hay visión directa pero no se cumple el 60 %', obstruido: 'Sin visión directa: el relieve corta la línea de visión' }[an.estado];
    filas.push(fila(R, 'Evaluación del despeje', 'c / r1 ≥ 0,6 en todo el trayecto', p ? `mínimo c / r1 = ${numT(p.relacion, 3)}` : '', ev, '', false));
    filas.push(fila(R, 'Tramos que invaden el 60 %', '', '', String(an.invasiones.length), '', true));
    an.invasiones.forEach((t, i) => filas.push(fila(R, `Tramo invadido ${i + 1}`, '', '',
      `${numT(t.desde / 1000, 3)} a ${numT(t.hasta / 1000, 3)} km desde A${t.obstruye ? ' (corta la línea de visión)' : ''}`, '', false)));
  }
  // 7 bis. Altura mínima de las antenas para despejar el 60 % (versión 1.4)
  const alt = ctx.alt;
  if (an && alt?.b && alt.a && alt.igual) {
    const H = 'Altura mínima de las antenas (60 % de r1)';
    const txt = (x) => (x <= 0 ? 'cualquier altura (≥ 0 m)' : num(x, 2));
    const donde = (p) => `${numT(p.d / 1000, 3)} km desde A (cota ${numT(p.z, 1)} m)`;
    filas.push(fila(H, 'Antena B con A a su altura actual (h_B,mín)', F('altmin'), S('altmin'), txt(alt.b.h), 'm', alt.b.h > 0));
    filas.push(fila(H, 'Punto que limita la altura de B', '', '', donde(alt.b.punto), '', false));
    filas.push(fila(H, 'Antena A con B a su altura actual (h_A,mín)', 'y_A,mín = máx [(z + h + 0,6·r1 − y_B·t) / (1 − t)]; h_A,mín = y_A,mín − z_A', '', txt(alt.a.h), 'm', alt.a.h > 0));
    filas.push(fila(H, 'Punto que limita la altura de A', '', '', donde(alt.a.punto), '', false));
    filas.push(fila(H, 'Misma altura en A y en B (h_mín)', 'h_mín = máx [z + h + 0,6·r1 − z_A·(1 − t) − z_B·t]', '', txt(alt.igual.h), 'm', alt.igual.h > 0));
    filas.push(fila(H, 'Punto que limita la misma altura en A y B', '', '', donde(alt.igual.punto), '', false));
  }
  // 8. Difracción (solo sin Longley–Rice) y evaluación global. Versión 1.7.7: uno o dos obstáculos
  //    (UIT-R P.526-16 § 4.1 y § 4.3), con la lista de obstáculos y la comparación de métodos.
  const dif = ctx.dif;
  if (an && an.peor && dif) {
    const G = 'Difracción (UIT-R P.526-16)';
    const sec = dif.secundario;
    if (dif.obstaculos) {
      filas.push(fila(G, 'Obstáculos con ν > −0,78 (criterio de la app)', '', '', String(dif.n), ''));
      dif.obstaculos.forEach((o, k) => {
        const c = o.cima;
        const papel = an.peor.i >= o.desde && an.peor.i <= o.hasta ? 'principal' : sec && sec.k >= o.desde && sec.k <= o.hasta ? 'secundario' : 'no entra en el cálculo';
        filas.push(fila(G, `Obstáculo O${k + 1} (${papel}): d1 = ${numT(c.d1 / 1000, 3)} km, d2 = ${numT(c.d2 / 1000, 3)} km, h = ${numT(c.h, 2)} m, ν = ${numT(c.nu, 3)}`, 'J(ν) (ec. 31)', '', num(c.J, 2), 'dB'));
      });
    }
    filas.push(fila(G, 'Altura del obstáculo principal sobre la línea de visión (h = −c)', 'h = −c', `h = −(${numT(an.peor.despeje, 2)})`, num(dif.h, 2), 'm'));
    filas.push(fila(G, 'Parámetro de difracción del principal (ν)', F('nu'), S('nu'), num(dif.nu, 4), ''));
    if (sec) {
      filas.push(fila(G, 'Pérdida del obstáculo principal (L1)', F('difraccion'), S('difraccion'), num(dif.L1, 2), 'dB'));
      filas.push(fila(G, `Obstáculo secundario: h'2 = ${numT(sec.hPrima, 2)} m sobre el subtrayecto, ν' = ${numT(sec.nu, 3)} (L2)`, F('dif-sec'), S('dif-sec'), num(sec.L2, 2), 'dB'));
      filas.push(fila(G, 'Corrección por la separación de los filos (Tc)', F('dif-tc'), S('dif-tc'), num(sec.Tc, 2), 'dB'));
      filas.push(fila(G, 'Pérdida por difracción de los dos obstáculos (J)', F('dif-total'), S('dif-total'), num(dif.J, 2), 'dB'));
    } else {
      filas.push(fila(G, 'Pérdida por difracción (J)', F('difraccion'), S('difraccion'), num(dif.J, 2), 'dB'));
    }
    filas.push(fila(G, 'Potencia recibida con difracción (P_rx,d)', 'P_rx,d = P_rx − J', `P_rx,d = ${numT(pres.prx, 2)} − ${numT(dif.J, 2)}`, num(pres.prx - dif.J, 2), 'dBm'));
    filas.push(fila(G, 'Margen con difracción (M_d)', 'M_d = M − J', `M_d = ${numT(pres.margen, 2)} − ${numT(dif.J, 2)}`, num(pres.margen - dif.J, 2), 'dB'));
    // Comparación didáctica de métodos (no entra en el margen)
    const cmp = dif.comparacion;
    if (cmp && dif.L1 > 0) {
      const C = 'Difracción: comparación de métodos (no entra en el margen)';
      if (cmp.epstein) filas.push(fila(C, `Epstein–Peterson con Lc (P.526-16 ec. 39–40)${cmp.epstein.valida ? '' : '; fuera de su validez (L1 o L2 < 15 dB)'}`, 'L = L1 + L2 + Lc; Lc = 10·log[(a+b)(b+c) / (b(a+b+c))]', `L = ${numT(cmp.epstein.L1, 2)} + ${numT(cmp.epstein.L2, 2)} + ${numT(cmp.epstein.Lc, 2)}`, num(cmp.epstein.L, 2), 'dB'));
      if (cmp.deygout) filas.push(fila(C, 'Deygout sin corrección (pesimista)', 'L = L1 + L2', `L = ${numT(cmp.deygout.L1, 2)} + ${numT(cmp.deygout.L2, 2)}`, num(cmp.deygout.L, 2), 'dB'));
      if (cmp.bullington) {
        filas.push(fila(C, 'Bullington (P.526-16 § 4.5.1, ec. 57)', 'Lb = Luc + [1 − exp(−Luc/6)]·(10 + 0,02·d)', `Luc = ${numT(cmp.bullington.Luc, 2)}; d = ${numT(an.D / 1000, 3)} km`, num(cmp.bullington.Lb, 2), 'dB'));
        filas.push(fila(C, 'Bullington sin corrección (el más optimista)', `Luc = J(νb) (ec. ${cmp.bullington.caso === 1 ? '52' : '56'})`, `νb = ${numT(cmp.bullington.nub, 3)}`, num(cmp.bullington.Luc, 2), 'dB'));
      }
    }
  }
  const ev = evaluarEnlace(pres, an, dif, undefined, resModelo);
  filas.push(fila('Evaluación global', ev.titulo, '', '', ev.texto, '', false));

  // 8 bis. Disponibilidad (UIT-R P.530-19, versión 1.5) y objetivo de disponibilidad (1.7.2)
  const otras = sal ? filasDisponibilidad(ctx.disp) : [...filasDisponibilidad(ctx.disp), ...filasObjetivo(ctx.obj), ...filasCapacidad(ctx.cap)];
  for (const [ap, mag, fo, su, v, u, esNum = true] of otras) {
    filas.push(fila(ap, mag, fo, su, typeof v === 'number' ? sig(v) : v, u, esNum && typeof v === 'number'));
  }
  if (!sal) {
    // 9. Fuentes
    for (const x of FUENTES_BIBLIO) filas.push(fila('Fuentes', `${x.ref}. ${x.titulo}`, x.uso, '', x.url, '', false));
    return filas;
  }
  // En el pasivo, cada tramo sin su potencia emitida (la del tramo 2 viene del 1), su PIRE, su potencia recibida, su
  // margen ni su evaluación: están en el presupuesto único del enlace (como en Cálculos, QUITAR_PAS de app.js)
  const fuera = sal.tipo === 'pasivo' ? (r) => /^(PIRE|Potencia recibida|Margen|Evaluación del presupuesto|Evaluación global)/.test(r[1]) || r[0] === 'Evaluación global' || (sal.n === 2 && r[0] === 'Potencia') : () => false;
  const pre = `${sal.tipo === 'pasivo' ? 'Tramo' : 'Salto'} ${sal.n} (${sal.nombres[0]} → ${sal.nombres[1]}) · `;
  return filas.filter((r) => !fuera(r)).map((r) => { const x = [pre + r[0], ...r.slice(1)]; x.numericas = r.numericas; return x; });
}
const sig = (x) => (x !== 0 && Math.abs(x) < 0.001 ? x.toExponential(4).replace('.', ',') : num(x, 4));

// ---------------------------------------------------------------------
// Versión 1.7.7 (R8): informe con el repetidor A–R–B. Cabecera del enlace, cada salto (activo) o tramo
// (pasivo) con sus apartados de siempre y, al final, el enlace: los pasos de la combinación (repetidor.js),
// el objetivo de disponibilidad, la capacidad, la evaluación y las fuentes.
// ctxR = { a, b, r, tipo, saltos: [ctx del salto 1, ctx del salto 2], rep, pasos, obj, cap, ejemplo, fecha }
// ---------------------------------------------------------------------
export function filasInformeRepetidor(ctxR) {
  const { a, b, r, tipo, saltos, rep, pasos = [], ejemplo, fecha = new Date() } = ctxR;
  const cab = ['apartado', 'magnitud', 'fórmula', 'sustitución numérica', 'valor', 'unidad'];
  cab.numericas = [];
  const filas = [cab];
  const T = 'Informe';
  filas.push(fila(T, 'Aplicación', '', '', `${NOMBRE} ${VERSION}`, '', false));
  filas.push(fila(T, 'Autor de la aplicación', '', '', `${AUTOR} · ${LICENCIA} · Safe Creative ${REGISTRO}`, '', false));
  filas.push(fila(T, 'Fecha y hora de exportación', '', '', fecha.toLocaleString('es-ES'), '', false));
  if (ejemplo) filas.push(fila(T, 'Ejemplo o ejercicio', '', '', ejemplo, '', false));
  filas.push(fila(T, 'Enlace', '', '', `${a.nombre || 'A'} → ${r.nombre || 'R'} → ${b.nombre || 'B'}`, '', false));
  filas.push(fila(T, 'Repetidor', '', '', tipo === 'pasivo' ? 'Pasivo (dos antenas unidas por un latiguillo): un solo receptor, en B' : 'Activo: dos saltos con receptor en R y en B', '', false));
  filas.push(fila(T, 'Longitud del recorrido A–R–B (d₁ + d₂)', '', '', num(rep.dKm, 4), 'km'));
  filas.push(fila(T, 'Latitud de R', '', '', num(r.lat, 6), '° (ETRS89/WGS84)'));
  filas.push(fila(T, 'Longitud de R', '', '', num(r.lon, 6), '° (ETRS89/WGS84)'));
  saltos.forEach((x, i) => filas.push(...filasInforme(x, { salto: { n: i + 1, tipo, nombres: x.nombres } })));
  // El enlace: pasos de la combinación, con su resultado en la columna «valor»
  const E = tipo === 'pasivo' ? 'Enlace con repetidor pasivo A–R–B' : 'Enlace con repetidor activo A–R–B';
  for (const p of pasos.filter((q) => /^(rep|pas)-/.test(q.id))) {
    filas.push(fila(E, textoPlano(p.titulo), textoPlano(p.formula || ''), textoPlano(p.sustitucion || ''), textoPlano(p.resultado || ''), '', false));
  }
  for (const [ap, mag, fo, su, v, u, esNum = true] of [...filasObjetivo(ctxR.obj), ...filasCapacidad(ctxR.cap)]) {
    filas.push(fila(ap, mag, fo, su, typeof v === 'number' ? sig(v) : v, u, esNum && typeof v === 'number'));
  }
  if (rep.ev) filas.push(fila('Evaluación global del enlace', rep.ev.titulo, '', '', rep.ev.texto, '', false));
  for (const x of FUENTES_BIBLIO) filas.push(fila('Fuentes', `${x.ref}. ${x.titulo}`, x.uso, '', x.url, '', false));
  return filas;
}

// ---------------------------------------------------------------------
// Perfil completo: una fila por punto
// ---------------------------------------------------------------------
const ORIGEN = { mdt25: 'IGN MDT25', mdt200: 'IGN MDT200', copernicus: 'Copernicus GLO-90', plano: 'plano teórico', obstaculo: 'obstáculo teórico', pendiente: 'pendiente teórica' };

export function filasPerfil(an, perfil) {
  const cab = ['punto', 'distancia desde A (km)', 'latitud (°)', 'longitud (°)', 'cota del terreno (m)', 'origen de la cota',
    'flecha de la Tierra (m)', 'terreno + flecha (m)', 'línea de visión (m)', 'radio r1 (m)', 'límite del 60 % (m)',
    'despeje c (m)', 'despeje c/r1 (%)', 'invade el 60 %'];
  // Versión 1.8.3: con árboles y edificios, dos columnas más (las otras no cambian de sitio)
  const lidar = !!perfil.lidar;
  if (lidar) { cab.push('vegetación sobre el suelo (m)', 'edificios sobre el suelo (m)'); cab[7] = 'terreno u obstáculo + flecha (m)'; }
  cab.numericas = [];
  const filas = [cab];
  for (const p of an.puntos) {
    const pp = perfil.puntos[p.i];
    const extremo = p.i === 0 || p.i === an.puntos.length - 1;
    const r = [
      String(p.i), num(p.d / 1000, 4), num(pp.lat, 6), num(pp.lon, 6), num(p.z, 2), p.z == null ? 'sin dato' : (ORIGEN[pp.origen] || pp.origen || ''),
      num(p.flecha, 3), num(p.zEf, 2), num(p.los, 2), num(p.r1, 3), num(p.los - 0.6 * p.r1, 2),
      num(p.despeje, 2), p.relacion == null ? '' : num(p.relacion * 100, 1),
      p.relacion == null || extremo ? '' : (p.relacion < 0.6 ? 'Sí' : 'No'),
    ];
    r.numericas = [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12];
    if (lidar) { r.push(num(p.veg, 2), num(p.edif, 2)); r.numericas.push(14, 15); }
    filas.push(r);
  }
  return filas;
}

// Versión 1.7.7 (R8): perfil de los dos saltos o tramos, uno detrás de otro. Dos columnas más al principio:
// el salto y la distancia desde A por el recorrido A–R–B; «distancia desde A» pasa a ser desde el inicio del salto.
export function filasPerfilRepetidor(saltos, tipo = 'activo') {
  const filas = [];
  let base = 0;
  saltos.forEach((x, i) => {
    const sub = filasPerfil(x.an, x.perfil);
    if (i === 0) {
      const cab = [tipo === 'pasivo' ? 'tramo' : 'salto', 'distancia desde A por A–R–B (km)', ...sub[0].map((c) => (c === 'distancia desde A (km)' ? 'distancia desde el inicio del salto (km)' : c))];
      cab.numericas = [];
      filas.push(cab);
    }
    const nombre = `${i + 1} · ${x.nombres[0]}–${x.nombres[1]}`;
    for (let k = 1; k < sub.length; k++) {
      const p = x.an.puntos[k - 1];
      const r = [nombre, num((base + p.d) / 1000, 4), ...sub[k]];
      r.numericas = [1, ...sub[k].numericas.map((c) => c + 2)];
      filas.push(r);
    }
    base += x.an.D;
  });
  return filas;
}

// ---------------------------------------------------------------------
// Nombre de archivo y descarga
// ---------------------------------------------------------------------
export function nombreArchivo(tipo, a, b, fecha = new Date()) {
  const limpiar = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(.*?\)/g, '')
    .replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').slice(0, 3).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'X';
  const d = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  return `radioenlace_${tipo}_${limpiar(a.nombre)}-${limpiar(b.nombre)}_${d}.csv`;
}

export async function descargar(contenido, nombre, tipo = 'text/csv;charset=utf-8') {
  const blob = new Blob([contenido], { type: tipo });
  // En la app instalada en iPhone/iPad la descarga directa no siempre está
  // disponible: se usa el menú Compartir (Guardar en Archivos, Mail…).
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (instalada && esIOS && typeof File === 'function' && navigator.canShare) {
    const archivo = new File([blob], nombre, { type: tipo.split(';')[0] });
    if (navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: nombre }); return 'compartido'; }
      catch (err) { if (err.name === 'AbortError') return 'cancelado'; }
    }
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.rel = 'noopener';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'descargado';
}
