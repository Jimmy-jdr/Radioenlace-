/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// veredicto.js — Evaluación global y coherente del enlace.
// El margen en espacio libre solo vale si el trayecto está despejado:
// con Fresnel invadido o sin visión directa se descuenta la pérdida por
// difracción (UIT-R P.526-16: un obstáculo, § 4.1, o dos, § 4.3, desde la
// 1.7.7; antes, solo el obstáculo principal) antes de opinar.
// Con Longley–Rice (res.incluyeTerreno) el margen ya incluye el relieve:
// no se resta la difracción en filo de cuchillo.
// Textos sin HTML: sirven para la pantalla, el CSV y el PDF.
// =====================================================================
const fmt = (x, d = 1) => (x == null || !Number.isFinite(x) ? '—' : x.toFixed(d).replace('.', ',').replace('-', '−'));

/**
 * @param {{margen:number}} pres  presupuesto en espacio libre
 * @param {object|null} an        análisis del perfil (null si aún no hay perfil)
 * @param {object|null} dif       difracción (difraccion.js: uno o dos obstáculos; o solo {J})
 * @param {Function} f            formato de números
 * @param {object|null} res       resultado del modelo de propagación (Longley–Rice si incluyeTerreno)
 * @returns {{nivel:'bien'|'aviso'|'mal'|'pendiente', clave:string, titulo:string, texto:string, J:number, margenCorregido:number}}
 */
export function evaluarEnlace(pres, an, dif, f = fmt, res = null) {
  const M = pres.margen;
  if (an && res?.incluyeTerreno) return evaluarITM(M, an, res, f);
  if (!an) {
    return M >= 0
      ? { nivel: 'pendiente', clave: 'sin-perfil', titulo: 'Nivel suficiente en espacio libre', texto: `Margen de ${f(M, 1)} dB sin tener en cuenta el relieve. Falta el perfil del terreno para comprobar el despeje.`, J: 0, margenCorregido: M }
      : { nivel: 'mal', clave: 'sin-perfil', titulo: 'Nivel insuficiente', texto: `Faltan ${f(-M, 1)} dB para alcanzar la sensibilidad incluso en espacio libre.`, J: 0, margenCorregido: M };
  }
  const J = dif?.J ?? 0;
  const Mc = M - J;
  const qd = queDifraccion(dif);
  const mas = dif?.fuera > 0 ? ` Hay ${dif.n} obstáculos y la norma combina como máximo dos.` : '';
  const r = { J, margenCorregido: Mc, clave: an.estado };
  // Versión 1.8.3: lo que invade es vegetación (árboles del LiDAR): cuenta en el despeje pero la app no suma su pérdida
  // Versión 1.8.5: redacción más exacta (criterio de la app): no es que la vegetación no atenúe, sino que su
  // atenuación (UIT-R P.833-10) necesita datos (especie, densidad, humedad, profundidad, frecuencia) que la app no tiene
  if (an.estado !== 'despejado' && an.peor?.causa === 'vegetacion') {
    const corta = an.estado === 'obstruido';
    const base = `${corta ? 'Los árboles tapan la línea de visión' : 'Los árboles invaden la 1.ª zona de Fresnel'} (LiDAR del IGN). La app no calcula la atenuación de los árboles, porque depende de la especie, la densidad, la humedad, los metros de arbolado que cruza el haz y la frecuencia (UIT-R P.833-10), datos que no tiene; puede ser alta, sobre todo en frecuencias altas y con hojas: conviene subir las antenas o evitar los árboles.`;
    return Mc >= 0
      ? { ...r, nivel: 'aviso', titulo: corta ? 'Dudoso: árboles en la línea de visión' : 'Viable con reservas: árboles en la zona de Fresnel', texto: `${base} Sin contar la vegetación${J > 0 ? `, con ${qd} (${f(J, 1)} dB),` : ''} el margen es de ${f(Mc, 1)} dB.` }
      : { ...r, nivel: 'mal', titulo: 'Enlace no viable', texto: `${base} Incluso sin contar la vegetación faltan ${f(-Mc, 1)} dB.` };
  }
  if (an.estado === 'despejado') {
    return Mc >= 0
      ? { ...r, nivel: 'bien', titulo: 'Enlace viable', texto: `Trayecto despejado (≥ 60 % de r1) y margen de ${f(Mc, 1)} dB sobre la sensibilidad.` }
      : { ...r, nivel: 'mal', titulo: 'Nivel insuficiente', texto: `El trayecto está despejado, pero faltan ${f(-Mc, 1)} dB para alcanzar la sensibilidad.` };
  }
  if (an.estado === 'fresnel') {
    return Mc >= 0
      ? { ...r, nivel: 'aviso', titulo: 'Viable con reservas', texto: `El relieve invade la 1.ª zona de Fresnel: ${qd} resta ${f(J, 1)} dB y el margen queda en ${f(Mc, 1)} dB. Conviene subir las antenas.${mas}` }
      : { ...r, nivel: 'mal', titulo: 'Enlace no viable', texto: `El relieve invade la 1.ª zona de Fresnel: con ${qd} (${f(J, 1)} dB) faltan ${f(-Mc, 1)} dB.${mas}` };
  }
  // Versión 1.7.7: con la pérdida de uno o dos obstáculos de la P.526-16 (antes: «un único filo de cuchillo suele ser optimista»)
  return Mc >= 0
    ? { ...r, nivel: 'aviso', titulo: 'Dudoso: sin visión directa', texto: `El relieve corta la línea de visión. Con ${qd} (${f(J, 1)} dB) el margen sería ${f(Mc, 1)} dB, pero los filos de cuchillo no tienen en cuenta la forma redondeada del relieve, que añade pérdida, y un enlace fijo sin visión directa es poco estable: no se recomienda.${mas}` }
    : { ...r, nivel: 'mal', titulo: 'Enlace no viable', texto: `El relieve corta la línea de visión: con ${qd} (${f(J, 1)} dB) faltan ${f(-Mc, 1)} dB.${mas}` };
}

// Versión 1.7.7: qué difracción se ha restado, para el texto del veredicto
function queDifraccion(dif) {
  if (!dif || dif.n == null) return 'la difracción estimada';            // pasivo (suma de tramos) o datos antiguos
  if (dif.metodo === 'dos-filos') return 'la difracción de dos obstáculos según la UIT-R P.526-16 § 4.3';
  return 'la difracción del obstáculo principal según la UIT-R P.526-16 § 4.1';
}

// Evaluación con Longley–Rice: el margen ya tiene en cuenta el relieve
function evaluarITM(M, an, res, f) {
  const t = res.parametros?.tiempo ?? 50;
  const cuando = t === 50 ? 'en el valor mediano (50 % del tiempo)' : `durante el ${f(t, Number.isInteger(t) ? 0 : 1)} % del tiempo`;
  const r = { J: 0, margenCorregido: M, clave: an.estado };
  if (M < 0) {
    return { ...r, nivel: 'mal', titulo: an.estado === 'despejado' ? 'Nivel insuficiente' : 'Enlace no viable',
      texto: `Según Longley–Rice faltan ${f(-M, 1)} dB para alcanzar la sensibilidad ${cuando}.` };
  }
  if (an.estado === 'despejado') {
    return { ...r, nivel: 'bien', titulo: 'Enlace viable', texto: `Trayecto despejado (≥ 60 % de r1) y margen de ${f(M, 1)} dB según Longley–Rice ${cuando}.` };
  }
  if (an.estado === 'fresnel') {
    return { ...r, nivel: 'aviso', titulo: 'Viable con reservas', texto: `El relieve invade la 1.ª zona de Fresnel. Longley–Rice ya incluye su efecto y deja un margen de ${f(M, 1)} dB ${cuando}. Conviene subir las antenas.` };
  }
  return { ...r, nivel: 'aviso', titulo: 'Dudoso: sin visión directa', texto: `El relieve corta la línea de visión. Longley–Rice estima un margen de ${f(M, 1)} dB ${cuando}, pero un enlace fijo sin visión directa es poco estable: no se recomienda.` };
}
