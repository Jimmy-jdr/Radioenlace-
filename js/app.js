/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// app.js — Interfaz: une el mapa, los datos, el perfil y los cálculos
// =====================================================================
import * as R from './radio.js';
import { obtenerPerfil, FUENTES } from './terreno.js';
import { cargarObstaculos, aplicarCrecimiento, resumenObstaculos, MAX_CRECIMIENTO, FUENTE as FUENTE_LIDAR } from './obstaculos.js';
import { MODELOS, obtenerModelo, parametrosITM, ITM_DEFECTO } from './modelos.js';
import { NOMBRE, VERSION, URL_REGISTRO, REGISTRO } from './version.js';
import { CLIMAS, SUELOS } from './itm.js';
import { Mapa } from './mapa.js';
import { GraficoPerfil } from './perfil.js';
import { construirPasos } from './explicacion.js';
import { EJEMPLOS } from './ejemplos.js';
import { filasInforme, filasPerfil, filasInformeRepetidor, filasPerfilRepetidor, aCSV, nombreArchivo, descargar } from './informe.js';
import { generarPDF, generarDXFPerfil, generarDXFPlanta, generarKML, nombrePlano, generarPDFRepetidor, generarDXFPerfilRepetidor, generarDXFPlantaRepetidor, generarKMLRepetidor, EXAGERACIONES, OCUPA_MIN, escalasPerfil, textoExag } from './planos.js';
import { evaluarEnlace } from './veredicto.js';
import { FUENTES_BIBLIO } from './fuentes.js';
import { iniciarCobertura } from './cobertura-ui.js';
import { normalizarCobertura, COB_DEFECTO } from './cobertura.js';
import { iniciarEjercicios } from './ejercicios-ui.js';
import { paramAConfig, normalizarGenerado, normalizarEjCob, NIVELES_BASICA } from './ejercicios.js';
import { codificarDatos, decodificarDatos } from './enlace.js';
import { iniciarLineas } from './lineas-ui.js';
import { normalizarLinea, perdidasLinea } from './lineas.js';
import { iniciarDisponibilidad } from './disponibilidad-ui.js';
import { normalizarDisponibilidad, datosClima, calcularDisponibilidad, atenuacionGases, puntoMedio, pasosDisponibilidad } from './disponibilidad.js';
import { alturasMinimasP530 } from './p530.js';
import { iniciarCapacidad } from './capacidad-ui.js';
import { normalizarCapacidad, calcularCapacidad, pasosCapacidad } from './capacidad.js';
import { atmosferaReferencia } from './p676.js';
import * as DG from './diagramas.js';
import { campoLejanoM } from './apuntamiento.js';
import { antenasEnlace, hazDe } from './antenas.js';
import { difraccionMultiobstaculo } from './difraccion.js';
import { crearProyecto, leerProyecto, nombreProyecto, MAX_BYTES as MAX_PROYECTO } from './proyecto.js';
import { normalizarRepetidor, repetidorCompartible, saltosDesdeEstado, calcularSalto, combinarActivo, capacidadSaltos, pasosRepetidor, calcularPasivo, capacidadPasivo, pasosPasivo } from './repetidor.js';
import { iniciarDiagramas } from './diagramas-ui.js';
import { iniciarBusquedaR } from './busqueda-r-ui.js';
import { XPD_DEFECTO, dlDesdeGanancia } from './diagramas-norma.js';
import { OBJETIVOS, OBJETIVO_DEFECTO, OBJETIVO_MIN, OBJETIVO_MAX, normalizarObjetivo, tiempoAdmitido, evaluarObjetivo, pasosObjetivo, textoTiempo, textoPorcentaje, textoObjetivo, nombreObjetivo, normalizarF1703, objetivoF1703 } from './objetivo.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const CLAVE = 'radioenlace-pxp-v1';   // se conserva tras el cambio de nombre para no perder los datos guardados

// Números en formato español (coma decimal, signo menos tipográfico)
const f = (x, d = 2) => (x == null || !isFinite(x) ? '—'
  : x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−'));
const fe = (x, d) => (x == null || !isFinite(x) ? '' : String(+x.toFixed(d)).replace('.', ','));
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------
let estado = null;          // datos que introduce el usuario
let perfil = null;          // resultado de obtenerPerfil()
let analisis = null;
let controlDescarga = null;
let temporizador = 0;
let ultimoCalculo = null;
let ultimoContexto = null;  // lo que se exporta a CSV
let revelado = false;       // modo ejercicio: resultados visibles tras «Comprobar»
let avisoNinguno = false;   // aviso único al tocar el mapa con «Ninguno»
let cob = null;             // mapas de cobertura (cobertura-ui.js)
let ej = null;              // ejercicios aleatorios, de cobertura y código QR (ejercicios-ui.js, versión 1.4)
let lin = null;             // pérdidas de línea y accesorios (lineas-ui.js, versión 1.5)
let disp = null;            // disponibilidad P.530 y gases P.676 (disponibilidad-ui.js, versión 1.5)
let cap = null;             // capacidad según la modulación, ETSI EN 302 217-2 (capacidad-ui.js, versión 1.5)
let dia = null;             // diagramas de radiación y apuntamiento (diagramas-ui.js, versión 1.5.3)
let ultimoAntenas = null;   // ganancias hacia el otro extremo del último recálculo (versión 1.5.3)
let perfilesR = [null, null]; // versión 1.7.4: perfiles de los dos saltos del repetidor (A–R y R–B)
let ultimoRep = null;       // versión 1.7.4: resultado del enlace con repetidor del último recálculo
let busq = null;            // versión 1.7.8 (R6): búsqueda automática de la posición de R (busqueda-r-ui.js)
let ultimoHacesR = [];   // versión 1.7.7 (R8): haces de A, R y B para los planos con el repetidor
let configPendiente = null; // ?g=…: ejercicio aleatorio que espera el identificador del alumno
let avisoInicial = '';

// ---------------------------------------------------------------------
// Vista básica (versión 1.5.4; desde la 1.7.7, «para el nivel de Grado Medio de FP», sin «1.º IT»).
// Es una preferencia del dispositivo (no forma parte de los datos del enlace). Oculta sin borrar lo
// avanzado: con ella se calcula en espacio libre + difracción P.526, sin gases, con el criterio del 60 %
// y sin disponibilidad ni capacidad; lo elegido en la vista completa se conserva y vuelve al salir.
// Los enlaces y QR creados en esta vista llevan «vista=basica».
// ---------------------------------------------------------------------
const CLAVE_VISTA = 'radioenlace-vista-v1';
let vista = 'completa';
try { if (localStorage.getItem(CLAVE_VISTA) === 'basica') vista = 'basica'; } catch { /* sin almacenamiento */ }
let vistaDesdeEnlace = false;
const basica = () => vista === 'basica';
const modeloEf = () => (basica() ? 'espacio-libre' : estado.modelo);
const p530Ef = () => !basica() && estado.altcrit.criterio === 'p530';
const conVista = (url, b = basica()) => (b ? `${url}${url.includes('?') ? '&' : '?'}vista=basica` : url);
// Versión 1.7.4: repetidor activo A–R–B. Se aplica fuera de los ejercicios aleatorios y de cobertura (sus enunciados
// son enlaces A–B). Versión 1.7.6: el pasivo (vista completa) y el activo también en la vista básica (R7: con la potencia
// de A, la frecuencia del enlace y la sensibilidad de Datos); un pasivo guardado no se aplica en la básica (lo dice su nota).
// Versión 1.7.9 (R9): los ejercicios aleatorios de los niveles 12 y 13 son enlaces con repetidor activo.
const ejRep = () => estado.generado?.n >= 12;
const repEf = () => !!estado.r?.activo && !(basica() && estado.r.tipo === 'pasivo') && (!estado.generado || ejRep()) && !estado.ejcob;
const pasivoEf = () => repEf() && estado.r.tipo === 'pasivo';
const salto = () => (estado.r?.ver === 2 ? 2 : 1);   // salto que se ve en el perfil y en las tarjetas

const ALTCRIT_DEFECTO = { criterio: '60', obstaculo: 'aislado', clima: 'templado' };
function copiaEjemplo(id) {
  const e = EJEMPLOS[id];
  return JSON.parse(JSON.stringify({
    ejemplo: id, terreno: e.terreno, a: e.a, b: e.b, f: e.f, p: e.p, sens: e.sens, k: e.k, modelo: 'espacio-libre', colocar: 'ninguno',
    plano: { formato: 'A4', exag: 10 }, itm: { ...ITM_DEFECTO }, cobertura: { ...COB_DEFECTO },
    obstaculo: { d: 5, z: 50 }, pendiente: { a: 100, b: 300 }, altmin: 'b',
    disp: normalizarDisponibilidad(), gases: false, altcrit: { ...ALTCRIT_DEFECTO }, cap: normalizarCapacidad(),
    girada: false, xpd: XPD_DEFECTO, r: normalizarRepetidor(),
    lidar: { activo: false, crec: 0 },   // versión 1.8.3: árboles y edificios del LiDAR del IGN (desactivado por defecto)
  }));
}

// Enlaces: ?e=… (todas las versiones), ?z=… (comprimido, 1.4) y ?g=… (ejercicio aleatorio, 1.4)
async function estadoInicial() {
  const q = new URLSearchParams(location.search);
  const qv = q.get('vista');
  if (qv === 'basica' || qv === 'completa') {
    vista = qv;
    vistaDesdeEnlace = qv === 'basica';
    try { localStorage.setItem(CLAVE_VISTA, qv); } catch { /* sin almacenamiento */ }
  }
  if (q.get('g')) {
    configPendiente = paramAConfig(q.get('g'));
    if (!configPendiente) avisoInicial = 'El enlace del ejercicio no es válido.';
  }
  try {
    const d = await decodificarDatos(q);
    if (d) {
      const v = validar(d);
      // Versión 1.5.3 (D16): los diagramas de archivo no viajan; llega la ganancia ya calculada
      const fijos = ['a', 'b'].filter((x) => v[x].diag?.origen === 'fijo').map((x) => x.toUpperCase());
      if (fijos.length) avisoInicial = `El diagrama de radiación de ${fijos.length > 1 ? 'las antenas A y B' : `la antena ${fijos[0]}`} no se incluye en el enlace: se usa la ganancia hacia el otro extremo que calculó quien lo compartió (el enlace A–B da el mismo resultado).`;
      return v;
    }
  } catch (e) { avisoInicial = e.message?.startsWith('Este navegador') ? e.message : 'El enlace no es válido: se abren los últimos datos guardados.'; }
  try {
    const g = localStorage.getItem(CLAVE);
    if (g) return validar(JSON.parse(g));
  } catch { /* sin almacenamiento */ }
  return copiaEjemplo('talavera');
}

// Versión 1.8.5: número finito dentro de [lo, hi] (también si llega como texto: «40») o null
const numEn = (v, lo, hi) => (v === null || v === '' || typeof v === 'boolean' || typeof v === 'object' ? null
  : Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : null);

function validar(s) {
  const base = copiaEjemplo('talavera');
  if (!s || typeof s !== 'object' || !s.a || !s.b || typeof s.a !== 'object' || typeof s.b !== 'object') return base;
  // Versión 1.8.5: las coordenadas, en número y dentro de los límites de los campos; si no, el ejemplo
  for (const x of ['a', 'b']) if (numEn(s[x].lat, ...LIMITES[`${x}.lat`]) == null || numEn(s[x].lon, ...LIMITES[`${x}.lon`]) == null) return base;
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const r = { ...base, ...s, a: { ...base.a, ...obj(s.a) }, b: { ...base.b, ...obj(s.b) }, f: { ...base.f, ...obj(s.f) }, p: { ...base.p, ...obj(s.p) }, plano: { ...base.plano, ...obj(s.plano) } };
  // Versión 1.8.5: cada número de los datos con los mismos límites que su campo (un proyecto o un enlace dañados no
  // rompen la app: lo que no vale se sustituye por el valor del ejemplo de Talavera)
  for (const x of ['a', 'b']) {
    for (const k of ['lat', 'lon', 'h', 'g', 'l']) r[x][k] = numEn(r[x][k], ...LIMITES[`${x}.${k}`]) ?? base[x][k];
    r[x].nombre = typeof r[x].nombre === 'string' ? r[x].nombre.slice(0, 60) : base[x].nombre;
  }
  if (!['MHz', 'GHz'].includes(r.f.u)) r.f = { ...base.f };
  r.f.v = numEn(r.f.v, -Infinity, Infinity);
  if (r.f.v == null || R.aMHz(r.f.v, r.f.u) < 1 || R.aMHz(r.f.v, r.f.u) > 300000) r.f = { ...base.f };
  if (!['W', 'dBm'].includes(r.p.u)) r.p = { ...base.p };
  r.p.v = numEn(r.p.v, ...LIMITES['p.v']);
  if (r.p.v == null || (r.p.u === 'W' && r.p.v <= 0)) r.p = { ...base.p };
  r.sens = numEn(r.sens, ...LIMITES.sens) ?? base.sens;
  { const k = R.leerK(r.k); if (typeof r.k !== 'string' && typeof r.k !== 'number' || !(k > 0)) r.k = base.k; }
  if (!['A', 'B', 'R', 'ninguno'].includes(r.colocar)) r.colocar = 'ninguno';
  if (!['ign', 'plano', 'obstaculo', 'pendiente'].includes(r.terreno)) r.terreno = 'ign';
  // Versión 1.5: línea y accesorios de cada lado (sin ella, las pérdidas guardadas siguen como valor manual)
  r.a.linea = normalizarLinea(s.a?.linea);
  r.b.linea = normalizarLinea(s.b?.linea);
  // Versión 1.5.3: diagramas de radiación (guardados completos o, en un enlace, en forma compartible) y apuntamiento
  for (const x of ['a', 'b']) {
    const dg = s[x]?.diag;
    r[x].diag = dg && dg.v === 1 ? DG.normalizarDiagrama(dg) : DG.desdeCompartido(dg);
    const ap = s[x]?.apunt;
    r[x].apunt = ap?.modo === 'manual' && Number.isFinite(+ap.az) && Number.isFinite(+ap.el) && Math.abs(+ap.el) <= 90
      ? { modo: 'manual', az: ((+ap.az % 360) + 360) % 360, el: +ap.el } : { modo: 'auto' };
  }
  r.girada = s.girada === true;
  r.verHaz = s.verHaz === true;   // versión 1.5.6: haz de las antenas en el mapa
  r.xpd = Number.isFinite(+s.xpd) && s.xpd !== null && s.xpd !== '' && +s.xpd >= 0 && +s.xpd <= 60 ? +s.xpd : XPD_DEFECTO;
  r.obstaculo = { ...base.obstaculo, ...s.obstaculo };
  // Versión 1.8.3: árboles y edificios (LiDAR); los datos sin este campo quedan como antes (desactivado)
  r.lidar = { activo: s.lidar?.activo === true, crec: Number.isFinite(+s.lidar?.crec) ? Math.max(0, Math.min(MAX_CRECIMIENTO, +s.lidar.crec)) : 0 };
  if (numEn(r.obstaculo.d, ...LIMITES['obstaculo.d']) == null || numEn(r.obstaculo.z, ...LIMITES['obstaculo.z']) == null) r.obstaculo = { ...base.obstaculo };   // 1.8.5: con los límites del campo
  r.obstaculo = { d: +r.obstaculo.d, z: +r.obstaculo.z };
  // Versión 1.5.7: cotas de A y B del relieve teórico «pendiente uniforme» (nivel 10 de ejercicios)
  const pd = { ...base.pendiente, ...s.pendiente };
  r.pendiente = numEn(pd.a, ...LIMITES['pendiente.a']) != null && numEn(pd.b, ...LIMITES['pendiente.b']) != null ? { a: +pd.a, b: +pd.b } : { ...base.pendiente };   // 1.8.5: límites del campo
  if (!['a', 'b', 'igual'].includes(r.altmin)) r.altmin = 'b';
  // Versión 1.5: disponibilidad (P.530), gases (P.676) y criterio de despeje de la altura mínima
  r.disp = normalizarDisponibilidad(s.disp);
  // Versión 1.7.2: objetivo de disponibilidad (D1): un porcentaje o «según la UIT-R F.1703» (tramo de red y reparto)
  r.disp.objetivo = s.disp?.objetivo === 'f1703' ? 'f1703' : normalizarObjetivo(s.disp?.objetivo);
  r.disp.f1703 = normalizarF1703(s.disp?.f1703);
  r.gases = s.gases === true;
  r.cap = normalizarCapacidad(s.cap);
  const ac = { ...ALTCRIT_DEFECTO, ...(s.altcrit || {}) };
  r.altcrit = {
    criterio: ac.criterio === 'p530' ? 'p530' : '60',
    obstaculo: ac.obstaculo === 'extendido' ? 'extendido' : 'aislado',
    clima: ac.clima === 'tropical' ? 'tropical' : 'templado',
  };
  r.generado = normalizarGenerado(s.generado);
  r.ejcob = normalizarEjCob(s.ejcob);
  if (!r.generado) delete r.generado;
  if (!r.ejcob) delete r.ejcob;
  if (!['A4', 'A3'].includes(r.plano.formato)) r.plano.formato = 'A4';
  // (1.8.1: ×50, ×100 y 'auto'; los valores guardados por versiones anteriores siguen valiendo)
  r.plano.exag = r.plano.exag === 'auto' ? 'auto' : EXAGERACIONES.includes(+r.plano.exag) ? +r.plano.exag : 10;
  if (!MODELOS.some((m) => m.id === r.modelo && m.disponible)) r.modelo = 'espacio-libre';
  r.itm = parametrosITM(s.itm);
  r.cobertura = normalizarCobertura(s.cobertura);
  // Versión 1.7.4: repetidor activo (los datos guardados de versiones anteriores no lo tienen: sin repetidor)
  r.r = normalizarRepetidor(s.r);
  if (r.colocar === 'R' && !r.r.activo) r.colocar = 'ninguno';
  return r;
}

let borrandoDatos = false;   // Versión 1.8.5: mientras se borran los datos, no se vuelve a guardar nada
function guardar() {
  if (borrandoDatos) return;
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* modo privado */ }
}

const urlApp = () => `${location.origin}${location.pathname}`;
async function enlaceDe(datos) {
  const { clave, valor } = await codificarDatos(datos);
  return conVista(`${urlApp()}?${clave}=${valor}`);
}
// Ejercicio aleatorio: solo su configuración (?g=); ejercicio de cobertura: los datos
// sin el identificador ni las respuestas del alumno; si no, todos los datos.
async function enlaceCompartir() {
  if (estado.generado && estado.ejercicio) return ej.urlEjercicio(estado.generado);
  const { colocar, generado, ...datos } = estado;
  // Versión 1.5.3 (D16): los diagramas de norma viajan con sus parámetros; los de archivo, como la ganancia ya calculada
  for (const x of ['a', 'b']) {
    if (!estado[x].diag) continue;
    datos[x] = { ...datos[x], diag: DG.compartible(estado[x].diag, ultimoAntenas?.[x]?.g || { co: estado[x].g, x: estado[x].g - estado.xpd }) };
  }
  if (!estado.girada) delete datos.girada;
  // Versión 1.7.4: el repetidor solo viaja si está activo (los enlaces sin R son como los de la 1.7.3)
  const rc = repetidorCompartible(estado.r, ultimoAntenas?.ra ? { ra: ultimoAntenas.ra.g, rb: ultimoAntenas.rb.g } : null);
  if (rc) datos.r = rc; else delete datos.r;
  if (!estado.verHaz) delete datos.verHaz;
  if (estado.xpd === XPD_DEFECTO) delete datos.xpd;
  // Versión 1.7.2: el objetivo solo viaja si no es el de por defecto, y el tramo de la F.1703 solo si se usa
  if (estado.disp.objetivo !== 'f1703') {
    const { objetivo, f1703, ...resto } = datos.disp;
    datos.disp = normalizarObjetivo(objetivo) === OBJETIVO_DEFECTO ? resto : { ...resto, objetivo };
  }
  for (const x of ['a', 'b']) if (datos[x].apunt?.modo === 'auto') { const { apunt, ...resto } = datos[x]; datos[x] = resto; }
  if (datos.ejcob) {
    const { id, resp, bOrig, corregido, ...cfg } = datos.ejcob;
    if (bOrig) datos.b = { ...datos.b, ...bOrig };
    datos.ejcob = cfg;
  }
  return enlaceDe(datos);
}

// Entradas numéricas del estado (para leer/escribir el formulario)
function entradas() {
  const e = estado;
  return {
    fValor: e.f.v, fUnidad: e.f.u, fMHz: R.aMHz(e.f.v, e.f.u),
    pValor: e.p.v, pUnidad: e.p.u, ptxDbm: R.potenciaDbm(e.p.v, e.p.u),
    gtx: e.a.g, grx: e.b.g, ltx: e.a.l, lrx: e.b.l, sens: e.sens,
    hA: e.a.h, hB: e.b.h, k: R.leerK(e.k),
  };
}

// ---------------------------------------------------------------------
// Componentes
// ---------------------------------------------------------------------
const mapa = new Mapa($('#mapa'), {
  centro: { lat: 40.05, lon: -4.79 },
  zoom: 11,
  alTocar: (geo, idMarcador) => {
    // Solo se mueve el punto elegido en «Mover»; la selección no cambia sola
    if (estado.colocar !== 'A' && estado.colocar !== 'B' && estado.colocar !== 'R') {
      if (cob?.alTocarMapa(geo)) return;   // consulta de un píxel del mapa de cobertura
      if (!avisoNinguno) { avisoNinguno = true; toast(repEf() ? 'Para mover un punto, elige A, B o R en «Mover» y toca el mapa.' : 'Para mover un punto, elige A o B en «Mover» y toca el mapa.'); }
      return;
    }
    if (idMarcador) return; // tocar un marcador no lo mueve
    moverSitio(estado.colocar, geo, true);
  },
  alArrastrarMarcador: (id, geo) => moverSitio(id, geo, false),
  alSoltarMarcador: (id, geo) => moverSitio(id, geo, true),
});

const grafico = new GraficoPerfil($('#grafico'), f);

// Selector de modelos (la fase 2 aparece deshabilitada)
$('#modelo').innerHTML = MODELOS.map((m) => `<option value="${m.id}" ${m.disponible ? '' : 'disabled'}>${esc(m.nombre)}</option>`).join('');
$('#itm-clima').innerHTML = Object.entries(CLIMAS).map(([v, t]) => `<option value="${v}">${v} · ${esc(t)}</option>`).join('');
$('#itm-suelo').innerHTML = Object.entries(SUELOS).map(([v, s]) => `<option value="${v}">${esc(s.nombre)} · εr ${fe(s.epsilon, 0)}, σ ${fe(s.sigma, 3)} S/m</option>`).join('');
$('#ejemplo').innerHTML = '<option value="">Elegir ejemplo…</option>' +
  Object.entries(EJEMPLOS).map(([id, e]) => `<option value="${id}">${esc(e.titulo)}</option>`).join('') +
  '<option value="__aleatorio">Ejercicio aleatorio para clase…</option>';

// ---------------------------------------------------------------------
// Formulario ↔ estado
// ---------------------------------------------------------------------
const CAMPOS = [
  // [id del campo, ruta en el estado, decimales al mostrar]
  ['a-nombre', 'a.nombre'], ['b-nombre', 'b.nombre'],
  ['a-lat', 'a.lat', 6], ['a-lon', 'a.lon', 6], ['b-lat', 'b.lat', 6], ['b-lon', 'b.lon', 6],
  ['a-h', 'a.h', 1], ['b-h', 'b.h', 1], ['a-g', 'a.g', 2], ['b-g', 'b.g', 2], ['a-l', 'a.l', 2], ['b-l', 'b.l', 2],
  ['f-valor', 'f.v', 4], ['f-unidad', 'f.u'], ['p-valor', 'p.v', 4], ['p-unidad', 'p.u'],
  ['sens', 'sens', 2], ['k', 'k'], ['terreno', 'terreno'], ['obs-d', 'obstaculo.d', 3], ['obs-z', 'obstaculo.z', 1],
  ['pend-a', 'pendiente.a', 1], ['pend-b', 'pendiente.b', 1], ['lidar-crec', 'lidar.crec', 1], ['modelo', 'modelo'],
  ['itm-clima', 'itm.clima'], ['itm-n0', 'itm.n0', 0], ['itm-suelo', 'itm.suelo'], ['itm-pol', 'itm.pol'], ['itm-tiempo', 'itm.tiempo'],
];
const leerRuta = (ruta) => ruta.split('.').reduce((o, k) => o[k], estado);
const ponerRuta = (ruta, v) => { const ks = ruta.split('.'); const u = ks.pop(); ks.reduce((o, k) => o[k], estado)[u] = v; };

function escribirFormulario(excepto) {
  for (const [id, ruta, dec] of CAMPOS) {
    const el = document.getElementById(id);
    if (!el || el === excepto) continue;
    const v = leerRuta(ruta);
    if (el.id === 'k') {
      const opciones = [...el.options].map((o) => o.value);
      el.value = opciones.includes(String(v)) ? String(v) : 'otro';
      $('#k-otro').value = el.value === 'otro' ? String(v).replace('.', ',') : '';
      $('#k-otro-campo').hidden = el.value !== 'otro';
    } else el.value = dec != null ? fe(v, dec) : String(v);
    // Ejercicios de los niveles 5 y 6: las pérdidas calculadas de la línea no se enseñan hasta revelar
    if ((id === 'a-l' || id === 'b-l') && ocultando() && estado[id[0]].linea?.modo === 'calculada') el.value = '';
  }
  sincronizarDeslizadores();
  mostrarOpcionesModelo();
  mostrarObstaculo();
  escribirObjetivo();
  escribirRepetidor(excepto);
}
// Distancia y cota del obstáculo: solo con el relieve «plano con un obstáculo»; cotas de A y B: solo con la «pendiente»
function mostrarObstaculo() {
  $$('.obst-campo').forEach((el) => { el.hidden = estado.terreno !== 'obstaculo'; });
  $$('.pend-campo').forEach((el) => { el.hidden = estado.terreno !== 'pendiente'; });
  // Versión 1.8.3: árboles y edificios, solo con el relieve real; el crecimiento, solo con la opción activada
  $$('.lidar-campo').forEach((el) => { el.hidden = estado.terreno !== 'ign'; });
  $('#lidar-activo').checked = !!estado.lidar.activo;
  $('#lidar-crec-campo').hidden = estado.terreno !== 'ign' || !estado.lidar.activo;
}
// Versión 1.8.3: árboles y edificios del LiDAR. No en los ejercicios (todos los alumnos con los mismos datos).
const lidarActivo = () => estado.terreno === 'ign' && !!estado.lidar?.activo && !estado.ejercicio && !estado.ejcob && !estado.generado;
const conVegetacion = (puntos) => puntos.some((p) => p.veg > 0);
const claveTerreno = () => (estado.terreno === 'obstaculo' ? `obstaculo:${estado.obstaculo.d}:${estado.obstaculo.z}`
  : estado.terreno === 'pendiente' ? `pendiente:${estado.pendiente.a}:${estado.pendiente.b}` : estado.terreno === 'plano' ? 'plano' : lidarActivo() ? 'ign+lidar' : 'ign');

// Las opciones de Longley–Rice solo se ven con ese modelo elegido
function mostrarOpcionesModelo() {
  $('#itm-opciones').hidden = modeloEf() !== 'longley-rice';
}

function errorCampo(el, msg) {
  el.classList.toggle('invalido', !!msg);
  el.setAttribute('aria-invalid', msg ? 'true' : 'false');
  const ayuda = el.closest('.campo')?.querySelector('.error');
  if (ayuda) ayuda.textContent = msg || '';
}

const LIMITES = {
  'a.lat': [-85, 85], 'b.lat': [-85, 85], 'a.lon': [-180, 180], 'b.lon': [-180, 180],
  'a.h': [0, 500], 'b.h': [0, 500], 'a.g': [-10, 70], 'b.g': [-10, 70], 'a.l': [0, 100], 'b.l': [0, 100],
  'p.v': [-100, 100000], sens: [-160, 0], 'itm.n0': [250, 400], 'obstaculo.d': [0.001, 2000], 'obstaculo.z': [0, 9000],
  'pendiente.a': [-500, 9000], 'pendiente.b': [-500, 9000], 'lidar.crec': [0, MAX_CRECIMIENTO],
};

function alCambiarCampo(ev) {
  const el = ev.target;
  if (el.readOnly) return;   // pérdidas calculadas a partir de la línea (versión 1.5)
  if (el.id === 'k-otro') {
    const k = R.leerK(el.value);
    errorCampo(el, isFinite(k) && k > 0 ? '' : 'Escribe un número mayor que 0 (p. ej. 1,33)');
    if (isFinite(k) && k > 0) { estado.k = el.value.replace(',', '.'); recalcular(); }
    return;
  }
  const def = CAMPOS.find(([id]) => id === el.id);
  if (!def) return;
  const [, ruta, dec] = def;
  if (dec == null) {
    if (el.id === 'k') {
      $('#k-otro-campo').hidden = el.value !== 'otro';
      if (el.value === 'otro') { $('#k-otro').focus(); return; }
    }
    ponerRuta(ruta, el.value);
    if (ruta.startsWith('itm.')) estado.itm = parametrosITM(estado.itm);
    if (el.id === 'modelo') mostrarOpcionesModelo();
    if (el.id === 'terreno') { mostrarObstaculo(); pedirPerfil(0); return; }
    if (el.id === 'f-unidad' || el.id === 'p-unidad') sincronizarDeslizadores();
    recalcular();
    return;
  }
  const v = R.leerNumero(el.value);
  let msg = '';
  if (!isFinite(v)) msg = 'Escribe un número';
  else if (LIMITES[ruta] && (v < LIMITES[ruta][0] || v > LIMITES[ruta][1])) msg = `Valor fuera de rango (${LIMITES[ruta][0]} a ${LIMITES[ruta][1]})`;
  else if (ruta === 'f.v' && (R.aMHz(v, estado.f.u) < 1 || R.aMHz(v, estado.f.u) > 300000)) msg = 'Frecuencia entre 1 MHz y 300 GHz';
  else if (ruta === 'p.v' && estado.p.u === 'W' && v <= 0) msg = 'La potencia en W debe ser mayor que 0';
  errorCampo(el, msg);
  if (msg) return;
  ponerRuta(ruta, v);
  if (ruta.startsWith('obstaculo.') || ruta.startsWith('pendiente.')) { pedirPerfil(300); return; }
  if (/^[ab]\.(lat|lon)$/.test(ruta)) {
    const id = ruta[0].toUpperCase();
    moverSitio(id, { lat: estado[ruta[0]].lat, lon: estado[ruta[0]].lon }, true, el);
    return;
  }
  sincronizarDeslizadores();
  recalcular();
}

// Versión 1.8.2: sin manejadores en línea (la CSP no los admite): el formulario nunca se envía
$('#formulario').addEventListener('submit', (ev) => ev.preventDefault());
document.addEventListener('input', (ev) => { if (ev.target.closest('#formulario')) alCambiarCampo(ev); });
// Versión 1.8.3: incluir árboles y edificios (cambia el perfil: se vuelve a pedir)
$('#lidar-activo').addEventListener('change', (ev) => { estado.lidar.activo = ev.target.checked; mostrarObstaculo(); pedirPerfil(0); });
document.addEventListener('change', (ev) => { if (ev.target.matches('select') && ev.target.closest('#formulario')) alCambiarCampo(ev); });

// Distancia editable: mueve B sobre el mismo rumbo
$('#distancia').addEventListener('change', (ev) => {
  const d = R.leerNumero(ev.target.value);
  if (!(d > 0.01 && d < 2000)) { errorCampo(ev.target, 'Distancia entre 0,01 y 2000 km'); return; }
  errorCampo(ev.target, '');
  const rumbo = R.rumbo(estado.a, estado.b);
  moverSitio('B', R.destino(estado.a, rumbo, d), true);
  mapa.encuadrar([estado.a, estado.b], 40);
});

// ---------------------------------------------------------------------
// Deslizadores rápidos junto al perfil
// ---------------------------------------------------------------------
const F_MIN = Math.log10(30), F_MAX = Math.log10(100000); // 30 MHz – 100 GHz
function sincronizarDeslizadores() {
  // Versión 1.7.4: con el repetidor, las alturas de los extremos del salto que se ve
  const [I, D] = extremosSalto();
  // Versión 1.8.5: el lector de pantalla lee el valor con su unidad (aria-valuetext), no la posición del deslizador
  const poner = (id, valor, texto) => { const r = $(`#r-${id}`); r.value = valor; r.setAttribute('aria-valuetext', texto); $(`#v-${id}`).textContent = texto; };
  poner('ha', I.get(), `${f(I.get(), 0)} m`);
  poner('hb', D.get(), `${f(D.get(), 0)} m`);
  const fMHz = R.aMHz(estado.f.v, estado.f.u);
  poner('f', Math.round(((Math.log10(fMHz) - F_MIN) / (F_MAX - F_MIN)) * 1000), fMHz >= 1000 ? `${f(fMHz / 1000, 2)} GHz` : `${f(fMHz, 0)} MHz`);
}
$('#r-ha').addEventListener('input', (e) => { extremosSalto()[0].set(+e.target.value); escribirFormulario(); recalcular(); });
$('#r-hb').addEventListener('input', (e) => { extremosSalto()[1].set(+e.target.value); escribirFormulario(); recalcular(); });
$('#r-f').addEventListener('input', (e) => {
  let fMHz = Math.pow(10, F_MIN + (e.target.value / 1000) * (F_MAX - F_MIN));
  fMHz = fMHz >= 1000 ? Math.round(fMHz / 10) * 10 : Math.round(fMHz);
  estado.f = fMHz >= 1000 ? { v: +(fMHz / 1000).toFixed(2), u: 'GHz' } : { v: fMHz, u: 'MHz' };
  escribirFormulario(); recalcular();
});

// ---------------------------------------------------------------------
// Emplazamientos
// ---------------------------------------------------------------------
function ponerColocar(id) {
  estado.colocar = id;
  $$('.colocar button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  mapa.ponerEditable(id === 'A' || id === 'B' || id === 'R' ? id : null);
  guardar();
}
$$('.colocar button').forEach((b) => b.addEventListener('click', () => ponerColocar(b.dataset.id)));

// Versión 1.7.5: un punto de un ejemplo que se aleja más de 500 m de su sitio deja de llamarse como en el ejemplo
// (pasa a «A» o «B»). Un nombre escrito por el usuario no se toca; en los ejercicios no se cambia nada.
const RADIO_EJEMPLO_KM = 0.5;
function nombreTrasMover(id) {
  if ((id !== 'A' && id !== 'B') || estado.ejercicio || estado.generado || estado.ejcob) return null;
  const s = estado[id.toLowerCase()];
  for (const e of Object.values(EJEMPLOS)) {
    const o = e[id.toLowerCase()];
    if (o && s.nombre === o.nombre && R.distanciaKm(s, o) > RADIO_EJEMPLO_KM) { s.nombre = id; return o.nombre; }
  }
  return null;
}
// Ejemplo vigente: el elegido, mientras A y B sigan a menos de 500 m de sus puntos (si no, ya no es ese ejemplo)
function ejemploVigente() {
  const e = EJEMPLOS[estado.ejemplo];
  return e && ['a', 'b'].every((s) => R.distanciaKm(estado[s], e[s]) <= RADIO_EJEMPLO_KM) ? e : null;
}

function moverSitio(id, geo, definitivo, origen, opc = {}) {
  const s = estado[id.toLowerCase()];
  s.lat = +geo.lat.toFixed(6); s.lon = +geo.lon.toFixed(6);
  const renombrado = definitivo ? nombreTrasMover(id) : null;
  if (id === 'R') pintarMarcadores();
  else { mapa.ponerMarcador(id, s, id); mapa.ponerLinea(estado.a, estado.b, repEf() ? estado.r : null); }
  mapa.ponerPuntoCritico(null);
  escribirFormulario(origen);
  pintarDistancia();
  if (definitivo) pedirPerfil(origen ? 600 : 150);
  if (renombrado && !opc.silencioso) toast(`${id} está a más de 500 m de «${renombrado}»: ahora se llama ${id}. Puedes ponerle nombre en Datos.`);
  return renombrado;
}

function pintarDistancia() {
  const d = R.distanciaKm(estado.a, estado.b);
  if (document.activeElement !== $('#distancia')) $('#distancia').value = fe(d, 3);
  $('#rumbo').textContent = `${f(R.rumbo(estado.a, estado.b), 1)}°`;
  $('#resumen-distancia').textContent = `${f(d, d < 10 ? 2 : 1)} km`;
  if (repEf()) {   // versión 1.7.4: los dos saltos
    const d1 = R.distanciaKm(estado.a, estado.r), d2 = R.distanciaKm(estado.r, estado.b);
    $('#resumen-distancia').textContent = `${f(d1, d1 < 10 ? 2 : 1)} + ${f(d2, d2 < 10 ? 2 : 1)} km`;
  }
  $('#resumen-a').textContent = estado.a.nombre || 'A';
  $('#resumen-b').textContent = estado.b.nombre || 'B';
}

// ---------------------------------------------------------------------
// Relieve
// ---------------------------------------------------------------------
function pedirPerfil(espera = 300) {
  clearTimeout(temporizador);
  temporizador = setTimeout(descargarPerfil, espera);
}

async function descargarPerfil() {
  controlDescarga?.abort();
  const ctl = new AbortController();
  controlDescarga = ctl;
  if (repEf()) { await descargarPerfilesR(ctl); return; }   // versión 1.7.4: los dos saltos del repetidor
  const a = { ...estado.a }, b = { ...estado.b };
  if (R.distanciaKm(a, b) < 0.05) {
    grafico.mensaje('Los emplazamientos A y B están demasiado cerca. Separa los puntos en el mapa.');
    return;
  }
  const real = estado.terreno === 'ign';
  const clave = claveTerreno();
  $('#app').classList.add('cargando');
  grafico.mensaje(real ? 'Descargando el relieve del IGN…' : 'Preparando el perfil teórico…');
  try {
    const p = await obtenerPerfil(a, b, {
      modo: estado.terreno,
      obstaculo: { ...estado.obstaculo },
      cotas: { ...estado.pendiente },
      señal: ctl.signal,
      alProgreso: (x) => grafico.mensaje(`Descargando el relieve del IGN… ${Math.round(x * 100)} %`),
    });
    if (ctl.signal.aborted) return;
    if (clave === 'ign+lidar') await anadirObstaculos(p, ctl, (x) => grafico.mensaje(`Descargando los árboles y edificios (LiDAR del IGN)… ${Math.round(x * 100)} %`));
    if (ctl.signal.aborted) return;
    perfil = p;
    perfil.clave = clave;
    recalcular();
  } catch (e) {
    if (e.name === 'AbortError') return;
    perfil = null;
    grafico.mensaje(`No se pudo obtener el relieve: ${e.message}`);
    pintarFuente(null, [`No se pudo obtener el relieve (${e.message}). Comprueba la conexión a internet o elige el relieve «Plano teórico (ejercicios)».`]);
  } finally {
    if (controlDescarga === ctl) $('#app').classList.remove('cargando');
  }
}

// Versión 1.8.3: árboles y edificios del LiDAR sobre el perfil ya descargado (edificios en z; vegetación en veg0)
async function anadirObstaculos(p, ctl, alProgreso) {
  const r = await cargarObstaculos(p.puntos, { señal: ctl.signal, alProgreso });
  p.lidar = { peticiones: r.peticiones, errores: r.errores.length };
  p.avisos.push(...r.avisos);
  if (p.porFuente?.copernicus) p.avisos.push('Donde el relieve no es del IGN (fuera de España) no hay datos LiDAR: allí no se ven árboles ni edificios.');
}

// ---------------------------------------------------------------------
// Repetidor activo A–R–B (versión 1.7.4): perfiles de los dos saltos, datos de R y pintado
// ---------------------------------------------------------------------
// Relieves teóricos con el repetidor: el obstáculo está a d km de A a lo largo del recorrido A–R–B (en el
// salto 1 si d < d₁; si no, en el 2.º a d − d₁) y la pendiente uniforme va de la cota de A a la de B a lo
// largo del recorrido (la de R, interpolada con d₁/(d₁ + d₂)).
function terrenoSaltos(a, r, b) {
  const d1 = R.distanciaKm(a, r), d2 = R.distanciaKm(r, b);
  if (estado.terreno === 'obstaculo') {
    const o = estado.obstaculo;
    return [{ modo: 'obstaculo', obstaculo: { d: o.d, z: o.z } }, { modo: 'obstaculo', obstaculo: { d: o.d - d1, z: o.z } }];
  }
  if (estado.terreno === 'pendiente') {
    const p = estado.pendiente, zR = p.a + ((p.b - p.a) * d1) / (d1 + d2);
    return [{ modo: 'pendiente', cotas: { a: p.a, b: zR } }, { modo: 'pendiente', cotas: { a: zR, b: p.b } }];
  }
  return [{ modo: estado.terreno }, { modo: estado.terreno }];
}
async function descargarPerfilesR(ctl) {
  const a = { ...estado.a }, b = { ...estado.b }, r = { lat: estado.r.lat, lon: estado.r.lon };
  if (R.distanciaKm(a, r) < 0.05 || R.distanciaKm(r, b) < 0.05) {
    grafico.mensaje('El repetidor R está demasiado cerca de A o de B. Sepáralo en el mapa.');
    return;
  }
  const real = estado.terreno === 'ign';
  const clave = claveTerreno();
  const t = terrenoSaltos(a, r, b);
  $('#app').classList.add('cargando');
  grafico.mensaje(real ? 'Descargando el relieve del IGN de los dos saltos…' : 'Preparando los perfiles teóricos de los dos saltos…');
  const prog = [0, 0];
  try {
    const ps = await Promise.all([[a, r, t[0]], [r, b, t[1]]].map(([x, y, tt], i) => obtenerPerfil(x, y, {
      modo: tt.modo, obstaculo: tt.obstaculo, cotas: tt.cotas, señal: ctl.signal,
      alProgreso: (v) => { prog[i] = v; grafico.mensaje(`Descargando el relieve del IGN de los dos saltos… ${Math.round(((prog[0] + prog[1]) / 2) * 100)} %`); },
    })));
    if (ctl.signal.aborted) return;
    if (clave === 'ign+lidar') {
      const pr = [0, 0];
      await Promise.all(ps.map((p, i) => anadirObstaculos(p, ctl, (v) => { pr[i] = v; grafico.mensaje(`Descargando los árboles y edificios de los dos saltos… ${Math.round(((pr[0] + pr[1]) / 2) * 100)} %`); })));
      if (ctl.signal.aborted) return;
    }
    for (const p of ps) p.clave = clave;
    perfilesR = ps;
    recalcular();
  } catch (e) {
    if (e.name === 'AbortError') return;
    perfilesR = [null, null];
    grafico.mensaje(`No se pudo obtener el relieve: ${e.message}`);
    pintarFuente(null, [`No se pudo obtener el relieve (${e.message}). Comprueba la conexión a internet o elige el relieve «Plano teórico (ejercicios)».`]);
  } finally {
    if (controlDescarga === ctl) $('#app').classList.remove('cargando');
  }
}
// El perfil de un salto vale si corresponde a sus extremos actuales y al relieve elegido
const vigenteSalto = (p, a, b) => !!p && p.puntos.length > 1 &&
  Math.abs(p.puntos[0].lat - a.lat) < 1e-6 && Math.abs(p.puntos[0].lon - a.lon) < 1e-6 &&
  Math.abs(p.puntos[p.puntos.length - 1].lat - b.lat) < 1e-6 && Math.abs(p.puntos[p.puntos.length - 1].lon - b.lon) < 1e-6 &&
  p.clave === claveTerreno();

// Extremos del enlace (o del salto que se ve) para los deslizadores y la altura mínima: nombre y altura
function extremosSalto() {
  const lado = (n, o, k) => ({ n, get: () => o[k], set: (h) => { o[k] = h; } });
  if (!repEf()) return [lado('A', estado.a, 'h'), lado('B', estado.b, 'h')];
  return salto() === 1 ? [lado('A', estado.a, 'h'), lado('R (hacia A)', estado.r, 'hA')] : [lado('R (hacia B)', estado.r, 'hB'), lado('B', estado.b, 'h')];
}

// Marcadores A, B y R y la línea del enlace (A–R–B con el repetidor)
function pintarMarcadores() {
  mapa.ponerMarcador('A', estado.a, 'A');
  mapa.ponerMarcador('B', estado.b, 'B');
  const conR = repEf();
  if (conR) mapa.ponerMarcador('R', estado.r, 'R'); else mapa.quitarMarcador('R');
  mapa.ponerLinea(estado.a, estado.b, conR ? estado.r : null);
  $$('.colocar button[data-id="R"]').forEach((x) => { x.hidden = !conR; });
  if (!conR && estado.colocar === 'R') ponerColocar('ninguno');
}

// Campos de R: [id, clave, decimales, mínimo, máximo, se puede dejar vacío]
const REP_CAMPOS = [
  ['rep-nombre', 'nombre'], ['rep-lat', 'lat', 6, -85, 85], ['rep-lon', 'lon', 6, -180, 180],
  ['rep-ha', 'hA', 1, 0, 500], ['rep-hb', 'hB', 1, 0, 500], ['rep-ga', 'gA', 2, -10, 70], ['rep-gb', 'gB', 2, -10, 70],
  ['rep-la', 'lA', 2, 0, 100], ['rep-lb', 'lB', 2, 0, 100],
  ['rep-sens', 'sens', 2, -160, 0, true], ['rep-p', 'p', 2, -100, 80, true], ['rep-f2', 'f2', 4, 1, 300000, true],
  ['rep-lc', 'lc', 2, 0, 100],   // versión 1.7.6: latiguillo del repetidor pasivo
];
function escribirRepetidor(excepto) {
  const r = estado?.r;
  if (!r) return;
  // En los ejercicios aleatorios y de cobertura no hay repetidor (sus enunciados son enlaces A–B), salvo en los
  // niveles 12 y 13 (1.7.9): allí se puede desmarcar la casilla para ver el enlace directo
  const sinRep = (!!estado.generado && !ejRep()) || !!estado.ejcob;
  $$('.rep-casilla').forEach((x) => { x.hidden = sinRep; });
  $$('.rep-activo').forEach((x) => { x.checked = !!r.activo; });
  // Versión 1.7.6: tipo de repetidor (el pasivo solo en la vista completa: en la básica se avisa y no se aplica)
  const pas = r.tipo === 'pasivo';
  const pasBasica = pas && basica();
  $('#rep-campos').hidden = !r.activo || sinRep || pasBasica;
  $('#rep-campos').classList.toggle('pasivo', pas);
  $('#rep-nota-basica').hidden = !(r.activo && pasBasica && !sinRep);
  $('#rep-tipo-activo').checked = !pas; $('#rep-tipo-pasivo').checked = pas;
  $$('.rep-tipo-texto').forEach((x) => { x.textContent = pasBasica ? '(pasivo: solo en la vista completa)' : pas ? '(pasivo: dos antenas espalda con espalda)' : '(activo: recibe, regenera y retransmite)'; });
  for (const [id, k, dec] of REP_CAMPOS) {
    const el = document.getElementById(id);
    if (!el || el === excepto) continue;
    el.value = dec == null ? r[k] : fe(r[k], dec);
  }
  $('#rep-sens').placeholder = `la sensibilidad: ${f(estado.sens, 1)}`;
  $('#rep-p').placeholder = `la de A: ${f(R.potenciaDbm(estado.p.v, estado.p.u), 1)}`;
  $('#rep-f2').placeholder = `la del enlace: ${f(R.aMHz(estado.f.v, estado.f.u), 0)}`;
}
$('#rep-campos').addEventListener('input', (ev) => {
  const el = ev.target;
  const def = REP_CAMPOS.find(([id]) => id === el.id);
  if (!def || el.readOnly) return;
  const [, k, dec, lo, hi, opcional] = def;
  const r = estado.r;
  if (dec == null) { r[k] = el.value.trim().slice(0, 60) || 'R'; recalcular(); return; }
  if (opcional && el.value.trim() === '') { errorCampo(el, ''); r[k] = null; recalcular(); return; }
  const v = R.leerNumero(el.value);
  const msg = !isFinite(v) ? 'Escribe un número' : v < lo || v > hi ? `Valor fuera de rango (${lo} a ${hi})` : '';
  errorCampo(el, msg);
  if (msg) return;
  r[k] = v;
  if (k === 'lat' || k === 'lon') { moverSitio('R', { lat: r.lat, lon: r.lon }, true, el); return; }
  if (k === 'hA' || k === 'hB') sincronizarDeslizadores();
  recalcular();
});
function ponerRepetidor(si) {
  const r = estado.r;
  let nuevo = false;
  if (si && r.lat == null) {
    const m = R.puntoEnTrayecto(estado.a, estado.b, 0.5);
    r.lat = +m.lat.toFixed(6); r.lon = +m.lon.toFixed(6);
    nuevo = true;
  }
  r.activo = !!si;
  if (si) contar('repetidor-activado', 'Repetidor activo A–R–B');
  escribirFormulario();
  dia?.pintar();
  pintarMarcadores();
  pedirPerfil(0);
  recalcular();
  if (si && r.tipo === 'pasivo' && basica()) toast('El repetidor guardado es pasivo: solo se calcula en la vista completa. Aquí, enlace directo A–B.');
  else if (si) toast(nuevo ? 'Repetidor R a mitad de camino entre A y B: elige R en «Mover» y toca el mapa para situarlo.' : `Enlace con repetidor ${r.tipo === 'pasivo' ? 'pasivo' : 'activo'} A–R–B.`);
  else toast('Sin repetidor: enlace directo A–B.');
}
$$('.rep-activo').forEach((x) => x.addEventListener('change', (ev) => ponerRepetidor(ev.target.checked)));
// Versión 1.7.6: tipo de repetidor (activo o pasivo)
$$('input[name="rep-tipo"]').forEach((x) => x.addEventListener('change', (ev) => {
  if (!ev.target.checked || !estado.r) return;
  estado.r.tipo = ev.target.value === 'pasivo' ? 'pasivo' : 'activo';
  escribirRepetidor();
  dia?.pintar();
  pintarMarcadores();
  recalcular();
  toast(estado.r.tipo === 'pasivo' ? 'Repetidor pasivo: un solo enlace de A a B, con un margen y una indisponibilidad en B.' : 'Repetidor activo: dos saltos, cada uno con su receptor.');
}));
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('.rep-saltos button[data-salto]');
  if (!b || !estado.r) return;
  estado.r.ver = +b.dataset.salto === 2 ? 2 : 1;
  sincronizarDeslizadores();
  recalcular();
});

// ---------------------------------------------------------------------
// Cálculo y pintado
// ---------------------------------------------------------------------
// Versión 1.5: pérdidas calculadas a partir de la línea y los accesorios de cada lado,
// a la frecuencia actual. Si algún elemento no se puede calcular, se mantiene el último valor.
function aplicarLineas() {
  const fMHz = R.aMHz(estado.f.v, estado.f.u);
  for (const s of ['a', 'b']) {
    const ln = estado[s].linea;
    if (ln?.modo !== 'calculada') continue;
    const r = perdidasLinea(ln, fMHz);
    if (r.valido) estado[s].l = r.total;
  }
}
// Si se pone a mano una pérdida (antena receptora de un mapa), el lado pasa a «A mano»
function perdidaManual(s, l) {
  if (estado[s].l !== l && estado[s].linea?.modo === 'calculada') estado[s].linea.modo = 'manual';
  estado[s].l = l;
}

// ---------------------------------------------------------------------
// Gases (P.676-13) y disponibilidad (P.530-19), versión 1.5
// ---------------------------------------------------------------------
function altitudMediaKm(e, vigente) {
  if (!vigente) return Math.max(0, (e.hA + e.hB) / 2000);
  const p = perfil.puntos, zA = p.find((x) => x.z != null)?.z ?? 0, zB = [...p].reverse().find((x) => x.z != null)?.z ?? 0;
  return Math.max(0, (zA + e.hA + zB + e.hB) / 2000);
}
function gasesActuales(e, dKm, vigente) {
  if (!estado.gases || basica()) return null;
  const datos = disp?.datos();
  if (!datos) disp?.necesitaDatos();
  const altKm = altitudMediaKm(e, vigente);
  const clima = datosClima(datos, puntoMedio(estado.a, estado.b), altKm, estado.disp.propios);
  // Fuera de los mapas y sin valores propios: atmósfera de referencia (P.835-7: T(h) y ρ = 7,5·e^(−h/2) g/m³)
  const ref = atmosferaReferencia(altKm);
  const T = clima.T.v ?? ref.T, rho = clima.rho.v ?? 7.5 * Math.exp(-altKm / 2);
  const origen = clima.T.v != null && clima.rho.v != null ? (clima.T.propio || clima.rho.propio ? 'valores propios y mapas de la UIT' : 'mapas de la UIT (P.1510-1 y P.836-6)')
    : datos || !estado.gases ? 'atmósfera de referencia (P.835-7)' : 'atmósfera de referencia (P.835-7) mientras se cargan los mapas';
  return { ...atenuacionGases({ fGHz: e.fMHz / 1000, dKm, altKm, T, rho }), altKm, origen };
}
function alturasSegunCriterio(e, dKm) {
  if (!p530Ef()) return R.alturasMinimas(analisis);
  return alturasMinimasP530({
    dKm, clima: estado.altcrit.clima, obstaculo: estado.altcrit.obstaculo,
    analizar: (k) => R.analizarPerfil({ perfil: perfil.puntos, hA: e.hA, hB: e.hB, fMHz: e.fMHz, k }),
    minimas: R.alturasMinimas,
  });
}
// Datos de entrada de la P.530 (sin calcular): los usan la disponibilidad y la capacidad
function entradaDisponibilidad(ctx, vigente) {
  const datos = disp.datos();
  if (!datos && Object.keys(estado.disp.propios).length < 5) { disp.necesitaDatos(); return { pendiente: 'Cargando los mapas climáticos de la UIT…' }; }
  const { e, dKm, modelo, resModelo, an, dif, gases } = ctx;
  const Ag = gases?.A || 0;
  // Margen con la pérdida mediana (50 % del tiempo) y la difracción (1.7.7: de uno o dos obstáculos)
  let L = resModelo.perdida, nota = '';
  if (resModelo.incluyeTerreno && resModelo.parametros.tiempo !== 50) {
    L = modelo.calcular({ dKm, fMHz: e.fMHz, perfil: perfil.puntos, hA: e.hA, hB: e.hB, itm: { ...estado.itm, tiempo: 50 } }).perdida;
    nota = ' (Longley–Rice recalculado al 50 % del tiempo)';
  }
  const Lp = e.lpol || 0;
  const p50 = R.presupuesto({ ptxDbm: e.ptxDbm, gtx: e.gtx, grx: e.grx, ltx: e.ltx, lrx: e.lrx, perdidaTrayecto: L + Ag + Lp, sensibilidad: e.sens });
  const J = !resModelo.incluyeTerreno && dif ? dif.J : 0;
  const F = p50.margen - J;
  const formulaF = `F = P<sub>tx</sub> + G<sub>A</sub> + G<sub>B</sub> − L<sub>A</sub> − L<sub>B</sub> − ${resModelo.simbolo || 'L<sub>el</sub>'}${Ag ? ' − A<sub>a</sub>' : ''}${Lp ? ' − L<sub>pol</sub>' : ''}${J ? ' − J' : ''} − S<sub>rx</sub>`;
  const sustitucionF = `F = ${f(e.ptxDbm, 2)} + ${f(e.gtx, 2)} + ${f(e.grx, 2)} − ${f(e.ltx, 2)} − ${f(e.lrx, 2)} − ${f(L, 2)}${nota}${Ag ? ` − ${f(Ag, 2)}` : ''}${Lp ? ` − ${f(Lp, 2)}` : ''}${J ? ` − ${f(J, 2)}` : ''} − (${f(e.sens, 2)})`;
  const ptos = perfil.puntos.filter((p) => p.z != null);
  const ht = ptos.reduce((s, p) => s + p.z, 0) / ptos.length;
  const clima = datosClima(datos, puntoMedio(estado.a, estado.b), altitudMediaKm(e, vigente), estado.disp.propios);
  return { dKm, fGHz: e.fMHz / 1000, pol: estado.itm.pol, yA: an.yA, yB: an.yB, ht, F, clima, nieve: estado.disp.nieve, formulaF, sustitucionF };
}
function disponibilidadActual(ctx, vigente) {
  if (basica() || !disp?.abierta()) return null;
  const ent = entradaDisponibilidad(ctx, vigente);
  return ent.pendiente ? ent : calcularDisponibilidad(ent);
}
// Versión 1.7.2 (D1): veredicto frente al objetivo de disponibilidad. Se calcula aunque la tarjeta esté
// cerrada (también en la vista básica, con su presupuesto), salvo en modo ejercicio sin revelar.
function objetivoActual(ctx, vigente) {
  if (estado.ejercicio && !revelado) return null;
  const od = objetivoDatos(ctx.dKm);
  if (!vigente || !ctx.an) return evaluarObjetivo({ ...od, r: { pendiente: 'Esperando el perfil del terreno.' } });
  const ent = entradaDisponibilidad(ctx, vigente);
  if (ent.pendiente) return evaluarObjetivo({ ...od, r: ent });
  const r = ctx.disp && !ctx.disp.pendiente ? ctx.disp : calcularDisponibilidad(ent);
  return evaluarObjetivo({ ...od, r, indispCon: (F) => calcularDisponibilidad({ ...ent, F }) });
}
// Tramo y reparto de la F.1703 (los estados de los ejemplos y ejercicios no lo traen)
const f1703Estado = () => (estado.disp.f1703 ??= normalizarF1703());
// Objetivo elegido en Datos. La UIT-R F.1703 solo en la vista completa: en la básica se usa el de por defecto
// (como Longley–Rice o los gases, se conserva y vuelve al salir). Longitud: la del enlace (en el repetidor, A–R–B).
function objetivoDatos(dKm) {
  const o = estado.disp.objetivo;
  if (o === 'f1703') return basica() ? { objetivo: OBJETIVO_DEFECTO } : { objetivo: null, f1703: objetivoF1703({ ...f1703Estado(), dKm }) };
  return { objetivo: normalizarObjetivo(o) };
}
// Capacidad (versión 1.5): tabla de modulaciones con la disponibilidad de cada una
function capacidadActual(ctx, vigente) {
  if (basica() || !cap?.abierta()) return null;
  const e = ctx.e, base = { fGHz: e.fMHz / 1000, cap: estado.cap, sens: e.sens };
  if (!vigente || !ctx.an) return calcularCapacidad(base);
  const ent = entradaDisponibilidad(ctx, vigente);
  if (ent.pendiente) return { ...calcularCapacidad(base), pendiente: ent.pendiente };
  return calcularCapacidad({ ...base, F: ent.F, dispCon: (F) => calcularDisponibilidad({ ...ent, F }) });
}

// ---------------------------------------------------------------------
// Diagramas de radiación y apuntamiento (versión 1.5.3)
// ---------------------------------------------------------------------
const polDe = (s) => (s === 'b' && estado.girada ? (estado.itm.pol === 'H' ? 'V' : 'H') : estado.itm.pol);
// Con un diagrama de archivo que trae su ganancia, la ganancia máxima de la tabla es la del archivo
// (a la frecuencia actual) y no se puede escribir; con uno «fijo» (llegado en un enlace), la recibida.
function aplicarDiagramas() {
  const fMHz = R.aMHz(estado.f.v, estado.f.u);
  for (const s of ['a', 'b']) {
    const d = estado[s].diag, campo = document.getElementById(`${s}-g`);
    let fija = false;
    if (d && !estado.ejercicio && (d.origen === 'fijo' || (d.origen === 'archivo' && Number.isFinite(d.gmax)))) {
      try { estado[s].g = Math.round(DG.gananciaMaxima(d, fMHz, estado[s].g, polDe(s)) * 100) / 100; fija = true; } catch { /* cortes no válidos */ }
    }
    if (campo) {
      campo.readOnly = fija;
      campo.title = fija ? 'Ganancia del diagrama de radiación (tarjeta «Antenas»)' : '';
      if (fija && document.activeElement !== campo) campo.value = fe(estado[s].g, 2);
    }
  }
  // Versión 1.7.4: antenas de R (la de B a la frecuencia del 2.º salto)
  const r = estado.r;
  if (!r) return;
  for (const [k, dk, id, fq] of [['gA', 'dA', 'rep-ga', fMHz], ['gB', 'dB', 'rep-gb', r.f2 ?? fMHz]]) {
    const d = r[dk], campo = document.getElementById(id);
    let fija = false;
    if (d && repEf() && !estado.ejercicio && (d.origen === 'fijo' || (d.origen === 'archivo' && Number.isFinite(d.gmax)))) {
      try { r[k] = Math.round(DG.gananciaMaxima(d, fq, r[k], estado.itm.pol) * 100) / 100; fija = true; } catch { /* cortes no válidos */ }
    }
    if (campo) {
      campo.readOnly = fija;
      campo.title = fija ? 'Ganancia del diagrama de radiación (tarjeta «Antenas»)' : '';
      if (fija && document.activeElement !== campo) campo.value = fe(r[k], 2);
    }
  }
}
// Versión 1.5.7: los ejercicios de los niveles 10 y 11 (orientación de antenas) sí usan los diagramas
const antenasEnEjercicio = () => !!estado.ejercicio && estado.generado?.n >= 10;   // también 12 y 13: sin diagramas, las mismas ganancias
// Ganancia de cada antena hacia el otro extremo (null en modo ejercicio: los ejercicios no usan diagramas,
// salvo los de los niveles 10 y 11)
function antenasActuales(e, dKm, vigente) {
  if (estado.ejercicio && !antenasEnEjercicio()) return null;
  // Versión 1.7.4: el cálculo está en antenas.js (el mismo que usa cada salto del repetidor)
  return antenasEnlace({
    extA: { nombre: 'A', lat: estado.a.lat, lon: estado.a.lon, h: e.hA, g: estado.a.g, diag: estado.a.diag, apunt: estado.a.apunt, pol: polDe('a') },
    extB: { nombre: 'B', lat: estado.b.lat, lon: estado.b.lon, h: e.hB, g: estado.b.g, diag: estado.b.diag, apunt: estado.b.apunt, pol: polDe('b') },
    k: e.k, fMHz: e.fMHz, dKm, girada: estado.girada, xpd: estado.xpd, puntos: vigente ? perfil.puntos : null, f,
  });
}

// Versión 1.5.6: haz de cada antena con diagrama a −3 dB en el plano horizontal (para el mapa y los planos):
// sector desde la antena, centrado en su acimut de apuntamiento, con el ancho del corte H del diagrama y de
// longitud la distancia A–B. Sin diagrama (o con uno omnidireccional en el plano horizontal) no hay haz.
function hacesDe(ant, dKm) {
  if (!ant) return [];
  const fMHz = R.aMHz(estado.f.v, estado.f.u);
  return ['a', 'b'].map((s) => hazDe({ id: s.toUpperCase(), pos: estado[s], diag: estado[s].diag, g: estado[s].g, pol: ant[s].pol, xpd: estado.xpd, fMHz, apunt: ant[s].apunt, dKm })).filter(Boolean);
}
function pintarHaces(haces) {
  mapa.ponerHaces(estado.verHaz ? haces : null);
  const nota = $('#dia-haz-nota');
  const nombre = (id) => ({ RA: 'R (hacia A)', RB: 'R (hacia B)' })[id] || id;
  if (nota) nota.textContent = !estado.verHaz ? '' : haces.length ? haces.map((h) => `Haz de ${nombre(h.id)}: ${f(h.ancho, 1)}° de ancho a −3 dB, centrado en ${f(h.az, 1)}°.`).join(' ')
    : 'Ninguna antena tiene un diagrama con haz en el plano horizontal (sin diagrama u omnidireccional): no hay haz que dibujar.';
}

// Versión 1.5.5: antenas del mapa de cobertura (null si no hay diagramas ni B girada, o en modo ejercicio).
// A mantiene en todo el mapa el apuntamiento que tiene ahora (hacia B o a mano); el receptor («la de B», con
// su diagrama, o el propio, sin diagrama y con la polarización de A) se supone orientado hacia A en cada píxel.
function antenasCobertura() {
  if (estado.ejercicio || !ultimoAntenas) return null;
  const rxB = estado.cobertura.rx === 'b';
  if (!(estado.a.diag || (rxB && (estado.b.diag || estado.girada)))) return null;
  const conXpd = (d) => (d && d.origen === 'norma' ? { ...d, xpd: estado.xpd } : d);
  const pA = ultimoAntenas.a.apunt, dA = estado.a.diag;
  const lam = R.longitudOnda(R.aMHz(estado.f.v, estado.f.u));
  const Dm = dA?.origen === 'norma' && dA.params.fuenteDl === 'diametro' && dA.params.D > 0 ? dA.params.D : dlDesdeGanancia(ultimoAntenas.a.gmax) * lam;
  return {
    a: { diag: conXpd(dA), pol: polDe('a'), apunt: { modo: 'manual', az: pA.az, el: pA.el }, auto: estado.a.apunt?.modo !== 'manual' },
    b: rxB ? { diag: conXpd(estado.b.diag), pol: polDe('b'), gmax: estado.b.g } : { diag: null, pol: polDe('a'), gmax: estado.cobertura.g },
    girada: rxB && estado.girada, xpd: estado.xpd,
    campoCercanoM: dA ? campoLejanoM(Dm, R.aMHz(estado.f.v, estado.f.u)) : 0,
  };
}

function recalcular() {
  // Versión 1.8.3: margen de crecimiento de la vegetación (sin volver a descargar)
  for (const x of [perfil, ...perfilesR]) if (x?.lidar) aplicarCrecimiento(x.puntos, estado.lidar.crec);
  aplicarLineas();
  aplicarDiagramas();
  lin?.alRecalcular();
  guardar();
  pintarDistancia();
  mostrarOpcionesModelo();
  pintarModoRep(repEf());
  busq?.alRecalcular();
  if (repEf()) { recalcularRep(); return; }   // versión 1.7.4: enlace con repetidor activo A–R–B
  ultimoRep = null;
  const e = entradas();
  const dKm = R.distanciaKm(estado.a, estado.b);

  // El perfil solo vale si corresponde a los emplazamientos actuales
  const vigente = perfil && perfil.puntos.length > 1 &&
    Math.abs(perfil.puntos[0].lat - estado.a.lat) < 1e-6 && Math.abs(perfil.puntos[0].lon - estado.a.lon) < 1e-6 &&
    Math.abs(perfil.puntos[perfil.puntos.length - 1].lat - estado.b.lat) < 1e-6 &&
    Math.abs(perfil.puntos[perfil.puntos.length - 1].lon - estado.b.lon) < 1e-6 &&
    perfil.clave === claveTerreno();

  // Versión 1.5.3: con diagramas (o B girada), las ganancias son las de cada antena hacia el otro extremo
  // y la polarización suma L_pol al trayecto. Sin ellos, todo sigue exactamente igual.
  const ant = antenasActuales(e, dKm, vigente);
  ultimoAntenas = ant;
  if (ant?.activo) { e.gtxMax = e.gtx; e.grxMax = e.grx; e.gtx = ant.a.g.co; e.grx = ant.b.g.co; e.lpol = ant.lpol; }
  dia?.alRecalcular();
  const haces = hacesDe(ant, dKm);
  pintarHaces(haces);
  // Versión 1.5.5: después de las antenas (el mapa de cobertura usa su apuntamiento y sus ganancias)
  cob?.alRecalcular();
  pintarNotaBasica();
  const modelo = obtenerModelo(modeloEf());
  const resModelo = modelo.calcular({ dKm, fMHz: e.fMHz, perfil: vigente ? perfil.puntos : null, hA: e.hA, hB: e.hB, itm: estado.itm });
  // Versión 1.5: atenuación por gases (P.676) sumada al presupuesto si se pide
  const gases = gasesActuales(e, dKm, vigente);
  const Ag = gases?.A || 0;
  const pres = R.presupuesto({ ptxDbm: e.ptxDbm, gtx: e.gtx, grx: e.grx, ltx: e.ltx, lrx: e.lrx, perdidaTrayecto: resModelo.perdida + Ag + (e.lpol || 0), sensibilidad: e.sens });
  const base = { e, a: { ...estado.a }, b: { ...estado.b }, dKm, modelo, resModelo, pres, gases, ant: ant?.activo ? ant : null, haces };
  pintarITM(modelo, resModelo);
  if (!vigente) {
    pintarPresupuesto(e, resModelo, pres, null);
    pintarDifraccion(pres, null, null, resModelo);
    pintarResumen(resModelo, pres, null, null);
    pintarAlturas(null);
    disp?.pintar(disp.abierta() ? { pendiente: 'Esperando el perfil del terreno.' } : null);
    pintarObjetivo(objetivoActual(base, false));
    const capR = capacidadActual(base, false);
    cap?.pintar(capR);
    ultimoContexto = { ...base, an: null, dif: null, perfil: null, cap: capR, pasos: pasosVista(construirPasos({ ...base, an: null }, f).concat(pasosCapacidad(capR, f))) };
    ej?.alRecalcular();
    avisoPlano();
    return; // el perfil llegará al terminar la descarga en curso
  }

  analisis = R.analizarPerfil({ perfil: perfil.puntos, hA: e.hA, hB: e.hB, fMHz: e.fMHz, k: e.k });
  // Con Longley–Rice el relieve ya está en la pérdida: no se suma la difracción P.526.
  // Versión 1.7.7: difracción de uno o dos obstáculos (UIT-R P.526-16 § 4.3); con uno, como antes.
  // Versión 1.8.3: la difracción, sin la vegetación (cuenta en el despeje pero no es opaca; los edificios sí)
  const dif = resModelo.incluyeTerreno ? null : difraccionMultiobstaculo(conVegetacion(perfil.puntos)
    ? R.analizarPerfil({ perfil: perfil.puntos, hA: e.hA, hB: e.hB, fMHz: e.fMHz, k: e.k, conVegetacion: false }) : analisis, e.fMHz);
  const alt = alturasSegunCriterio(e, dKm);
  grafico.pintar(analisis, { ocultar: ocultando(), altura: dibujoAltura(analisis, alt), dif });
  $$('.ley-lidar').forEach((el) => { el.hidden = !perfil.lidar; });
  pintarAlturas(alt);
  pintarPresupuesto(e, resModelo, pres, analisis);
  pintarFresnel(analisis);
  pintarDifraccion(pres, analisis, dif, resModelo);
  pintarResumen(resModelo, pres, analisis, dif);
  pintarFuente(perfil, perfil.avisos);
  $('#a-cota').textContent = `${f(analisis.zA, 1)} m`;
  $('#b-cota').textContent = `${f(analisis.zB, 1)} m`;
  mapa.ponerPuntoCritico(analisis.peor && !ocultando() ? { lat: analisis.peor.lat, lon: analisis.peor.lon } : null, analisis.estado);

  const ctx = { ...base, an: analisis, dif, alt };
  ctx.disp = disponibilidadActual(ctx, vigente);
  disp?.pintar(ctx.disp);
  ctx.obj = objetivoActual(ctx, vigente);
  pintarObjetivo(ctx.obj);
  ctx.cap = capacidadActual(ctx, vigente);
  cap?.pintar(ctx.cap);
  const pasos = pasosVista(construirPasos(ctx, f).concat(pasosDisponibilidad(ctx.disp, f), pasosObjetivo(ctx.disp && !basica() ? ctx.obj : null, f), pasosCapacidad(ctx.cap, f)));
  pintarPasos(pasos);
  ultimoCalculo = { perdida: resModelo.perdida, prx: pres.prx, margen: pres.margen, r1Medio: analisis.r1Medio };
  ultimoContexto = { ...ctx, perfil, pasos };
  pintarComprobacion();
  ej?.alRecalcular();
  avisoPlano();
}

// ---------------------------------------------------------------------
// Enlace con repetidor activo A–R–B (versión 1.7.4). Cada salto por el camino de siempre (repetidor.js,
// comprobado === con el enlace A–B); el perfil, las tarjetas de Cálculos y la altura mínima muestran el
// salto elegido («Salto 1 · A–R» o «Salto 2 · R–B»); el resumen, el objetivo y la capacidad, el enlace.
// ---------------------------------------------------------------------
function recalcularRep() {
  const rep = estado.r, v = salto();
  const pas = pasivoEf(), bas = basica();
  const k = R.leerK(estado.k);
  // Vista básica (1.7.6, R7): solo el activo, con la potencia de A, la frecuencia del enlace y la sensibilidad de Datos
  const saltos = saltosDesdeEstado(estado, bas ? { ...rep, p: null, sens: null, f2: null } : rep);
  const avisosRep = [];
  // Pérdidas de la línea de B a la frecuencia del 2.º salto (si es otra; solo en el activo)
  if (!pas && !bas && rep.f2 != null && estado.b.linea?.modo === 'calculada') {
    const x = perdidasLinea(estado.b.linea, saltos[1].fMHz);
    if (x.valido) saltos[1].lrx = x.total;
    else avisosRep.push('Las pérdidas de la línea de B no se pueden calcular a la frecuencia del 2.º salto: se usan las de la frecuencia del enlace.');
  }
  const vig = saltos.map((x, i) => vigenteSalto(perfilesR[i], x.a, x.b));
  const datos = disp?.datos() || null;
  if (!datos && Object.keys(estado.disp.propios).length < 5 && !ocultando()) disp?.necesitaDatos();
  const opc = {
    k, modelo: modeloEf(), itm: estado.itm, gases: !!estado.gases && !bas, datos, disp: estado.disp,
    antenas: !(estado.ejercicio && !antenasEnEjercicio()), xpd: estado.xpd, f,
    p530: p530Ef() ? { clima: estado.altcrit.clima, obstaculo: estado.altcrit.obstaculo } : null,
  };
  // Objetivo: el de Datos (la F.1703 solo en la vista completa, con la longitud A–R–B)
  const objOpc = estado.disp.objetivo === 'f1703' ? (bas ? { objetivo: OBJETIVO_DEFECTO } : { f1703: { ...f1703Estado() } }) : { objetivo: normalizarObjetivo(estado.disp.objetivo) };
  let h, c;
  if (pas) {   // versión 1.7.6: repetidor pasivo (un solo enlace con receptor en B)
    c = calcularPasivo(saltos, opc, vig.map((x, i) => (x ? perfilesR[i].puntos : null)), objOpc);
    h = c.saltos;
  } else {
    h = saltos.map((x, i) => calcularSalto(x, { ...opc, puntos: vig[i] ? perfilesR[i].puntos : null }));
    c = combinarActivo(h[0], h[1], objOpc);
  }
  c.avisos = avisosRep;
  ultimoRep = c;

  // Antenas de los cuatro extremos (A, R hacia A, R hacia B y B) para la tarjeta «Antenas», el mapa y la cobertura
  const t1 = h[0].antTodas, t2 = h[1].antTodas;
  ultimoAntenas = t1 && t2 ? { activo: !!(h[0].ant || h[1].ant), rep: true, pasivo: pas, a: t1.a, ra: t1.b, rb: t2.a, b: t2.b, lpol: t2.lpol, lpol1: t1.lpol,
    girada: estado.girada, xpd: estado.xpd, geo: t1.geo, avisos: [...new Set([...t1.avisos, ...t2.avisos])] } : null;
  dia?.alRecalcular();
  const ua = ultimoAntenas;
  const haces = !ua ? [] : [['A', estado.a, estado.a.diag, estado.a.g, ua.a, h[0]], ['RA', rep, rep.dA, rep.gA, ua.ra, h[0]], ['RB', rep, rep.dB, rep.gB, ua.rb, h[1]], ['B', estado.b, estado.b.diag, estado.b.g, ua.b, h[1]]]
    .map(([id, pos, diag, g, x, hs]) => hazDe({ id, pos, diag, g, pol: x.pol, xpd: estado.xpd, fMHz: hs.s.fMHz, apunt: x.apunt, dKm: hs.dKm })).filter(Boolean);
  ultimoHacesR = haces;
  pintarHaces(haces);
  cob?.alRecalcular();
  pintarNotaBasica();

  // Salto (o tramo, en el pasivo) que se ve
  const hs = h[v - 1], sv = hs.s;
  const ext = { a: v === 1 ? { ...estado.a } : { lat: rep.lat, lon: rep.lon, linea: null }, b: v === 1 ? { lat: rep.lat, lon: rep.lon, linea: null } : { ...estado.b } };
  const pasV = pas ? { tramo: v, c } : null;
  pintarITM(hs.modelo, hs.resModelo);
  $('#a-cota').textContent = h[0].an ? `${f(h[0].an.zA, 1)} m` : '—';
  $('#b-cota').textContent = h[1].an ? `${f(h[1].an.zB, 1)} m` : '—';
  $('#rep-cota').textContent = h[0].an ? `${f(h[0].an.zB, 1)} m` : '—';
  analisis = hs.an;
  if (!hs.an) {
    pintarPresupuesto(hs.e, hs.resModelo, hs.pres, null, pasV);
    pintarDifraccion(hs.pres, null, null, hs.resModelo, pasV);
    pintarAlturas(null);
    mapa.ponerPuntoCritico(null);
  } else {
    grafico.pintar(hs.an, { ocultar: ocultando(), altura: dibujoAltura(hs.an, hs.alt), etiquetas: sv.nombres, dif: hs.dif });
    $$('.ley-lidar').forEach((el) => { el.hidden = !perfilesR[v - 1]?.lidar; });
    pintarAlturas(hs.alt);
    pintarPresupuesto(hs.e, hs.resModelo, hs.pres, hs.an, pasV);
    pintarFresnel(hs.an);
    pintarDifraccion(hs.pres, hs.an, hs.dif, hs.resModelo, pasV);
    pintarFuente(perfilesR[v - 1], perfilesR[v - 1].avisos);
    mapa.ponerPuntoCritico(hs.an.peor && !ocultando() ? { lat: hs.an.peor.lat, lon: hs.an.peor.lon } : null, hs.an.estado);
  }
  if (pas) { pintarResumenPasivo(c); pintarTablaPasivo(c); } else { pintarResumenRep(c); pintarTablaRep(c); }
  disp?.pintar(!bas && disp.abierta() ? hs.disp : null);
  $('#disp-rep').textContent = pas
    ? `Con el repetidor pasivo, los datos climáticos y el multitrayecto de esta tarjeta son los del tramo ${v} (${sv.nombres[0]} → ${sv.nombres[1]}), con el margen F de todo el enlace; su lluvia es solo de referencia. El objetivo de arriba es el del enlace completo: multitrayecto de los dos tramos más la lluvia de un trayecto de longitud d₁ + d₂ (UIT-R P.530-19 § 2.4.6.4; detalle en Cálculos).`
    : `Con el repetidor, los datos climáticos y los resultados de esta tarjeta son los del salto ${v} (${sv.nombres[0]} → ${sv.nombres[1]}). El objetivo de arriba es el del enlace completo: indisponibilidad U₁ + U₂ de los dos saltos.`;
  pintarObjetivo(ocultando() ? null : c.objetivo);
  const capR = bas || !cap?.abierta() ? null : pas ? capacidadPasivo(c, estado.cap) : capacidadSaltos(h[0], h[1], estado.cap);
  cap?.pintar(capR);
  $('#cap-rep').textContent = pas
    ? 'Con el repetidor pasivo, la tabla es la del único receptor (B): umbral de B, frecuencia del enlace y, para cada modulación, la indisponibilidad del pasivo con su margen (multitrayecto de los dos tramos más la lluvia del recorrido).'
    : 'Con el repetidor, la capacidad en cada momento es la del salto más lento: cada modulación funciona si funciona en los dos saltos (U = U₁ + U₂, con el umbral y la P.530 de cada salto). El umbral y el margen de cada fila son los del salto con menos margen.';

  // Pasos: los dos saltos (con su P.530 si la tarjeta está abierta), la combinación y la capacidad.
  // En el pasivo, cada tramo sin su potencia emitida (la del tramo 2 viene del 1), su PIRE, su potencia recibida ni su margen
  // (están en el presupuesto único), y de su P.530 solo el multitrayecto (con el F del enlace).
  const dispAb = !bas && !!disp?.abierta();
  const QUITAR_PAS = new Set(['pire', 'prx', 'margen', 'margendif']);
  const MP = new Set(['disp-p0', 'disp-pw', 'disp-anual']);
  const pasos = [];
  h.forEach((x, i) => {
    const ctx = { e: x.e, a: i === 0 ? { ...estado.a } : { lat: rep.lat, lon: rep.lon, linea: null }, b: i === 0 ? { lat: rep.lat, lon: rep.lon, linea: null } : { ...estado.b },
      dKm: x.dKm, modelo: x.modelo, resModelo: x.resModelo, pres: x.pres, gases: x.gases, ant: x.ant, an: x.an, dif: x.dif, alt: x.alt, nombres: x.s.nombres };
    const g = `${pas ? 'Tramo' : 'Salto'} ${i + 1} (${x.s.nombres[0]} → ${x.s.nombres[1]}) · `;
    let lista = construirPasos(ctx, f);
    let ld = pasosDisponibilidad(dispAb ? x.disp : null, f);
    if (pas) {
      lista = lista.filter((p) => !QUITAR_PAS.has(p.id) && !(i === 1 && p.id === 'potencia'));
      ld = ld.filter((p) => MP.has(p.id));
    }
    for (const p of lista.concat(ld)) pasos.push({ ...p, grupo: g + p.grupo, id: `s${i + 1}-${p.id}` });
  });
  const comb = pas ? pasosPasivo(c, f).filter((p) => dispAb || !['pas-f', 'pas-mp', 'pas-a001', 'pas-lluvia', 'pas-total'].includes(p.id)).concat(pasosObjetivo(dispAb ? c.objetivo : null, f))
    : pasosRepetidor(c, f).filter((p) => !bas || p.id === 'rep-margen');
  pintarPasos(pasosVista(pasos.concat(comb, pasosCapacidad(capR, f))));
  ultimoCalculo = null;
  pintarComprobacion();
  ultimoContexto = { e: hs.e, a: ext.a, b: ext.b, dKm: hs.dKm, modelo: hs.modelo, resModelo: hs.resModelo, pres: hs.pres, gases: hs.gases, ant: hs.ant,
    an: hs.an, dif: hs.dif, alt: hs.alt, disp: hs.disp, obj: c.objetivo, cap: capR, perfil: perfilesR[v - 1], rep: c, saltos: h, pasos,
    pasosEnlace: comb };   // versión 1.7.7 (R8): los pasos de la combinación, para el informe CSV
  ej?.alRecalcular();
  avisoPlano();
}

// Elementos de la interfaz que solo se ven con el repetidor; con él, nombres de los extremos del salto que se ve
function pintarModoRep(on) {
  const v = salto();
  $$('.rep-saltos').forEach((g) => { if (!g.closest('#s-rep')) g.hidden = !on; });
  const pas = on && pasivoEf(), nom = pas ? 'Tramo' : 'Salto';   // versión 1.7.6: en el pasivo, «tramos»
  $$('.rep-saltos button[data-salto]').forEach((b) => { b.setAttribute('aria-pressed', String(+b.dataset.salto === v)); b.textContent = `${nom} ${b.dataset.salto} · ${b.dataset.salto === '1' ? 'A–R' : 'R–B'}`; });
  $('#rep-tarjeta-tit').textContent = `Enlace con repetidor ${pas ? 'pasivo' : 'activo'} A–R–B`;
  $('#s-rep .rep-nota-pasivo').hidden = !pas;
  $('#s-rep .rep-nota-activo').hidden = pas;
  $('#s-rep').hidden = !on;
  $('#sum-rep').hidden = !on;
  $('.cifras-resumen').hidden = on;
  $('#disp-rep').hidden = !on;
  $('#cap-rep').hidden = !on;
  const [I, D] = extremosSalto();
  $('#r-ha-etq').textContent = `Antena ${I.n}`;
  $('#r-hb-etq').textContent = `Antena ${D.n}`;
  const op = $('#altmin-var').options;
  op[0].textContent = `${D.n}, con ${I.n} a su altura actual`;
  op[1].textContent = `${I.n}, con ${D.n} a su altura actual`;
  op[2].textContent = `La misma altura en ${I.n} y en ${D.n}`;
  if (on) $('#rep-ver-texto').textContent = `El perfil (pestaña Enlace), la altura mínima y las tarjetas de abajo muestran el ${nom.toLowerCase()} ${v} (${v === 1 ? 'A → R' : 'R → B'}).`;
}

// Peor estado de despeje de los dos saltos (para la pastilla del resumen)
const ORDEN_DESPEJE = { despejado: 0, fresnel: 1, obstruido: 2 };
function pintarResumenRep(c) {
  const evs = c.saltos.map((x) => evaluarEnlace(x.pres, x.an, x.dif, f, x.resModelo));
  const ev = evs[c.peor - 1], sp = c.saltos[c.peor - 1];
  const nombre = (x) => `${x.s.nombres[0]} → ${x.s.nombres[1]}`;
  const caja = $('#sum-veredicto');
  caja.className = `veredicto-global solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  $('#sum-titulo').textContent = `Con repetidor: ${ev.titulo.charAt(0).toLowerCase()}${ev.titulo.slice(1)}`;
  $('#sum-texto').textContent = `Manda el salto ${c.peor} (${nombre(sp)}), el de menor margen. ${ev.texto}`;
  const ans = c.saltos.map((x) => x.an);
  const chip = $('#chip-perfil');
  if (ans.every(Boolean)) {
    const peorAn = ans.reduce((m, x) => (ORDEN_DESPEJE[x.estado] > ORDEN_DESPEJE[m.estado] ? x : m));
    chip.className = `chip solo-revelado ${{ despejado: 'bien', fresnel: 'aviso', obstruido: 'mal' }[peorAn.estado]}`;
    chip.textContent = { despejado: 'Despejado', fresnel: 'Fresnel invadido', obstruido: 'Sin visión directa' }[peorAn.estado];
  }
  const fila = (t, val) => `<tr><th scope="row">${t}</th>${c.saltos.map((x, i) => `<td class="oculta${i + 1 === c.peor && /Margen/.test(t) ? ' peor' : ''}">${val(x, evs[i])}</td>`).join('')}</tr>`;
  $('#sum-rep').innerHTML = `<table class="tabla-rep-res"><thead><tr><th></th>${c.saltos.map((x) => `<th scope="col">Salto ${x.id} · ${esc(nombre(x))}</th>`).join('')}</tr></thead><tbody>
    ${fila('Distancia', (x) => `${f(x.dKm, x.dKm < 10 ? 2 : 1)} km`)}
    ${fila('Pérdidas totales', (x, e) => `${f(x.resModelo.perdida + e.J, 1)} dB`)}
    ${fila('Potencia recibida', (x, e) => `${f(x.pres.prx - e.J, 1)} dBm`)}
    ${fila('Margen', (x, e) => `${f(e.margenCorregido, 1)} dB`)}
    ${fila('Despeje mínimo', (x) => (x.an?.peor ? `${f(x.an.peor.relacion * 100, 0)} % de r₁` : '—'))}
  </tbody></table>`;
  $('#sum-nota').textContent = !ans.every(Boolean) ? 'Esperando el perfil del terreno de los dos saltos.'
    : `Repetidor activo en ${estado.r.nombre && estado.r.nombre !== 'R' ? `R (${estado.r.nombre})` : 'R'}: el enlace funciona si funcionan los dos saltos. Margen del enlace = el del peor salto (${f(c.margen, 1)} dB).${c.avisos?.length ? ` ${c.avisos.join(' ')}` : ''}`;
}

// Tarjeta «Enlace con repetidor activo A–R–B» de Cálculos: cada salto y el enlace
function pintarTablaRep(c) {
  const [x1, x2] = c.saltos;
  const evs = c.saltos.map((x) => evaluarEnlace(x.pres, x.an, x.dif, f, x.resModelo));
  const fq = (x) => (x.s.fMHz >= 1000 ? `${f(x.s.fMHz / 1000, 3)} GHz` : `${f(x.s.fMHz, 1)} MHz`);
  const pc = (u) => (u == null ? '—' : `${textoPorcentaje(u, f)} %`);
  const fila = (t, a, b, en = '') => `<tr><th scope="row">${t}</th><td class="oculta">${a}</td><td class="oculta">${b}</td><td class="oculta">${en}</td></tr>`;
  const U = (x) => (x.disp && !x.disp.pendiente && !x.disp.error ? x.disp.indisp : null);
  $('#rep-tabla').innerHTML = `<table class="tabla-rep-res"><thead><tr><th></th><th scope="col">Salto 1 · A → R</th><th scope="col">Salto 2 · R → B</th><th scope="col">Enlace</th></tr></thead><tbody>
    ${fila('Distancia', `${f(x1.dKm, 3)} km`, `${f(x2.dKm, 3)} km`, `${f(c.dKm, 3)} km`)}
    ${fila('Frecuencia', fq(x1), fq(x2))}
    ${fila('Potencia transmitida', `${f(x1.s.ptxDbm, 1)} dBm`, `${f(x2.s.ptxDbm, 1)} dBm`)}
    ${fila('Ganancias (tx · rx)', `${f(x1.e.gtx, 1)} · ${f(x1.e.grx, 1)} dBi`, `${f(x2.e.gtx, 1)} · ${f(x2.e.grx, 1)} dBi`)}
    ${fila('Pérdidas del trayecto', `${f(x1.resModelo.perdida + (x1.gases?.A || 0) + (x1.e.lpol || 0) + evs[0].J, 1)} dB`, `${f(x2.resModelo.perdida + (x2.gases?.A || 0) + (x2.e.lpol || 0) + evs[1].J, 1)} dB`)}
    ${fila('Potencia recibida', `${f(x1.pres.prx - evs[0].J, 1)} dBm`, `${f(x2.pres.prx - evs[1].J, 1)} dBm`)}
    ${fila('Umbral del receptor', `${f(x1.s.sens, 1)} dBm (R)`, `${f(x2.s.sens, 1)} dBm (B)`)}
    ${fila('<b>Margen</b>', `<b>${f(evs[0].margenCorregido, 1)} dB</b>`, `<b>${f(evs[1].margenCorregido, 1)} dB</b>`, `<b>${f(c.margen, 1)} dB</b> (salto ${c.peor})`)}
    ${fila('Despeje mínimo', x1.an?.peor ? `${f(x1.an.peor.relacion * 100, 0)} % de r₁` : '—', x2.an?.peor ? `${f(x2.an.peor.relacion * 100, 0)} % de r₁` : '—')}
    ${fila('Indisponibilidad (P.530)', pc(U(x1)), pc(U(x2)), c.U == null ? '—' : `${pc(c.U)} · ${textoTiempo(c.min, f)}/año`)}
  </tbody></table>`;
  const ev = evs[c.peor - 1];
  const v = $('#rep-veredicto');
  v.className = `veredicto solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  v.innerHTML = `<b>Enlace con repetidor: ${esc(ev.titulo.charAt(0).toLowerCase() + ev.titulo.slice(1))}.</b> Manda el salto ${c.peor} (margen ${f(c.margen, 1)} dB).` +
    (c.U != null ? ` El salto ${c.domina} consume el ${f(c.parte[c.domina - 1] * 100, 0)} % del tiempo de corte.` : '') +
    (c.avisos?.length ? ` ${esc(c.avisos.join(' '))}` : '');
}

// Versión 1.7.6: resumen y tarjeta del repetidor pasivo (un solo enlace con receptor en B)
const perdidaTramo = (x, J) => x.resModelo.perdida + (x.gases?.A || 0) + (x.e.lpol || 0) + J;
function pintarResumenPasivo(c) {
  const ev = c.ev;
  const caja = $('#sum-veredicto');
  caja.className = `veredicto-global solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  $('#sum-titulo').textContent = `Con repetidor pasivo: ${ev.titulo.charAt(0).toLowerCase()}${ev.titulo.slice(1)}`;
  $('#sum-texto').textContent = `Un solo enlace de A a B: margen en B de ${f(c.margen, 1)} dB. ${ev.texto}`;
  const ans = c.saltos.map((x) => x.an);
  const chip = $('#chip-perfil');
  if (ans.every(Boolean)) {
    const peorAn = ans.reduce((m, x) => (ORDEN_DESPEJE[x.estado] > ORDEN_DESPEJE[m.estado] ? x : m));
    chip.className = `chip solo-revelado ${{ despejado: 'bien', fresnel: 'aviso', obstruido: 'mal' }[peorAn.estado]}`;
    chip.textContent = { despejado: 'Despejado', fresnel: 'Fresnel invadido', obstruido: 'Sin visión directa' }[peorAn.estado];
  }
  const [x1, x2] = c.saltos;
  const fila = (t, a, b) => `<tr><th scope="row">${t}</th><td class="oculta">${a}</td><td class="oculta">${b}</td></tr>`;
  $('#sum-rep').innerHTML = `<table class="tabla-rep-res"><thead><tr><th></th><th scope="col">Tramo 1 · A → R</th><th scope="col">Tramo 2 · R → B</th></tr></thead><tbody>
    ${fila('Distancia', `${f(x1.dKm, x1.dKm < 10 ? 2 : 1)} km`, `${f(x2.dKm, x2.dKm < 10 ? 2 : 1)} km`)}
    ${fila('Pérdidas del tramo', `${f(perdidaTramo(x1, c.J1), 1)} dB`, `${f(perdidaTramo(x2, c.J2), 1)} dB`)}
    ${fila('Potencia al final', `${f(c.prxR, 1)} dBm (en R)`, `${f(c.prxB, 1)} dBm (en B)`)}
    ${fila('Despeje mínimo', x1.an?.peor ? `${f(x1.an.peor.relacion * 100, 0)} % de r₁` : '—', x2.an?.peor ? `${f(x2.an.peor.relacion * 100, 0)} % de r₁` : '—')}
  </tbody></table>`;
  $('#sum-nota').textContent = !ans.every(Boolean) ? 'Esperando el perfil del terreno de los dos tramos.'
    : `Repetidor pasivo en ${estado.r.nombre && estado.r.nombre !== 'R' ? `R (${estado.r.nombre})` : 'R'}: dos antenas espalda con espalda, sin receptor. Margen del enlace = el de B (${f(c.margen, 1)} dB).${c.avisos?.length ? ` ${c.avisos.join(' ')}` : ''}`;
}
function pintarTablaPasivo(c) {
  const [x1, x2] = c.saltos;
  const fq = (x) => (x.s.fMHz >= 1000 ? `${f(x.s.fMHz / 1000, 3)} GHz` : `${f(x.s.fMHz, 1)} MHz`);
  const pc = (u) => (u == null ? '—' : `${textoPorcentaje(u, f)} %`);
  const fila = (t, a, b, en = '') => `<tr><th scope="row">${t}</th><td class="oculta">${a}</td><td class="oculta">${b}</td><td class="oculta">${en}</td></tr>`;
  const d = c.dispPas;
  $('#rep-tabla').innerHTML = `<table class="tabla-rep-res"><thead><tr><th></th><th scope="col">Tramo 1 · A → R</th><th scope="col">Tramo 2 · R → B</th><th scope="col">Enlace</th></tr></thead><tbody>
    ${fila('Distancia', `${f(x1.dKm, 3)} km`, `${f(x2.dKm, 3)} km`, `${f(c.dKm, 3)} km (recta A–B ${f(c.dAB, 3)} km)`)}
    ${fila('Frecuencia', fq(x1), fq(x2), 'una sola')}
    ${fila('Ganancias', `A ${f(x1.e.gtx, 1)} · R ${f(x1.e.grx, 1)} dBi`, `R ${f(x2.e.gtx, 1)} · B ${f(x2.e.grx, 1)} dBi`, `latiguillo de R: ${f(c.lc, 1)} dB`)}
    ${fila('Pérdidas del trayecto', `${f(perdidaTramo(x1, c.J1), 1)} dB`, `${f(perdidaTramo(x2, c.J2), 1)} dB`, `${f(perdidaTramo(x1, c.J1) + perdidaTramo(x2, c.J2), 1)} dB`)}
    ${fila('Potencia al principio', `${f(x1.s.ptxDbm, 1)} dBm (A)`, `${f(c.ptx2, 1)} dBm (R, tras el latiguillo)`)}
    ${fila('Potencia al final', `${f(c.prxR, 1)} dBm (R)`, `${f(c.prxB, 1)} dBm (B)`)}
    ${fila('<b>Margen</b>', '—', '—', `<b>${f(c.margen, 1)} dB</b> (en B, umbral ${f(c.sens, 1)} dBm)`)}
    ${fila('Despeje mínimo', x1.an?.peor ? `${f(x1.an.peor.relacion * 100, 0)} % de r₁` : '—', x2.an?.peor ? `${f(x2.an.peor.relacion * 100, 0)} % de r₁` : '—')}
    ${fila('Multitrayecto (P.530 § 2.3)', pc(d?.mp.p1), pc(d?.mp.p2), pc(d?.mp.pAnual))}
    ${fila('Lluvia (P.530 § 2.4.6.4)', '—', '—', d ? `${pc(d.ll.p)} (d₁ + d₂${d.ll.nota1 ? ', Nota 1' : ''})` : '—')}
    ${fila('Indisponibilidad', '', '', c.U == null ? '—' : `${pc(c.U)} · ${textoTiempo(c.min, f)}/año`)}
  </tbody></table>`;
  const ev = c.ev;
  const v = $('#rep-veredicto');
  v.className = `veredicto solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  v.innerHTML = `<b>Enlace con repetidor pasivo: ${esc(ev.titulo.charAt(0).toLowerCase() + ev.titulo.slice(1))}.</b> Margen en B: ${f(c.margen, 1)} dB${c.peorTramo ? `; peor despeje en el tramo ${c.peorTramo}` : ''}.` +
    (c.avisos?.length ? ` ${esc(c.avisos.join(' '))}` : '');
}

// Vista básica: sin el desglose de la línea y los accesorios (el total L_A, L_B sí se usa y se ve)
// Versión 1.7.7: en la básica, de la difracción solo ν, J y el total (sin la lista de obstáculos, el secundario ni T_c)
const PASOS_DIF_COMPLETA = new Set(['dif-obst', 'dif-sec', 'dif-tc']);
const pasosVista = (pasos) => (basica() ? pasos.filter((p) => !/(^|-)linea-/.test(p.id) && !PASOS_DIF_COMPLETA.has(p.id.replace(/^s[12]-/, ''))) : pasos);

// Nota de la vista básica (pestaña Datos): lo de la vista completa que sigue guardado
function pintarNotaBasica() {
  const caja = $('#nota-basica-extra');
  if (!caja) return;
  if (!basica()) { caja.textContent = ''; return; }
  const guardado = [];
  if (estado.modelo === 'longley-rice') guardado.push('el modelo Longley–Rice');
  if (estado.gases) guardado.push('la atenuación por gases');
  if (estado.disp.objetivo === 'f1703') guardado.push('el objetivo de disponibilidad de la UIT-R F.1703 (aquí se usa el 99,999 %)');
  if (estado.altcrit.criterio === 'p530') guardado.push('el criterio de despeje de la P.530');
  // Versión 1.7.6: en la básica, el activo se aplica (sin el umbral, la potencia ni la frecuencia propios de R); el pasivo, no
  if (estado.r?.activo && estado.r.tipo === 'pasivo') guardado.push('el repetidor pasivo R (aquí se calcula el enlace directo A–B)');
  else if (estado.r?.activo && (estado.r.p != null || estado.r.sens != null || estado.r.f2 != null)) guardado.push('el umbral, la potencia o la frecuencia propios del repetidor R (aquí R usa la sensibilidad de abajo, la potencia de A y la frecuencia del enlace)');
  const t = [];
  if (guardado.length) t.push(`En la vista completa están elegidos ${guardado.join(', ').replace(/, ([^,]*)$/, ' y $1')}: aquí no se aplican.`);
  const calc = ['a', 'b'].filter((s) => estado[s].linea?.modo === 'calculada').map((s) => s.toUpperCase());
  if (calc.length) t.push(`Las pérdidas de ${calc.join(' y ')} son las calculadas con su línea y sus accesorios (el detalle está en la vista completa).`);
  caja.textContent = t.join(' ');
}

// ---------------------------------------------------------------------
// Altura mínima de las antenas para despejar el 60 % de r1 (versión 1.4)
// ---------------------------------------------------------------------
const arriba01 = (h) => (h <= 0 ? 0 : Math.ceil(h * 10 - 1e-9) / 10);   // redondeo hacia arriba al decímetro
function dibujoAltura(an, alt) {
  if (!alt?.b || !$('#altmin').open || ocultando()) { $('#ley-altmin').hidden = true; return null; }
  $('#ley-altmin').hidden = false;
  $('#ley-altmin').lastChild.textContent = p530Ef() ? 'Altura mínima (P.530)' : 'Altura mínima (60 %)';
  const v = estado.altmin, x = alt[v];
  if (v === 'a') return { yA: an.zA + Math.max(0, x.h), yB: an.yB, punto: x.punto, q: x.q };
  if (v === 'b') return { yA: an.yA, yB: an.zB + Math.max(0, x.h), punto: x.punto, q: x.q };
  return { yA: an.zA + Math.max(0, x.h), yB: an.zB + Math.max(0, x.h), punto: x.punto, q: x.q };
}
function pintarAlturas(alt) {
  const [I, D] = extremosSalto();   // versión 1.7.4: en cada salto del repetidor, sus extremos
  const txt = (h) => (h <= 0 ? 'cualquier altura' : `${f(arriba01(h), 1)} m`);
  const donde = (p) => `${f(p.d / 1000, 2)} km de ${I.n} (cota ${f(p.z, 0)} m)`;
  $('#altmin-var').value = estado.altmin;
  const ac = estado.altcrit, p530 = p530Ef();
  $('#altmin-criterio').value = ac.criterio;
  $('#altmin-obst').value = ac.obstaculo;
  $('#altmin-clima').value = ac.clima;
  for (const el of document.querySelectorAll('#altmin [data-p530]')) el.hidden = !p530;
  $('#altmin-resumen').textContent = p530 ? 'Altura mínima de las antenas (UIT-R P.530)' : 'Altura mínima de las antenas (60 % de r₁)';
  $('#altmin-explica').innerHTML = p530
    ? `Criterio completo de la UIT-R P.530-19 (§ 2.2.2.1): la mayor de las alturas que dan 1,0·r₁ de despeje con k = 4/3 (paso 1) y ${ac.clima === 'tropical' && alt?.criterio?.paso3.fraccion === 0.6 ? '0,6' : ac.obstaculo === 'extendido' ? '0,3' : '0,0'}·r₁ con el k<sub>e</sub> superado el 99,9 % del peor mes (pasos 2 y 3)${alt?.ke ? `, aquí k<sub>e</sub> = 157/(144 + 2 670/d) = ${f(alt.ke, 3)}` : ''}. Se redondea hacia arriba al decímetro.`
    : 'Altura de mástil con la que la línea de visión deja libre al menos el 60 % del radio de la 1.ª zona de Fresnel en todo el trayecto, con el factor k de «Datos» (criterio de la UIT-R P.530, § 2.2.2). Se redondea hacia arriba al decímetro.';
  if (!alt?.b) {
    $('#altmin-filas').innerHTML = '<tr><td colspan="3">Esperando el perfil del terreno.</td></tr>';
    $('#altmin-nota').textContent = '';
    $('#altmin-aplicar').disabled = true;
    return;
  }
  const filas = [
    [`${D.n} (con ${I.n} a ${f(I.get(), 1)} m)`, alt.b], [`${I.n} (con ${D.n} a ${f(D.get(), 1)} m)`, alt.a], [`${I.n} y ${D.n}, la misma`, alt.igual],
  ];
  $('#altmin-filas').innerHTML = filas.map(([t, x]) => `<tr><td>${esc(t)}</td><td class="num"><b>${txt(x.h)}</b></td><td>${x.h <= 0 ? '— (ya despeja)' : donde(x.punto)}</td></tr>`).join('');
  const notas = [];
  if (alt.sinCota) notas.push(`⚠ ${alt.sinCota} puntos sin cota no se han tenido en cuenta.`);
  if (modeloEf() === 'longley-rice') notas.push('El criterio es geométrico (despeje de Fresnel con el factor k): no depende del modelo de propagación elegido.');
  if (p530) {
    const paso = (x) => (x.h <= 0 ? '' : x.paso === 1 ? 'paso 1' : 'paso 3');
    notas.push(`Paso que limita: B, ${paso(alt.b) || '—'}; A, ${paso(alt.a) || '—'}; misma altura, ${paso(alt.igual) || '—'}.`);
    const fGHz = R.aMHz(estado.f.v, estado.f.u) / 1000;
    if (fGHz > 13) notas.push('Por encima de unos 13 GHz hay que sumar a esta altura la incertidumbre de la cota del obstáculo (P.530, § 2.2.2.1).');
    if (fGHz < 2) notas.push('Por debajo de unos 2 GHz la P.530 admite fracciones menores de r₁ para no exigir mástiles excesivos.');
  }
  const elegida = alt[estado.altmin];
  if (elegida.h > 500) notas.push('La altura elegida supera los 500 m: no se puede aplicar.');
  $('#altmin-nota').textContent = notas.join(' ');
  $('#altmin-aplicar').disabled = elegida.h > 500;
}
$('#altmin').addEventListener('toggle', () => recalcular());
$('#altmin-var').addEventListener('change', (e) => { estado.altmin = e.target.value; recalcular(); });
$('#altmin-criterio').addEventListener('change', (e) => { estado.altcrit.criterio = e.target.value; recalcular(); });
$('#altmin-obst').addEventListener('change', (e) => { estado.altcrit.obstaculo = e.target.value; recalcular(); });
$('#altmin-clima').addEventListener('change', (e) => { estado.altcrit.clima = e.target.value; recalcular(); });
$('#altmin-aplicar').addEventListener('click', () => {
  const alt = ultimoContexto?.alt;
  if (!alt?.b) return;
  const v = estado.altmin, h = arriba01(alt[v].h);
  if (h > 500) return;
  const [I, D] = extremosSalto();   // versión 1.7.4: los extremos del salto que se ve
  if (v === 'a' || v === 'igual') I.set(h);
  if (v === 'b' || v === 'igual') D.set(h);
  escribirFormulario();
  recalcular();
  const p530 = p530Ef();
  if (p530) contar('altura-p530-aplicada', 'Altura mínima con el criterio de la P.530 aplicada');
  else contar('alturas-aplicadas', 'Altura mínima de antena aplicada');
  const cumple = p530 ? 'cumplen el criterio de despeje de la P.530' : 'despejan el 60 % de r₁';
  toast(v === 'igual' ? `Antenas ${I.n} y ${D.n} a ${f(h, 1)} m: ${cumple}.` : `Antena ${v === 'a' ? I.n : D.n} a ${f(h, 1)} m: ${p530 ? 'cumple el criterio de despeje de la P.530' : 'despeja el 60 % de r₁'}.`);
});

function pintarPresupuesto(e, res, pres, an, pas = null) {
  if (pas) { pintarPresupuestoPasivo(e, res, pres, pas); return; }
  const ok = pres.margen >= 0;
  const libre = !an || an.estado === 'despejado';
  const itm = res.incluyeTerreno;
  $('#tit-presupuesto').textContent = itm ? 'Presupuesto con Longley–Rice' : 'Presupuesto en espacio libre';
  $('#etq-perdida').innerHTML = itm ? 'Pérdidas Longley–Rice (L<sub>b</sub>)' : 'Pérdidas en espacio libre';
  $('#res-perdida').textContent = `${f(res.perdida, 1)} dB`;
  $('#res-pire').textContent = `${f(pres.pire, 1)} dBm`;
  $('#res-prx').textContent = `${f(pres.prx, 1)} dBm`;
  $('#res-margen').textContent = `${f(pres.margen, 1)} dB`;
  $('#res-ptx').textContent = `${f(e.ptxDbm, 2)} dBm`;
  const v = $('#veredicto-presupuesto');
  const clase = !ok ? 'mal' : libre ? 'bien' : 'aviso';   // mismo criterio que la evaluación global
  v.className = `veredicto solo-revelado ${clase}`;
  const t = res.parametros?.tiempo ?? 50;
  v.innerHTML = itm
    ? (ok ? `<b>Nivel suficiente según Longley–Rice.</b> La señal recibida supera la sensibilidad en ${f(pres.margen, 1)} dB durante el ${f(t, Number.isInteger(t) ? 0 : 1)}&nbsp;% del tiempo. El modelo ya incluye el efecto del relieve` +
        (libre ? '.' : `, pero ${an.estado === 'obstruido' ? 'el relieve corta la línea de visión' : 'el relieve invade la 1.ª zona de Fresnel'}: mira la evaluación.`)
      : `<b>Nivel insuficiente según Longley–Rice.</b> Faltan ${f(-pres.margen, 1)} dB para alcanzar la sensibilidad durante el ${f(t, Number.isInteger(t) ? 0 : 1)}&nbsp;% del tiempo.`)
    : !ok
    ? `<b>Nivel insuficiente.</b> Faltan ${f(-pres.margen, 1)} dB para alcanzar la sensibilidad del receptor, incluso en espacio libre.`
    : libre
      ? `<b>Nivel suficiente en espacio libre.</b> La señal recibida supera la sensibilidad en ${f(pres.margen, 1)} dB.`
      : `<b>Suficiente solo en espacio libre.</b> Este margen de ${f(pres.margen, 1)} dB supone el trayecto despejado, pero el relieve ${an.estado === 'obstruido' ? 'corta la línea de visión' : 'invade la 1.ª zona de Fresnel'}. Mira la difracción.`;
  const barra = Math.max(0, Math.min(100, ((pres.prx - e.sens + 20) / 100) * 100));
  $('#barra-margen').style.setProperty('--valor', `${barra}%`);
  $('#barra-margen').className = `barra solo-revelado ${clase}`;
}

// Versión 1.7.6: presupuesto de un tramo del repetidor pasivo. En el tramo 1 no hay receptor en R (sin margen);
// en el tramo 2, la «potencia transmitida» es la que entra en la antena de R hacia B (la captada en R menos el latiguillo).
function pintarPresupuestoPasivo(e, res, pres, pas) {
  const c = pas.c, itm = res.incluyeTerreno;
  $('#tit-presupuesto').textContent = `${itm ? 'Presupuesto con Longley–Rice' : 'Presupuesto en espacio libre'} · tramo ${pas.tramo} del repetidor pasivo`;
  $('#etq-perdida').innerHTML = itm ? 'Pérdidas Longley–Rice (L<sub>b</sub>)' : 'Pérdidas en espacio libre';
  $('#res-perdida').textContent = `${f(res.perdida, 1)} dB`;
  $('#res-pire').textContent = `${f(pres.pire, 1)} dBm`;
  $('#res-prx').textContent = `${f(pres.prx, 1)} dBm`;
  $('#res-ptx').textContent = `${f(e.ptxDbm, 2)} dBm`;
  $('#res-margen').textContent = pas.tramo === 1 ? '—' : `${f(pres.margen, 1)} dB`;
  const v = $('#veredicto-presupuesto');
  const ok = c.margen >= 0, clase = c.ev.nivel === 'pendiente' ? '' : c.ev.nivel;
  v.className = `veredicto solo-revelado ${clase}`;
  v.innerHTML = pas.tramo === 1
    ? `<b>Tramo 1 del repetidor pasivo (A → R).</b> La antena de R que mira a A capta ${f(pres.prx, 1)} dBm${c.J1 ? ` (${f(c.prxR, 1)} dBm con la difracción del tramo)` : ''}. En R no hay receptor: esa potencia pasa por el latiguillo (${f(c.lc, 1)} dB) a la antena que mira a B. El margen del enlace es el de B: ${f(c.margen, 1)} dB.`
    : `<b>Tramo 2 del repetidor pasivo (R → B).</b> La potencia «transmitida» es la que entra en la antena de R que mira a B (la captada en R menos el latiguillo). ${ok ? `En B la señal supera el umbral en ${f(c.margen, 1)} dB` : `En B faltan ${f(-c.margen, 1)} dB para alcanzar el umbral`}${c.J1 || c.J2 ? ' (con la difracción de los dos tramos)' : ''}: es el único margen del enlace.`;
  const barra = Math.max(0, Math.min(100, ((c.prxB - c.sens + 20) / 100) * 100));
  $('#barra-margen').style.setProperty('--valor', `${barra}%`);
  $('#barra-margen').className = `barra solo-revelado ${ok ? (c.ev.nivel === 'bien' ? 'bien' : 'aviso') : 'mal'}`;
}

function pintarDifraccion(pres, an, dif, res, pas = null) {
  // Con Longley–Rice aplicado, la tarjeta de filo de cuchillo se sustituye por la del ITM
  $('#tarjeta-dif').hidden = !!res?.incluyeTerreno;
  const hay = an && dif;
  // Versión 1.7.7: número de obstáculos, método de la P.526-16 y comparación de métodos
  $('#res-dif-n').textContent = hay && dif.n != null ? (dif.metodo === 'dos-filos' ? `${dif.n} (se combinan 2)` : `${dif.n}`) : '—';
  pintarMetodoDif(hay ? dif : null);
  $('#res-dif-h').textContent = hay ? `${f(dif.h, 1)} m` : '—';
  $('#res-dif-nu').textContent = hay ? f(dif.nu, 2) : '—';
  $('#res-dif-j').textContent = hay ? `${f(dif.J, 1)} dB` : '—';
  $('#res-dif-prx').textContent = hay ? `${f(pres.prx - dif.J, 1)} dBm` : '—';
  $('#res-dif-margen').textContent = hay && !(pas && pas.tramo === 1) ? `${f(pres.margen - dif.J, 1)} dB` : '—';
  const ev = pas ? pas.c.ev : evaluarEnlace(pres, an, dif, f, res);   // pasivo: la evaluación de todo el enlace
  const v = $(res?.incluyeTerreno ? '#veredicto-itm' : '#veredicto-global');
  $(res?.incluyeTerreno ? '#veredicto-global' : '#veredicto-itm').innerHTML = '';
  v.className = `veredicto solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  v.innerHTML = `<b>${esc(ev.titulo)}.</b> ${esc(ev.texto)}`;
}

// Versión 1.7.7: qué método de difracción se aplica y tabla de comparación (vista completa)
function pintarMetodoDif(dif) {
  const nota = $('#dif-metodo'), det = $('#dif-comp');
  const hayPerdida = dif && dif.L1 > 0;
  nota.hidden = !hayPerdida;
  det.hidden = !hayPerdida;
  if (!hayPerdida) { $('#dif-comp-tabla').innerHTML = ''; return; }
  const s = dif.secundario;
  const fuera = dif.fuera > 0 ? ` Hay ${dif.n} obstáculos; ${dif.fuera === 1 ? 'uno no entra' : `${dif.fuera} no entran`} en el cálculo (en gris en el perfil): la norma combina como máximo dos.` : '';
  nota.innerHTML = s
    ? `<b>Dos obstáculos</b> (UIT-R P.526-16 § 4.3, filo predominante, ec. 41–43): J = L<sub>1</sub> + L<sub>2</sub> − T<sub>c</sub> = ${f(dif.L1, 1)} + ${f(s.L2, 1)} − ${f(s.Tc, 1)}${s.limitado ? ` → ${f(dif.J, 1)} dB (criterio de la app: no menos que el principal solo)` : ` = ${f(dif.J, 1)} dB`}.${fuera}`
    : `<b>Un obstáculo</b> (UIT-R P.526-16 § 4.1, ec. 26 y 31): J = J(ν) = ${f(dif.J, 1)} dB.${fuera}`;
  const c = dif.comparacion || {}, B = c.bullington;
  const filas = [[`<b>P.526-16 § 4.3, filo predominante</b> (ec. 41–43)${s ? '' : ' = § 4.1 con un obstáculo'}`, 'Norma · <b>la que usa la app</b>', dif.J, 'Intermedia: T<sub>c</sub> corrige el exceso de Deygout']];
  if (s && c.epstein) filas.push([`Epstein–Peterson con L<sub>c</sub> (ec. 39–40)`, `Norma${c.epstein.valida ? '' : ' · <span class="aviso-texto">fuera de su validez: L<sub>1</sub> o L<sub>2</sub> &lt; 15 dB</span>'}`, c.epstein.L, 'Optimista (subestima la pérdida)']);
  if (s && c.deygout) filas.push(['Deygout sin corrección (L<sub>1</sub> + L<sub>2</sub>)', 'Deygout (1966)', c.deygout.L, 'Pesimista (sobrestima la pérdida)']);
  if (B) {
    filas.push([`Bullington (§ 4.5.1, ec. 57)`, 'Norma (método general automático)', B.Lb, 'Incluye una corrección empírica de 10 + 0,02·d dB']);
    filas.push([`Bullington sin corrección (ec. ${B.caso === 1 ? '52' : '56'})`, 'Bullington (1947)', B.Luc, 'El más optimista con varios obstáculos']);
  }
  $('#dif-comp-tabla').innerHTML = `<p class="nota">La pérdida por difracción depende del método. Esta tabla muestra la horquilla con los ${s ? 'mismos dos obstáculos' : 'datos de este perfil'}; solo la primera fila entra en el margen.</p>
    <div class="tabla-scroll"><table class="tabla-dif"><thead><tr><th>Método</th><th>Fuente</th><th>Pérdida</th><th>Tendencia</th></tr></thead><tbody>${filas.map(([m, fu, L, t]) => `<tr><td>${m}</td><td>${fu}</td><td class="num">${f(L, 1)} dB</td><td>${t}</td></tr>`).join('')}</tbody></table></div>
    <p class="nota">Tendencias: NTIA TR-26-580 (DeMinco, McKenna y Johnk, 2025), que compara los métodos con el de Vogler en un ejemplo de cuatro filos a 1500 MHz (Vogler 97,2 dB; Deygout 99,9; Epstein–Peterson 95,9; Bullington 46,6). Con Longley–Rice activado, el relieve ya está en su pérdida y esta tabla no se usa.</p>`;
}

// ---------------------------------------------------------------------
// Objetivo de disponibilidad (versión 1.7.2, D1): selector de «Datos», línea del resumen y bloque
// de la tarjeta «Disponibilidad del enlace». El cálculo está en objetivo.js.
// ---------------------------------------------------------------------
function escribirObjetivo() {
  const sel = $('#obj'), otro = $('#obj-otro'), rep = $('#obj-reparto');
  const opF = sel.querySelector('option[value="f1703"]');
  opF.hidden = opF.disabled = basica();          // la F.1703 solo en la vista completa
  const f1703 = estado.disp.objetivo === 'f1703' && !basica();
  const obj = f1703 ? null : objetivoDatos(0).objetivo;
  const fijo = OBJETIVOS.includes(obj);
  // Mientras se escribe un valor propio no se toca el selector
  if (document.activeElement !== otro) {
    sel.value = f1703 ? 'f1703' : fijo ? String(obj) : 'otro';
    otro.value = f1703 || fijo ? '' : String(obj).replace('.', ',');
    errorCampo(otro, '');
  }
  $('#obj-otro-campo').hidden = sel.value !== 'otro';
  $$('.f1703-campo').forEach((el) => { el.hidden = !f1703; });
  $('#obj-tramo').value = f1703Estado().tramo;
  if (document.activeElement !== rep) { rep.value = String(f1703Estado().reparto).replace('.', ','); errorCampo(rep, ''); }
  pintarTextoObjetivo();
}
// Texto bajo el selector: tiempo admitido (con la F.1703 depende de la longitud del enlace)
function pintarTextoObjetivo() {
  const od = objetivoDatos(R.distanciaKm(estado.a, estado.b));
  const g = od.f1703;
  if (!g) {
    const adm = tiempoAdmitido(od.objetivo);
    $('#obj-tiempo').textContent = `Corte admitido: ${textoPorcentaje(adm.U, f)} % del año ≈ ${textoTiempo(adm.min, f)} al año`;
    return;
  }
  const Uprop = (g.Uprop / 100) * 525960;
  $('#obj-tiempo').textContent = `UIT-R F.1703, ${g.nombre}, L = ${f(g.dKm, 1)} km${g.dKm < g.Lef ? ' (se toman 50 km)' : ''}: AR = ${textoObjetivo(g.AR * 100, f)}, ${textoTiempo(g.minAR, f)} al año por todas las causas. `
    + `Para la propagación (${f(g.reparto, 0)} %): ${textoPorcentaje(g.Uprop, f)} % del año ≈ ${textoTiempo(Uprop, f)} al año.${g.reparto === 100 ? ' Condición necesaria: los cortes por equipos van aparte.' : ''}`;
}
function ponerObjetivo(v) {
  estado.disp.objetivo = v;
  contar('objetivo-disponibilidad', 'Objetivo de disponibilidad elegido');
  escribirObjetivo();
  recalcular();
}
$('#obj').addEventListener('change', (ev) => {
  const v = ev.target.value;
  $('#obj-otro-campo').hidden = v !== 'otro';
  if (v === 'otro') { $('#obj-otro').value = String(objetivoDatos(0).objetivo ?? OBJETIVO_DEFECTO).replace('.', ','); $('#obj-otro').focus(); return; }
  ponerObjetivo(v === 'f1703' ? 'f1703' : +v);
});
$('#obj-tramo').addEventListener('change', (ev) => { f1703Estado().tramo = ev.target.value; ponerObjetivo('f1703'); });
$('#obj-reparto').addEventListener('change', (ev) => {
  const v = R.leerNumero(ev.target.value);
  const ok = Number.isFinite(v) && v >= 1 && v <= 100;
  errorCampo(ev.target, ok ? '' : 'Escribe un porcentaje entre 1 y 100');
  if (ok) { f1703Estado().reparto = v; ponerObjetivo('f1703'); }
});
$('#obj-otro').addEventListener('change', (ev) => {
  const v = R.leerNumero(ev.target.value);
  const ok = Number.isFinite(v) && v >= OBJETIVO_MIN && v <= OBJETIVO_MAX;
  errorCampo(ev.target, ok ? '' : `Escribe un porcentaje entre ${f(OBJETIVO_MIN, 0)} y ${f(OBJETIVO_MAX, 4)}`);
  if (ok) ponerObjetivo(v);
});

function pintarObjetivo(o) {
  const linea = $('#sum-obj'), caja = $('#disp-obj');
  pintarTextoObjetivo();
  linea.hidden = !o;
  if (!o) { caja.innerHTML = ''; return; }
  const nombre = nombreObjetivo(o, f);
  const tAdm = textoTiempo(o.minObj, f);
  if (o.pendiente || o.error) {
    linea.className = 'sum-obj solo-revelado';
    linea.innerHTML = `<b>Objetivo de disponibilidad ${esc(nombre)}</b> ${esc(o.error ? `No se puede comprobar: ${o.error}` : o.pendiente)}`;
    caja.innerHTML = o.error ? '' : `<p class="nota">${esc(o.pendiente)}</p>`;
    return;
  }
  const clase = o.cumple ? 'bien' : 'mal';
  const cada = o.saltos ? ' en cada salto' : '';   // versión 1.7.4: con el repetidor, el mismo Δ en los dos saltos
  const dif = !o.alcanzable ? '' : o.dF >= 0 ? `sobran ${f(o.dF, 1)} dB` : `faltan ${f(-o.dF, 1)} dB`;
  linea.className = `sum-obj solo-revelado ${clase}`;
  linea.innerHTML = basica()
    ? `<b>Disponibilidad (dato informativo): ${o.cumple ? 'cumple' : 'no cumple'} el objetivo ${esc(nombre)}.</b> Corte estimado por lluvia y multitrayecto: unos ${esc(textoTiempo(o.min, f))} al año (se admiten ${esc(tAdm)}).`
    : `<b>Disponibilidad: ${o.cumple ? 'cumple' : 'no cumple'} el objetivo ${esc(nombre)}.</b> ${esc(textoTiempo(o.min, f))} al año de corte por propagación (UIT-R P.530${o.saltos ? ', suma de los dos saltos' : o.pasivo ? ', repetidor pasivo: multitrayecto de los dos tramos y lluvia del recorrido' : ''}) frente a ${esc(tAdm)} admitidos${dif ? `; ${dif} de margen${cada}` : ''}.`;
  const pc = (x) => `${textoPorcentaje(x, f)} %`;
  caja.innerHTML = `
    <div class="veredicto ${clase}"><b>${o.cumple ? 'Cumple' : 'No cumple'} el objetivo ${esc(nombre)}.</b> ${o.alcanzable ? (o.dF >= 0 ? `Sobran ${f(o.dF, 1)} dB de margen${cada}.` : `Faltan ${f(-o.dF, 1)} dB de margen${cada}.`) : 'No se alcanza con el método de la P.530.'}</div>
    ${o.f1703 ? `<p class="nota">Objetivo de la <b>UIT-R F.1703</b> para un enlace de <b>${esc(o.f1703.nombre)}</b> de ${f(o.f1703.Lef, 1)} km${o.f1703.dKm < o.f1703.Lef ? ' (la Recomendación toma como mínimo 50 km)' : ''}: AR = ${esc(textoObjetivo(o.f1703.AR * 100, f))} (${esc(textoTiempo(o.f1703.minAR, f))} al año) y unos ${f(o.f1703.OI, 0)} cortes al año, por <b>todas las causas</b> y en cada sentido. La Recomendación no reparte ese tiempo entre la propagación y los equipos: aquí se deja el ${f(o.f1703.reparto, 0)} % para la propagación${o.f1703.reparto === 100 ? ', así que cumplirlo es una <b>condición necesaria</b> (los cortes por equipos van aparte)' : ''}. La OI no se comprueba: la P.530 no da el número de cortes.</p>` : ''}
    <dl class="cifras">
      <div><dt>Corte admitido por el objetivo</dt><dd>${pc(o.Uobj)} · ${esc(tAdm)} al año</dd></div>
      <div><dt>Corte por propagación (P.530)</dt><dd>${pc(o.U)} · ${esc(textoTiempo(o.min, f))} al año</dd></div>
      ${o.saltos ? `<div><dt>Corte de cada salto (U<sub>1</sub> · U<sub>2</sub>)</dt><dd>${pc(o.U1)} · ${pc(o.U2)}</dd></div>
      <div><dt>Margen F de cada salto</dt><dd>${f(o.F1, 1)} · ${f(o.F2, 1)} dB</dd></div>
      <div><dt>Margen necesario (mismo Δ en cada salto)</dt><dd>${o.alcanzable ? `${f(o.F1 - o.dF, 1)} · ${f(o.F2 - o.dF, 1)} dB` : '—'}</dd></div>`
    : `<div><dt>Margen F</dt><dd>${f(o.F, 1)} dB</dd></div>
      <div><dt>Margen necesario F<sub>nec</sub></dt><dd>${o.alcanzable ? `${f(o.Fnec, 1)} dB` : '—'}</dd></div>`}
    </dl>
    <p class="nota">Con el margen actual, el corte se debe sobre todo ${o.domina === 'lluvia' ? 'a la lluvia' : 'al multitrayecto'}. El objetivo se elige en <b>Datos</b>.${o.f1703 ? '' : ' El 99,999 % («cinco nueves») es un criterio de diseño habitual del sector, no un valor de la UIT; aquí se compara solo con los cortes por propagación (los de los equipos, la alimentación o el mantenimiento van aparte).'}</p>
    ${o.avisos.length ? `<p class="aviso-texto">⚠ ${o.avisos.map(esc).join('<br>⚠ ')}</p>` : ''}`;
}

// Tira de resumen de la pestaña «Enlace»: cifras clave y estado con color
function pintarResumen(res, pres, an, dif) {
  const ev = evaluarEnlace(pres, an, dif, f, res);
  const J = ev.J;
  const caja = $('#sum-veredicto');
  caja.className = `veredicto-global solo-revelado ${ev.nivel === 'pendiente' ? '' : ev.nivel}`;
  $('#sum-titulo').textContent = ev.titulo;
  $('#sum-texto').textContent = ev.texto;
  $('#sum-perdidas').textContent = `${f(res.perdida + J, 1)} dB`;
  $('#sum-prx').textContent = `${f(pres.prx - J, 1)} dBm`;
  const m = $('#sum-margen');
  m.textContent = `${f(ev.margenCorregido, 1)} dB`;
  m.className = `oculta ${ev.margenCorregido < 0 ? 'mal' : ''}`;
  const d = $('#sum-despeje');
  d.textContent = an?.peor ? `${f(an.peor.relacion * 100, 0)} % de r₁` : '—';
  d.className = `oculta ${an ? { despejado: '', fresnel: 'aviso', obstruido: 'mal' }[an.estado] : ''}`;
  const fl = R.perdidasEspacioLibre(R.distanciaKm(estado.a, estado.b), entradas().fMHz);
  $('#sum-nota').textContent = res.aviso && modeloEf() === 'longley-rice' && an ? res.aviso
    : !an ? 'Esperando el perfil del terreno.'
    : res.incluyeTerreno ? `Pérdidas calculadas con Longley–Rice (modo ${res.detalle.modoTexto.toLowerCase()}) para el ${f(res.parametros.tiempo, Number.isInteger(res.parametros.tiempo) ? 0 : 1)} % del tiempo: ${comparaEspacioLibre(res.perdida, fl, f)}. Ya incluyen el relieve.`
    : J > 0 ? `Incluye la pérdida por difracción de ${textoObstaculos(dif)} (J = ${f(J, 1)} dB, UIT-R P.526-16). En espacio libre serían ${f(res.perdida, 1)} dB de pérdidas y ${f(pres.margen, 1)} dB de margen.`
      : 'Trayecto despejado: las pérdidas son las de espacio libre.';
}

// Versión 1.7.7 (también en la vista básica): cuántos obstáculos entran en la difracción
function textoObstaculos(dif) {
  if (!dif || dif.n == null) return 'los obstáculos';
  const usados = dif.metodo === 'dos-filos' ? 'dos obstáculos' : 'un obstáculo';
  return dif.fuera > 0 ? `${usados} (hay ${dif.n}; la norma combina como máximo dos)` : usados;
}

// Tarjeta de Longley–Rice (pestaña Cálculos): solo con ese modelo elegido
function pintarITM(modelo, res) {
  const caja = $('#tarjeta-itm');
  caja.hidden = modelo.id !== 'longley-rice';
  if (caja.hidden) return;
  const d = res.detalle, v = d?.inter;
  const poner = (id, t) => { $(id).textContent = t; };
  const f1 = (x) => f(Math.abs(x) < 0.05 ? 0 : x, 1);   // sin «−0,0»
  $('#itm-aviso').hidden = !res.aviso;
  $('#itm-aviso').textContent = res.aviso || '';
  poner('#itm-modo', d ? d.modoTexto : '—');
  poner('#itm-afs', d ? `${f1(v.A_fs__db)} dB` : '—');
  poner('#itm-aref', d ? `${f1(v.A_ref__db)} dB` : '—');
  poner('#itm-var', d ? `${f1(v.corregida__db - v.A_ref__db)} dB` : '—');
  poner('#itm-lb', d ? `${f(res.perdida, 1)} dB` : '—');
  poner('#itm-dh', d ? `${f(v.delta_h__meter, 1)} m` : '—');
  poner('#itm-ns', d ? `${f(v.N_s, 1)} · ${f(v.a_e__meter / 6370e3, 2)}` : '—');
  poner('#itm-hzn', d ? `${f(v.d_hzn__meter[0] / 1000, 1)} · ${f(v.d_hzn__meter[1] / 1000, 1)} km` : '—');
  poner('#itm-tiempo-txt', `${f(res.parametros.tiempo, Number.isInteger(res.parametros.tiempo) ? 0 : 1)} %`);
  const av = d?.avisos || [];
  $('#itm-avisos').hidden = !av.length;
  $('#itm-avisos').innerHTML = av.length ? `⚠ ${av.map(esc).join('<br>⚠ ')}` : '';
  if (!d) { $('#veredicto-itm').className = 'veredicto solo-revelado'; $('#veredicto-itm').innerHTML = ''; }
}

// «X dB más/menos que en espacio libre (Y dB)», o «prácticamente iguales» si difieren menos de 0,05 dB
function comparaEspacioLibre(L, fl, fmt) {
  const d = L - fl;
  if (Math.abs(d) < 0.05) return `prácticamente iguales a las de espacio libre (${fmt(fl, 1)} dB)`;
  return `${fmt(Math.abs(d), 1)} dB ${d > 0 ? 'más' : 'menos'} que en espacio libre (${fmt(fl, 1)} dB)`;
}

function pintarFresnel(an) {
  const p = an.peor;
  const v = $('#veredicto-fresnel');
  const chip = $('#chip-perfil');
  // Versión 1.8.3: con árboles y edificios del LiDAR, el texto dice qué invade (el relieve, los árboles o un edificio)
  const [quien, inv1, corta1, sobre] = p?.causa === 'vegetacion' ? ['Los árboles', 'invaden', 'cortan', 'Las copas sobresalen']
    : p?.causa === 'edificio' ? ['Un edificio', 'invade', 'corta', 'El edificio sobresale'] : ['El relieve', 'invade', 'corta', 'El terreno sobresale'];
  const perdida = p?.causa === 'vegetacion' ? 'La app no calcula la atenuación de los árboles: depende de la especie, la densidad, la humedad, los metros de arbolado que cruza el haz y la frecuencia (UIT-R P.833-10), datos que no tiene. Puede ser alta: sube las antenas o evita los árboles.'
    : 'Hay pérdidas adicionales por difracción: sube las antenas o cambia el emplazamiento.';
  const textos = {
    despejado: ['bien', 'Despejado', `<b>Trayecto despejado.</b> En el punto más comprometido queda libre el ${f(p ? p.relacion * 100 : 100, 0)}&nbsp;% del radio de la 1.ª zona de Fresnel (se exige ≥ 60&nbsp;%).`],
    fresnel: ['aviso', 'Fresnel invadido', `<b>${quien} ${inv1} la 1.ª zona de Fresnel.</b> Hay visión directa, pero solo queda libre el ${f(p ? p.relacion * 100 : 0, 0)}&nbsp;% de r₁ (se exige ≥ 60&nbsp;%). ${perdida}`],
    obstruido: ['mal', 'Sin visión directa', `<b>${quien} ${corta1} la línea de visión.</b> ${sobre} ${f(p ? -p.despeje : 0, 1)} m por encima del rayo directo. ${p?.causa === 'vegetacion' ? perdida : 'El margen en espacio libre no es válido: se estima la pérdida por difracción.'}`],
  }[an.estado];
  v.className = `veredicto solo-revelado ${textos[0]}`;
  v.innerHTML = textos[2];
  chip.className = `chip solo-revelado ${textos[0]}`;
  chip.textContent = textos[1];
  $('#res-peor-d').textContent = p ? `${f(p.d / 1000, 2)} km desde A` : '—';
  $('#res-peor-c').textContent = p ? `${f(p.despeje, 1)} m` : '—';
  $('#res-peor-r1').textContent = p ? `${f(p.r1, 2)} m` : '—';
  $('#res-peor-pct').textContent = p ? `${f(p.relacion * 100, 0)} %` : '—';
  $('#res-r1-medio').textContent = `${f(an.r1Medio, 2)} m`;
  $('#res-flecha').textContent = `${f(an.flechaMedio, 2)} m`;
  const inv = an.invasiones;
  $('#aviso-perfil').hidden = !inv.length;
  $('#aviso-perfil').innerHTML = inv.length
    ? `<b>⚠ ${an.puntos.some((x) => x.veg > 0 || x.edif > 0) ? 'El relieve, los árboles o los edificios invaden' : 'El relieve invade'} el 60 % de la 1.ª zona de Fresnel</b> en ${inv.length === 1 ? 'el tramo' : `${inv.length} tramos`}: ` +
      inv.slice(0, 4).map((t) => `${f(t.desde / 1000, 2)}–${f(t.hasta / 1000, 2)} km${t.obstruye ? ' (corta la línea de visión)' : ''}`).join(', ') +
      (inv.length > 4 ? '…' : '') + '. Zonas marcadas en rojo en el perfil.'
    : '';
}

function pintarFuente(p, avisos) {
  const caja = $('#fuente');
  if (!p) { caja.innerHTML = `<p class="aviso-texto">${avisos.map(esc).join('<br>')}</p>`; return; }
  const fu = p.fuente;
  const porFuente = Object.entries(p.porFuente).map(([k, n]) =>
    `${k === 'sin-dato' ? 'sin dato' : (FUENTES[k]?.nombre.split(' (')[0] || k)}: ${n}`).join(' · ');
  caja.innerHTML = `
    <dl class="datos-fuente">
      <div><dt>Fuente</dt><dd>${esc(fu.nombre)}${fu.enlace ? ` · <a href="${fu.enlace}" target="_blank" rel="noopener">más información</a>` : ''}</dd></div>
      <div><dt>Resolución</dt><dd>${esc(fu.resolucion)}</dd></div>
      <div><dt>Muestras</dt><dd>${p.puntos.length} cotas, una cada ${f(p.paso, 1)} m</dd></div>
      <div><dt>Origen de las cotas</dt><dd>${esc(porFuente)}</dd></div>
      ${p.lidar ? `<div><dt>Árboles y edificios</dt><dd>${esc(textoLidar(p))}</dd></div>` : ''}
    </dl>
    ${avisos.length ? `<p class="aviso-texto">⚠ ${avisos.map(esc).join('<br>⚠ ')}</p>` : '<p class="ok-texto">✓ No falta ninguna cota.</p>'}
    ${p.lidar ? '<p class="nota">Los árboles (en verde) y los edificios (en gris) son del LiDAR del IGN, volado entre 2008 y 2015 según la zona: pueden haber cambiado. Los edificios cuentan como obstáculo sólido; los árboles, en el despeje y la zona de Fresnel, pero la app no calcula su atenuación (UIT-R P.833-10 pide datos de especie, densidad y frecuencia que no tiene).</p>'
    : !['plano', 'pendiente', 'obstaculo'].includes(fu.id) ? '<p class="nota">El MDT representa el suelo desnudo: no incluye edificios ni árboles. Para verlos, activa «Incluir árboles y edificios» en Datos (junto al relieve).</p>' : ''}`;
}

// Versión 1.8.3: resumen de los árboles y edificios del perfil
function textoLidar(p) {
  const r = resumenObstaculos(p.puntos), c = estado.lidar.crec;
  const veg = r.nVeg ? `vegetación en ${r.nVeg} de ${p.puntos.length} cotas (hasta ${f(r.veg, 1)} m${c > 0 ? `, con ${f(c, 1)} m de crecimiento` : ''})` : 'sin vegetación en el trazado';
  const edif = r.nEdif ? `edificios en ${r.nEdif} (hasta ${f(r.edif, 1)} m)` : 'sin edificios';
  return `${FUENTE_LIDAR}. Altura máxima cada 2 m del trazado, malla de 2,5 m: ${veg}; ${edif}.`;
}

function pintarPasos(pasos) {
  // Se conservan abiertos los cálculos que el usuario había desplegado
  const abiertos = new Set($$('#pasos details[open]').map((d) => d.dataset.id));
  let grupo = '';
  $('#pasos').innerHTML = pasos.map((p, i) => {
    const cab = p.grupo !== grupo ? `<h3 class="grupo">${p.grupo}</h3>` : '';
    grupo = p.grupo;
    return `${cab}<details class="paso" data-id="${p.id}" ${abiertos.has(p.id) ? 'open' : ''}>
      <summary>
        <span class="num">${i + 1}</span>
        <span class="paso-tit"><b>${p.titulo}</b><span class="corta">${p.corta || p.formula}</span></span>
        <span class="paso-res oculta">${p.resultado}</span>
        <span class="ver" aria-hidden="true"></span>
      </summary>
      <div class="paso-detalle">
        ${p.datos ? `<div class="fila-det"><span class="etq">Datos</span><div${p.datosOcultos ? ' class="oculta izq"' : ''}>${p.datos}</div></div>` : ''}
        <div class="fila-det formula"><span class="etq">Fórmula</span><div>${p.formula}</div></div>
        <div class="fila-det"><span class="etq">Sustitución</span><div class="oculta izq">${p.sustitucion}</div></div>
        <div class="fila-det resultado"><span class="etq">Resultado</span><div class="oculta izq">${p.resultado}</div></div>
        ${p.nota ? `<p class="nota">${p.nota}</p>` : ''}
      </div>
    </details>`;
  }).join('');
}

function pintarFuentesBiblio() {
  $('#fuentes-biblio').innerHTML = FUENTES_BIBLIO.map((x) => `<li><b>${esc(x.ref)}</b>. ${esc(x.titulo)}.
    <span class="uso">${esc(x.uso)}</span>${x.url ? ` <a href="${x.url}" target="_blank" rel="noopener">${esc(x.url.replace('https://', ''))}</a>` : ''}</li>`).join('');
}
pintarFuentesBiblio();

function pintarComprobacion() {
  if (estado.generado) { $('#comprobacion').hidden = true; return; }   // lo pinta ejercicios-ui.js
  const ej = ejemploVigente();   // versión 1.7.5: con los puntos movidos más de 500 m ya no es el ejemplo
  const caja = $('#comprobacion');
  $('#enunciado').hidden = !ej || repEf();   // versión 1.7.4: con el repetidor ya no es el enunciado del ejemplo
  if (ej) { $('#enunciado-titulo').textContent = ej.titulo; $('#enunciado-texto').textContent = ej.descripcion; }
  if (!ej?.esperado || !ultimoCalculo) { caja.hidden = true; return; }
  caja.hidden = false;
  caja.innerHTML = '<h3>Comprobación del ejercicio</h3><table><thead><tr><th>Magnitud</th><th>Esperado</th><th>Calculado</th><th></th></tr></thead><tbody>' +
    ej.esperado.map((x) => {
      const v = ultimoCalculo[x.clave];
      const ok = Math.abs(v - x.valor) <= 0.051;
      return `<tr><td>${x.texto}</td><td class="num">≈ ${f(x.valor, x.dec)} ${x.unidad}</td><td class="num">${f(v, x.dec)} ${x.unidad}</td><td>${ok ? '<span class="ok-texto">✓ coincide</span>' : '<span class="aviso-texto">datos modificados</span>'}</td></tr>`;
    }).join('') + '</tbody></table>';
}

// ---------------------------------------------------------------------
// Exportar a CSV
// ---------------------------------------------------------------------
function listoParaExportar(necesitaPerfil) {
  if (ocultando()) { toast('En modo ejercicio, pulsa antes «Comprobar resultados».'); return false; }
  if ($('#app').classList.contains('cargando')) { toast('Espera a que termine de descargarse el relieve del terreno.'); return false; }
  if (!ultimoContexto) { toast('Todavía no hay resultados que exportar.'); return false; }
  // Versión 1.7.7 (R8): con el repetidor se exportan los dos saltos (o tramos); hace falta el perfil de los dos
  if (necesitaPerfil && (ultimoContexto.rep ? !ultimoContexto.saltos.every((x) => x.an) : !ultimoContexto.an)) { toast('No hay perfil del terreno disponible para exportar.'); return false; }
  return true;
}
// Versión 1.7.7 (R8): contexto de las exportaciones con el repetidor. Cada salto con sus extremos (A y R, o R y B,
// con sus nombres), su perfil y sus pasos, como un enlace A–B; el enlace, con la combinación, el objetivo y la capacidad.
function contextoRepetidor() {
  const c = ultimoContexto, rep = estado.r, pas = c.rep.tipo === 'pasivo';
  const R_ = { lat: rep.lat, lon: rep.lon, nombre: rep.nombre || 'R', linea: null };
  const dispAb = !basica() && !!disp?.abierta();
  const saltos = c.saltos.map((x, i) => {
    const a = i === 0 ? { ...estado.a } : { ...R_ }, b = i === 0 ? { ...R_ } : { ...estado.b };
    const ctx = { e: x.e, a, b, dKm: x.dKm, modelo: x.modelo, resModelo: x.resModelo, pres: x.pres, gases: x.gases, ant: x.ant, an: x.an, dif: x.dif, alt: x.alt,
      disp: dispAb ? x.disp : null, nombres: x.s.nombres, perfil: perfilesR[i] };
    ctx.pasos = construirPasos(ctx, f).concat(pasosDisponibilidad(ctx.disp, f));
    return ctx;
  });
  return { a: { ...estado.a }, b: { ...estado.b }, r: R_, tipo: pas ? 'pasivo' : 'activo', saltos, rep: c.rep, pasos: c.pasosEnlace || [], obj: c.obj, cap: c.cap,
    resModelo: saltos[0].resModelo, haces: ultimoHacesR, e: saltos[0].e };
}
async function exportar(tipo) {
  const c = ultimoContexto;
  const fecha = new Date();
  const cr = c.rep ? contextoRepetidor() : null;
  const filas = tipo === 'perfil'
    ? (cr ? filasPerfilRepetidor(cr.saltos, cr.tipo) : filasPerfil(c.an, c.perfil))
    : cr ? filasInformeRepetidor({ ...cr, ejemplo: ejemploVigente()?.titulo, fecha })
    : filasInforme({ ...c, ejemplo: ejemploVigente()?.titulo, fecha });   // 1.7.5: sin el título si los puntos ya no son los del ejemplo
  const nombre = nombreArchivo(tipo, cr ? cr.a : c.a, cr ? cr.b : c.b, fecha);
  const r = await descargar(aCSV(filas), nombre);
  if (r !== 'cancelado') {
    toast(`${tipo === 'perfil' ? 'Perfil' : 'Informe'} exportado: ${nombre}`);
    contar(`descarga-csv-${tipo}`, `Descarga: ${tipo === 'perfil' ? 'perfil' : 'informe'} CSV`);
  }
}
$('#btn-csv-informe').addEventListener('click', () => { if (listoParaExportar(false)) exportar('informe'); });
$('#btn-csv-perfil').addEventListener('click', () => { if (listoParaExportar(true)) exportar('perfil'); });

// ---------------------------------------------------------------------
// Exportar planos: PDF (lámina), DXF (CAD) y KML (Google Earth)
// ---------------------------------------------------------------------
// Versión 1.7.7 (R8): con el repetidor, cada formato con R (cr: contextoRepetidor())
const PLANOS = {
  pdf: { evento: 'descarga-pdf', tipo: 'plano', ext: 'pdf', mime: 'application/pdf', texto: 'Plano PDF',
    crear: (c, cr) => (cr ? generarPDFRepetidor(cr, { formato: estado.plano.formato, exag: estado.plano.exag }) : generarPDF(c, { formato: estado.plano.formato, exag: estado.plano.exag })) },
  'dxf-perfil': { evento: 'descarga-dxf-perfil', tipo: 'perfil', ext: 'dxf', mime: 'application/dxf', texto: 'Perfil DXF',
    crear: (c, cr) => (cr ? generarDXFPerfilRepetidor(cr, estado.plano.exag, estado.plano.formato) : generarDXFPerfil(c, estado.plano.exag, estado.plano.formato)) },
  'dxf-planta': { evento: 'descarga-dxf-planta', tipo: 'planta_UTM', ext: 'dxf', mime: 'application/dxf', texto: 'Planta DXF', crear: (c, cr) => (cr ? generarDXFPlantaRepetidor(cr) : generarDXFPlanta(c)) },
  kml: { evento: 'descarga-kml', tipo: 'enlace', ext: 'kml', mime: 'application/vnd.google-earth.kml+xml', texto: 'KML', crear: (c, cr) => (cr ? generarKMLRepetidor(cr) : generarKML(c)) },
};
async function exportarPlano(id) {
  if (!listoParaExportar(true)) return;
  const def = PLANOS[id];
  try {
    const cr = ultimoContexto.rep ? contextoRepetidor() : null;
    const nombre = nombrePlano(def.tipo, def.ext, cr ? cr.a : ultimoContexto.a, cr ? cr.b : ultimoContexto.b);
    const r = await descargar(def.crear(ultimoContexto, cr), nombre, def.mime);
    if (r !== 'cancelado') { toast(`${def.texto} exportado: ${nombre}`); contar(def.evento, `Descarga: ${def.texto}`); }
  } catch (err) {
    toast(`No se pudo generar el archivo: ${err.message}`);
  }
}
for (const id of Object.keys(PLANOS)) $(`#btn-${id}`).addEventListener('click', () => exportarPlano(id));
$('#pl-formato').addEventListener('change', (e) => { estado.plano.formato = e.target.value; guardar(); avisoPlano(); });
$('#pl-exag').addEventListener('change', (e) => { estado.plano.exag = e.target.value === 'auto' ? 'auto' : +e.target.value; guardar(); avisoPlano(); });
// Versión 1.8.1: con una exageración fija, si el perfil va a ocupar menos de la cuarta parte de la altura del dibujo
// (criterio de la app, OCUPA_MIN), se sugiere la automática. Con R, el salto que peor queda.
function avisoPlano() {
  const el = $('#pl-aviso'), c = ultimoContexto;
  const ans = !c ? [] : c.saltos ? c.saltos.map((x) => x.an) : [c.an];
  let txt = '';
  if (estado.plano.exag !== 'auto' && ans.length && ans.every(Boolean)) {
    const op = { formato: estado.plano.formato, exag: estado.plano.exag };
    const fija = ans.map((an) => escalasPerfil({ an }, op)), auto = ans.map((an) => escalasPerfil({ an }, { ...op, exag: 'auto' }));
    const i = fija.reduce((k, x, j) => (x.ocupa < fija[k].ocupa ? j : k), 0);
    if (fija[i].ocupa < OCUPA_MIN && auto[i].ocupa > fija[i].ocupa * 1.5) {
      txt = `Con ×${textoExag(fija[i].exag)}, el perfil${ans.length > 1 ? ` del ${c.rep?.tipo === 'pasivo' ? 'tramo' : 'salto'} ${i + 1}` : ''} ocupará solo el ${Math.max(1, Math.round(fija[i].ocupa * 100))} % de la altura del dibujo. `
        + `Elige «Automática» para que lo llene (en ${estado.plano.formato}, V 1:${String(auto[i].ev).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} y ×${textoExag(auto[i].exag)}).`;
    }
  }
  el.textContent = txt;
  el.hidden = !txt;
}

// ---------------------------------------------------------------------
// Modo ejercicio: se ocultan los resultados hasta pulsar «Comprobar»
// ---------------------------------------------------------------------
function ocultando() { return !!estado?.ejercicio && !revelado; }
function aplicarModoEjercicio() {
  const app = $('#app');
  app.classList.toggle('ejercicio', !!estado.ejercicio);
  app.classList.toggle('revelado', revelado);
  $('#btn-ejercicio').setAttribute('aria-pressed', String(!!estado.ejercicio));
  $('#btn-ejercicio').innerHTML = estado.ejercicio
    ? '<span class="txt-largo">Salir del modo ejercicio</span><span class="txt-corto">Salir</span>'
    : '<span class="txt-largo">Modo ejercicio</span><span class="txt-corto">Ejercicio</span>';
  $('#btn-compartir').textContent = estado.ejercicio ? 'Compartir ejercicio' : 'Compartir enlace';
  // Ejercicios creados sin permitir ver la solución: no se puede revelar
  const sinSolucion = !!estado.ejercicio && ((estado.generado && !estado.generado.s) || (estado.ejcob && !estado.ejcob.s));
  $('#btn-comprobar').hidden = sinSolucion;
  $('#barra-ejercicio').hidden = !estado.ejercicio;
  $('#btn-comprobar').textContent = revelado ? 'Ocultar resultados' : 'Comprobar resultados';
  // Versión 1.5.7: en los niveles 10 y 11 la tarjeta de antenas se ve al revelar (en los demás ejercicios, nunca)
  $('#diagramas').classList.toggle('solo-sin-ejercicio', !antenasEnEjercicio());
  $('#diagramas').classList.toggle('solo-revelado', antenasEnEjercicio());
  $('#texto-ejercicio').textContent = revelado
    ? 'Resultados visibles: compara con tus cálculos y despliega «Ver cálculo» para ver la sustitución.'
    : 'Modo ejercicio: calcula a mano con los datos y las fórmulas, y después comprueba.';
  cob?.alCambiarEjercicio();
  ej?.alCambiarEjercicio();
}
function ponerModoEjercicio(activo) {
  if (!activo && (estado.generado || estado.ejcob)) { ej.salir(); return; }
  modoEjercicio(activo);
}
function modoEjercicio(activo) {
  estado.ejercicio = activo;
  revelado = false;
  aplicarModoEjercicio();
  recalcular();
}
$('#btn-ejercicio').addEventListener('click', () => {
  ponerModoEjercicio(!estado.ejercicio);
  toast(estado.ejercicio ? 'Modo ejercicio activado: los resultados están ocultos.' : 'Modo ejercicio desactivado.');
});
$('#btn-salir-ejercicio').addEventListener('click', () => ponerModoEjercicio(false));
// Versión 1.5: al revelar un ejercicio de los niveles 5 a 11 se despliega la tarjeta que lo resuelve
// (1.5.7: en los niveles 10 y 11, la de antenas, con la orientación de B)
function abrirTarjetasNivel() {
  const n = estado.generado?.n;
  if (!revelado || !(n >= 5)) return;
  const abrir = (sel) => { const d = $(sel); if (d && !d.open) d.open = true; };
  if (n <= 6) abrir('#lineas');
  if (n === 7) abrir('#altmin');
  if (n === 8 || n === 9) abrir('#disp');
  if (n === 9) abrir('#cap');
  if (n === 10 || n === 11) abrir('#diagramas');
  if (n === 13) abrir('#disp');   // versión 1.7.9
}
$('#btn-comprobar').addEventListener('click', () => {
  revelado = !revelado;
  aplicarModoEjercicio();
  abrirTarjetasNivel();
  recalcular();
  if (revelado && vistaActual === 'datos') irA('calculos');
});

// ---------------------------------------------------------------------
// Vista básica (versión 1.5.4): interruptor junto a «Modo ejercicio»
// ---------------------------------------------------------------------
function aplicarVista() {
  document.body.classList.toggle('basica', basica());
  $('#btn-vista').setAttribute('aria-pressed', String(basica()));
  $('#qr-que-app').textContent = basica() ? 'La app en la vista básica (sin datos)' : 'La app (sin datos)';
}
// Los ejercicios de los niveles 5 a 10 usan tarjetas de la vista completa (la básica tiene del 1 al 4 y el 11)
const nivelAvanzado = () => !!estado.ejercicio && !!estado.generado && !NIVELES_BASICA.includes(estado.generado.n);
function ponerVista(v) {
  if (v === 'basica' && nivelAvanzado()) { toast(`Este ejercicio (nivel ${estado.generado.n}) necesita la vista completa.`); return false; }
  vista = v === 'basica' ? 'basica' : 'completa';
  try { localStorage.setItem(CLAVE_VISTA, vista); } catch { /* sin almacenamiento */ }
  aplicarVista();
  dia?.pintar();
  escribirFormulario();
  pintarMarcadores();             // versión 1.7.6: el repetidor pasivo solo en la vista completa
  if (estado.r?.activo) pedirPerfil(0);
  recalcular();
  ej?.alCambiarVista();
  return true;
}
// Versión 1.5.6: «Ver el haz en el mapa» (tarjeta Antenas)
$('#dia-haz').addEventListener('change', (e) => {
  estado.verHaz = e.target.checked;
  if (estado.verHaz) contar('haz-en-mapa', 'Haz de las antenas en el mapa');
  recalcular();
});
$('#btn-vista').addEventListener('click', () => {
  const nueva = basica() ? 'completa' : 'basica';
  if (!ponerVista(nueva)) return;
  if (nueva === 'basica') {
    contar('vista-basica', 'Vista básica activada');
    toast('Vista básica: espacio libre y difracción, niveles 1 a 4, 11 y 12. Lo avanzado queda oculto, no se borra.');
  } else toast('Vista completa: vuelve todo lo que estaba elegido.');
});

// ---------------------------------------------------------------------
// Ejemplos, compartir, instalación
// ---------------------------------------------------------------------
function cargarEjemplo(id) {
  if (id === '__aleatorio') { ej.abrirCrear(); return; }
  const { ejercicio, plano, modelo, itm, cobertura } = estado;
  estado = copiaEjemplo(id);
  estado.ejercicio = !!ejercicio;
  estado.plano = plano;
  estado.itm = itm;
  estado.cobertura = cobertura;
  // Los ejercicios con comprobación automática se resuelven en espacio libre
  if (!EJEMPLOS[id].esperado) estado.modelo = modelo;
  revelado = false;
  perfil = null;
  perfilesR = [null, null];
  aplicarEstado();
  toast(`Ejemplo cargado: ${EJEMPLOS[id].titulo}`);
}
$('#ejemplo').addEventListener('change', (e) => { if (e.target.value) cargarEjemplo(e.target.value); e.target.value = ''; });

async function compartir() {
  const url = await enlaceCompartir();
  try {
    if (navigator.share) { await navigator.share({ title: estado.ejercicio ? 'Ejercicio de radioenlace' : 'Radioenlace punto a punto', url }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast(estado.ejercicio ? 'Enlace del ejercicio copiado: se abrirá con los resultados ocultos.' : 'Enlace copiado: pégalo donde quieras o conviértelo en código QR'); }
  catch { $('#enlace-manual').hidden = false; $('#enlace-manual input').value = url; $('#enlace-manual input').select(); }
}
$('#btn-compartir').addEventListener('click', compartir);
$('#enlace-manual button').addEventListener('click', () => { $('#enlace-manual').hidden = true; });
$('#btn-qr').addEventListener('click', async () => ej.abrirQR(await enlaceCompartir(), estado.ejercicio ? 'Este ejercicio' : 'Este enlace'));
$('#btn-ej-aleatorio').addEventListener('click', () => ej.abrirCrear());

// ---------------------------------------------------------------------
// Proyecto en archivo (versión 1.7.5): «Guardar proyecto» y «Abrir proyecto…» (proyecto.js)
// ---------------------------------------------------------------------
async function guardarProyecto() {
  const fecha = new Date();
  const nombre = nombreProyecto(estado, fecha);
  const r = await descargar(crearProyecto(estado, { app: NOMBRE, version: VERSION, vista, fecha }), nombre, 'application/json;charset=utf-8');
  if (r === 'cancelado') return false;
  toast(`Proyecto guardado: ${nombre}`);
  contar('proyecto-guardado', 'Proyecto guardado en un archivo');
  return true;
}
let proyectoPendiente = null;
function cerrarHojaProyecto() { $('#hoja-proyecto').hidden = true; proyectoPendiente = null; $('#btn-proyecto-abrir').focus(); }
function abrirProyecto(p, archivo) {
  cob?.borrar();                    // el mapa de cobertura era del proyecto anterior
  estado = validar(p.estado);
  revelado = false; perfil = null; perfilesR = [null, null];
  const vistaAntes = vista;
  vista = p.vista === 'basica' ? 'basica' : 'completa';
  if (basica() && nivelAvanzado()) vista = 'completa';   // como al arrancar: los niveles 5 a 10 necesitan la vista completa
  try { localStorage.setItem(CLAVE_VISTA, vista); } catch { /* sin almacenamiento */ }
  aplicarVista();
  aplicarEstado();
  if (vista !== vistaAntes) ej?.alCambiarVista();
  const ejer = estado.generado ? ' Ejercicio en curso con tus respuestas.' : '';
  toast(`Proyecto abierto: ${archivo} (${estado.a.nombre || 'A'} – ${estado.b.nombre || 'B'}${vista === 'basica' ? ', vista básica' : ''}).${ejer}`);
  contar('proyecto-abierto', 'Proyecto abierto desde un archivo');
}
$('#btn-proyecto-guardar').addEventListener('click', () => guardarProyecto());
$('#btn-proyecto-abrir').addEventListener('click', () => $('#proyecto-archivo').click());
$('#proyecto-archivo').addEventListener('change', async (ev) => {
  const file = ev.target.files?.[0];
  ev.target.value = '';
  if (!file) return;
  if (file.size > MAX_PROYECTO) { toast(`No se puede abrir «${file.name}»: es demasiado grande para ser un proyecto.`); return; }
  let p;
  try { p = leerProyecto(await file.text()); } catch (e) { toast(`No se puede abrir «${file.name}»: ${e.message}`); return; }
  proyectoPendiente = { p, archivo: file.name };
  $('#hoja-proyecto-texto').textContent = `Vas a abrir «${file.name}» (${p.estado.a.nombre || 'A'} – ${p.estado.b.nombre || 'B'}${p.version ? `, guardado con la versión ${p.version}` : ''}). `
    + `Sustituirá a lo que tienes ahora en la app (${estado.a.nombre || 'A'} – ${estado.b.nombre || 'B'}). ¿Quieres guardar antes lo actual en un archivo?`;
  $('#hoja-proyecto').hidden = false;
  $('#proyecto-guardar-abrir').focus();
});
$('#proyecto-guardar-abrir').addEventListener('click', async () => {
  const x = proyectoPendiente;
  if (!x || !(await guardarProyecto())) return;
  $('#hoja-proyecto').hidden = true; proyectoPendiente = null;
  abrirProyecto(x.p, x.archivo);
});
$('#proyecto-abrir-sin').addEventListener('click', () => {
  const x = proyectoPendiente;
  if (!x) return;
  $('#hoja-proyecto').hidden = true; proyectoPendiente = null;
  abrirProyecto(x.p, x.archivo);
});
$('#proyecto-cancelar').addEventListener('click', cerrarHojaProyecto);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('#hoja-proyecto').hidden) cerrarHojaProyecto(); });

// ---------------------------------------------------------------------
// Versión 1.8.5: borrar los datos guardados en este dispositivo (Datos)
// Se borra solo lo de esta app: las claves de localStorage que empiezan por «radioenlace-» (el mismo dominio
// github.io lo comparten otras apps del autor) y las cachés de datos (relieve,
// árboles y edificios, teselas del mapa y marca de novedades). Los archivos de la app (caché «radioenlace-v…»)
// se conservan para que siga funcionando sin conexión. Después se recarga: arranca como recién instalada.
// ---------------------------------------------------------------------
const CACHES_DATOS = (n) => n === 'radioenlace-relieve' || n === 'radioenlace-novedades' || /^radioenlace-.*-teselas$/.test(n);
async function borrarDatosLocales() {
  borrandoDatos = true;
  try {
    const claves = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('radioenlace-')) claves.push(k); }
    for (const k of claves) localStorage.removeItem(k);
  } catch { /* sin almacenamiento */ }
  try { if ('caches' in window) for (const n of await caches.keys()) if (CACHES_DATOS(n)) await caches.delete(n); } catch { /* sin caché */ }
  contar('datos-borrados', 'Datos del dispositivo borrados');
  await new Promise((r) => setTimeout(r, 300));   // da tiempo a enviar el contador (anónimo, sin datos)
  location.replace(location.pathname);
}
$('#btn-borrar-datos').addEventListener('click', () => { $('#hoja-borrar').hidden = false; $('#borrar-cancelar').focus(); });
$('#borrar-cancelar').addEventListener('click', () => { $('#hoja-borrar').hidden = true; });
$('#borrar-guardar').addEventListener('click', () => guardarProyecto());
$('#borrar-si').addEventListener('click', () => { $('#borrar-si').disabled = true; borrarDatosLocales(); });

// ---------------------------------------------------------------------
// Versión 1.8.5: accesibilidad de las hojas (diálogos), común a todas (WCAG 2.1, 2.1.2 y 2.4.3)
// · Al abrirse, si el foco no está dentro, va a su primer control; al cerrarse, vuelve a donde estaba
//   (si sigue en la página y se ve), salvo que el código ya lo haya llevado a otro sitio.
// · Escape cierra las que aún no lo hacían, con su botón de cerrar o cancelar (hace lo mismo que pulsarlo).
//   Las demás ya tienen su Escape (proyecto, ejercicios, QR, diagrama, novedades, Radiolín).
// ---------------------------------------------------------------------
const ESCAPE_HOJAS = { 'ayuda-ios': '#ayuda-ios button', 'enlace-manual': '#enlace-manual button', 'hoja-id': '#id-cancelar', 'hoja-borrar': '#borrar-cancelar' };
const CONTROLES = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea, a[href], [tabindex]:not([tabindex="-1"])';
const seVe = (el) => el?.isConnected && el.getClientRects().length > 0;
// El último control con foco fuera de las hojas (el observador se entera de la apertura después de que el código de
// cada hoja haya movido ya el foco dentro, así que «a donde estaba» se apunta antes, al recibir el foco)
let focoFuera = null;
document.addEventListener('focusin', (e) => { if (!e.target.closest?.('.hoja')) focoFuera = e.target; });
for (const hoja of document.querySelectorAll('.hoja')) {
  let origen = null;
  new MutationObserver(() => {
    if (!hoja.hidden) {
      const a = document.activeElement;
      origen = a && a !== document.body && !hoja.contains(a) ? a : focoFuera;
      setTimeout(() => { if (!hoja.hidden && !hoja.contains(document.activeElement)) hoja.querySelector(CONTROLES)?.focus(); }, 60);
    } else {
      const a = document.activeElement;
      if ((!a || a === document.body || hoja.contains(a)) && seVe(origen)) origen.focus();
      origen = null;
    }
  }).observe(hoja, { attributes: true, attributeFilter: ['hidden'] });
}
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ev.defaultPrevented) return;
  for (const [id, boton] of Object.entries(ESCAPE_HOJAS)) {
    if (!$(`#${id}`).hidden) { ev.preventDefault(); $(boton)?.click(); return; }
  }
});

let avisoToast = 0;
function toast(texto) {
  const t = $('#toast');
  t.textContent = texto; t.hidden = false;
  clearTimeout(avisoToast);
  avisoToast = setTimeout(() => { t.hidden = true; }, 3500);
}

// ---------------------------------------------------------------------
// Instalación (aviso en la pestaña Enlace, la primera que se ve)
// ---------------------------------------------------------------------
let eventoInstalar = null;
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function pintarInstalacion(yaInstalada) {
  const caja = $('#instalar');
  caja.classList.toggle('instalada', yaInstalada);
  $('#instalar-texto').innerHTML = yaInstalada
    ? '<b>✓ App instalada</b> en este dispositivo: se abre desde su icono y funciona sin conexión.'
    : '<b>Instala la app</b> para abrirla desde un icono a pantalla completa y usarla sin conexión.';
  $('#btn-instalar').hidden = yaInstalada;
}
pintarInstalacion(instalada);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); eventoInstalar = e; });
window.addEventListener('appinstalled', () => {
  eventoInstalar = null;
  pintarInstalacion(true);
  contar('instalacion', 'App instalada');
  toast('App instalada. Ya puedes abrirla desde su icono.');
});
$('#btn-instalar').addEventListener('click', async () => {
  if (eventoInstalar) { eventoInstalar.prompt(); await eventoInstalar.userChoice; eventoInstalar = null; return; }
  if (esIOS) { $('#ayuda-ios').hidden = false; return; }
  toast('Abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio».');
});
$('#ayuda-ios button').addEventListener('click', () => { $('#ayuda-ios').hidden = true; });

// ---------------------------------------------------------------------
// Estadísticas anónimas con GoatCounter (sin cookies y sin contador visible).
// Desde la 1.8.2, js/contador.js (sin código de terceros) prepara window.goatcounter antes que app.js;
// se mantiene la espera por si no estuviera. No cuenta las visitas desde localhost (pruebas locales).
// ---------------------------------------------------------------------
function contar(evento, titulo) {
  let intentos = 0;
  const enviar = () => {
    const gc = window.goatcounter;
    if (gc && typeof gc.count === 'function') {
      try { gc.count({ path: evento, title: titulo, event: true }); } catch { /* sin estadísticas */ }
      return true;
    }
    return false;
  };
  if (enviar()) return;
  const t = setInterval(() => { if (enviar() || ++intentos > 40) clearInterval(t); }, 250);
}
if (instalada) contar('apertura-instalada', 'Apertura de la app instalada');

// ---------------------------------------------------------------------
// Pestañas: Enlace · Datos · Cálculos · Descargas · Acerca de (dirección #enlace…; «Acerca de» desde la 1.4.3)
// ---------------------------------------------------------------------
const VISTAS = ['enlace', 'datos', 'calculos', 'descargas', 'acerca'];
let vistaActual = 'enlace';
function mostrarVista(id) {
  if (!VISTAS.includes(id)) id = 'enlace';
  vistaActual = id;
  for (const v of VISTAS) {
    $(`#v-${v}`).hidden = v !== id;
    const t = $(`#t-${v}`);
    t.setAttribute('aria-selected', String(v === id));
    t.tabIndex = v === id ? 0 : -1;
  }
  // En «Acerca de» ya están la licencia y el registro completos: no se repite la línea del pie
  $('.pie').hidden = id === 'acerca';
  window.scrollTo({ top: 0 });
}
function irA(id) {
  if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
  mostrarVista(id);
}
$$('.pestanas a, a.enlace-vista').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  irA(a.getAttribute('href').slice(1));
}));
$('.pestanas').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = (VISTAS.indexOf(vistaActual) + (e.key === 'ArrowRight' ? 1 : VISTAS.length - 1)) % VISTAS.length;
  irA(VISTAS[i]);
  $(`#t-${VISTAS[i]}`).focus();
});
window.addEventListener('popstate', () => mostrarVista(location.hash.slice(1)));

// ---------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------
// Pie: nombre, versión y código de registro salen de version.js
$('#pie-nombre').textContent = NOMBRE;
$('#pie-version').textContent = VERSION;
$('#pie-mini-nombre').textContent = NOMBRE;
$('#pie-mini-version').textContent = VERSION;
$('#acerca-correo').addEventListener('click', () => contar('contacto-correo', 'Correo de contacto'));
// Versión 1.5.1: manual de uso (el nombre del archivo lleva la versión de la app)
$('#btn-manual').setAttribute('download', `Manual-Radioenlace-PtP-v${VERSION}.pdf`);
$('#btn-manual').addEventListener('click', () => contar('descarga-manual', 'Descarga: manual de uso (PDF)'));
$('#btn-manual-ver').addEventListener('click', () => contar('manual-abierto', 'Manual de uso abierto en el navegador'));
$('#pie-registro').textContent = REGISTRO;
$('#pie-registro').href = URL_REGISTRO;

function aplicarEstado() {
  cob?.aplicarEstado();
  lin?.pintar();
  dia?.pintar();
  aplicarModoEjercicio();
  escribirFormulario();
  ponerColocar(estado.colocar || 'ninguno');
  $('#pl-formato').value = estado.plano.formato;
  $('#pl-exag').value = String(estado.plano.exag);
  pintarMarcadores();
  mapa.encuadrar(repEf() ? [estado.a, estado.r, estado.b] : [estado.a, estado.b], 40);
  pintarDistancia();
  pedirPerfil(0);
  recalcular();
  ej?.aplicarEstado();
}

estado = await estadoInicial();
// Un ejercicio de los niveles 5 a 10 en curso no se puede hacer en la vista básica
if (basica() && nivelAvanzado()) { vista = 'completa'; try { localStorage.setItem(CLAVE_VISTA, vista); } catch { /* sin almacenamiento */ } }
aplicarVista();
if (vistaDesdeEnlace) contar('vista-basica-enlace', 'App abierta en la vista básica desde un enlace o QR');

// ---------------------------------------------------------------------
// Mapas de cobertura (versión 1.3)
// ---------------------------------------------------------------------
cob = iniciarCobertura({
  mapa, f, esc,
  estado: () => estado,
  entradas,
  guardar,
  toast,
  contar,
  ocultando,
  modelo: modeloEf,     // versión 1.5.4: en la vista básica, espacio libre + difracción
  antenas: antenasCobertura,   // versión 1.5.5: diagramas de radiación en el mapa
  // «Poner B aquí»: B en el centro del píxel y, si el mapa usa una antena
  // receptora propia, también su altura, ganancia y pérdidas
  ponerB(geo, rx, params) {
    const b = estado.b;
    const propio = estado.cobertura.rx !== 'b';
    const cambiaAntena = b.h !== rx.h || b.g !== rx.g || b.l !== rx.l;
    // La antena receptora propia del mapa no tiene diagrama ni está girada (versión 1.5.5)
    const conDiag = (cambiaAntena || propio) && !!b.diag;
    const quitaGiro = propio && estado.girada;
    if (cambiaAntena) { b.h = rx.h; b.g = rx.g; perdidaManual('b', rx.l); lin?.pintar(); }
    if (cambiaAntena || propio) b.diag = null;
    if (quitaGiro) estado.girada = false;
    // Versión 1.5.5: con diagramas, A se queda apuntada como en el mapa (a mano) y B, orientada hacia A
    const an = params?.antenas;
    if (an) { estado.a.apunt = { ...an.a.apunt }; b.apunt = { modo: 'auto' }; }
    if (conDiag || an || quitaGiro) dia?.pintar();
    const renombrado = moverSitio('B', geo, true, undefined, { silencioso: true });
    sincronizarDeslizadores();
    const extra = [renombrado && `B deja de llamarse «${renombrado}»`, conDiag && 'la antena receptora del mapa no tiene diagrama, así que se quita el de B', quitaGiro && 'B deja de estar girada 90°',
      an && `A queda apuntada a mano como en el mapa (${f(an.a.apunt.az, 1)}°, ${f(an.a.apunt.el, 2)}°)`].filter(Boolean);
    toast(`B colocado en el centro del píxel${cambiaAntena ? ' con la antena receptora del mapa' : ''}${extra.length ? `; ${extra.join('; ')}` : ''}: el enlace A–B da el mismo resultado que el mapa.`);
  },
  usarITM() {
    estado.modelo = 'longley-rice';
    escribirFormulario();
    recalcular();
    toast('Modelo cambiado a Longley–Rice (también para el enlace A–B).');
  },
  // Versión 1.4: ejercicios con el mapa de cobertura
  mapaVisibleEnEjercicio: () => !!estado.ejercicio && estado.ejcob?.modo === 'lectura',
  marcando: (geo) => !!ej?.alTocarMapa(geo),
  alCambiarResultado: () => ej?.alCambiarCobertura(),
});

// ---------------------------------------------------------------------
// Búsqueda automática de la posición de R (versión 1.7.8, R6)
// ---------------------------------------------------------------------
// Los datos del cálculo, como en recalcularRep(): las mismas opciones, el mismo objetivo y lo que cambia la vista básica.
// No se ofrece en los ejercicios (daría la solución) ni con los relieves teóricos del obstáculo y la pendiente (dependen
// del recorrido A–R–B y no de la posición de R en el mapa).
function contextoBusquedaR() {
  if (!repEf() || estado.ejercicio || estado.generado || estado.terreno === 'obstaculo' || estado.terreno === 'pendiente') return { oculto: true };
  const bas = basica(), pas = pasivoEf();
  const rep = bas ? { ...estado.r, p: null, sens: null, f2: null } : { ...estado.r };
  let lrx2 = null;
  if (!pas && !bas && rep.f2 != null && estado.b.linea?.modo === 'calculada') {
    const x = perdidasLinea(estado.b.linea, saltosDesdeEstado(estado, rep)[1].fMHz);
    if (x.valido) lrx2 = x.total;
  }
  const opc = {
    k: R.leerK(estado.k), modelo: modeloEf(), itm: estado.itm, gases: !!estado.gases && !bas, datos: disp?.datos() || null, disp: estado.disp,
    antenas: true, xpd: estado.xpd,
    p530: p530Ef() ? { clima: estado.altcrit.clima, obstaculo: estado.altcrit.obstaculo } : null,
  };
  const objOpc = estado.disp.objetivo === 'f1703' ? (bas ? { objetivo: OBJETIVO_DEFECTO } : { f1703: { ...f1703Estado() } }) : { objetivo: normalizarObjetivo(estado.disp.objetivo) };
  return { ctx: { est: JSON.parse(JSON.stringify(estado)), rep, terreno: estado.terreno === 'plano' ? 'plano' : 'ign', opc, objOpc, lrx2 } };
}
busq = iniciarBusquedaR({
  mapa, f, esc, toast, contar, ocultando,
  basica,
  contexto: contextoBusquedaR,
  estadoR: () => ({ lat: estado.r.lat, lon: estado.r.lon, hA: estado.r.hA, hB: estado.r.hB }),
  aplicar(c) {
    estado.r.hA = c.hRA; estado.r.hB = c.hRB;
    moverSitio('R', { lat: c.lat, lon: c.lon }, true);
    sincronizarDeslizadores();
  },
  restaurarR(r) {
    estado.r.hA = r.hA; estado.r.hB = r.hB;
    moverSitio('R', { lat: r.lat, lon: r.lon }, true);
    sincronizarDeslizadores();
  },
});

// ---------------------------------------------------------------------
// Pérdidas de línea y accesorios de cada lado (versión 1.5)
// ---------------------------------------------------------------------
lin = iniciarLineas({
  f, fe, esc, contar, ocultar: () => ocultando(),
  estado: () => estado,
  fMHz: () => R.aMHz(estado.f.v, estado.f.u),
  leerNumero: R.leerNumero,
  recalcular,
});

// ---------------------------------------------------------------------
// Diagramas de radiación y apuntamiento de las antenas (versión 1.5.3)
// ---------------------------------------------------------------------
dia = iniciarDiagramas({
  f, fe, esc, contar, toast,
  estado: () => estado,
  fMHz: () => R.aMHz(estado.f.v, estado.f.u),
  pol: () => estado.itm.pol,
  resultado: () => ultimoAntenas,
  basica,
  // Versión 1.7.4: antenas de R; la de R hacia B y la B, a la frecuencia del 2.º salto
  repetidor: () => repEf(),
  fMHzLado: (s) => (repEf() && !pasivoEf() && !basica() && (s === 'rb' || s === 'b') && estado.r.f2 != null ? estado.r.f2 : R.aMHz(estado.f.v, estado.f.u)),
  leerNumero: R.leerNumero,
  recalcular() { recalcular(); escribirFormulario(document.activeElement); },
});

// ---------------------------------------------------------------------
// Disponibilidad (UIT-R P.530-19) y atenuación por gases (versión 1.5)
// ---------------------------------------------------------------------
disp = iniciarDisponibilidad({
  f, esc, contar, recalcular, escribirFormulario,
  estado: () => estado,
  leerNumero: R.leerNumero,
});

// ---------------------------------------------------------------------
// Capacidad según la modulación (versión 1.5)
// ---------------------------------------------------------------------
cap = iniciarCapacidad({
  f, esc, contar, recalcular, escribirFormulario, toast,
  estado: () => estado,
  // Versión 1.7.3: objetivo de Datos (con la F.1703, el que deja a la propagación) para el aviso de la tarjeta
  objetivoDatos: () => { const od = objetivoDatos(R.distanciaKm(estado.a, estado.b)); return od.f1703 ? od.f1703.objetivo : od.objetivo; },
  textoObjetivo: (x) => textoObjetivo(x, f),
  leerNumero: R.leerNumero,
  necesitaDatos: () => disp?.necesitaDatos(),
});

// ---------------------------------------------------------------------
// Ejercicios aleatorios, ejercicios de cobertura y código QR (versión 1.4)
// ---------------------------------------------------------------------
ej = iniciarEjercicios({
  mapa, f, esc, toast, contar, guardar, irA, urlApp, enlaceDe,
  basica, conVista, ponerVista,   // versión 1.5.4: vista básica
  estado: () => estado,
  cob: () => cob,
  revelado: () => revelado,
  revelar(si) { revelado = si; aplicarModoEjercicio(); abrirTarjetasNivel(); recalcular(); },
  modoEjercicio,
  aplicarModoEjercicio,
  ponerColocar,
  cargarEjemplo(id) { estado.ejercicio = false; cargarEjemplo(id); },
  // Carga un estado nuevo (ejercicio) conservando las preferencias de planos, ITM y cobertura
  cargarEstado(parcial) {
    const { plano, itm, cobertura } = estado;
    // Versión 1.5: un ejercicio puede fijar parte de las opciones de Longley–Rice (la polarización)
    const p = parcial.itm ? { ...parcial, itm: { ...itm, ...parcial.itm } } : parcial;
    estado = validar({ ...copiaEjemplo('teorico'), ejemplo: null, plano, itm, cobertura, ...p });
    revelado = false;
    perfil = null;
    perfilesR = [null, null];
    aplicarEstado();
  },
  // «Estudiar» un punto del ejercicio de cobertura: B en el punto con la antena del mapa
  ponerB(geo, rx) {
    const b = estado.b;
    b.h = rx.h; b.g = rx.g; perdidaManual('b', rx.l); lin?.pintar();
    moverSitio('B', geo, true);
    sincronizarDeslizadores();
  },
  restaurarB(o) {
    const b = estado.b;
    b.h = o.h; b.g = o.g; perdidaManual('b', o.l); lin?.pintar();
    moverSitio('B', { lat: o.lat, lon: o.lon }, true);
    sincronizarDeslizadores();
  },
});

if (location.search) history.replaceState(null, '', location.pathname + location.hash);
mostrarVista(location.hash.slice(1));
aplicarEstado();
if (avisoInicial) toast(avisoInicial);
if (configPendiente) ej.pedirId({ tipo: 'aleatorio', cfg: configPendiente });

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* sin modo sin conexión */ });
}
window.__app = { get estado() { return estado; }, get analisis() { return analisis; }, get perfil() { return perfil; }, get calculo() { return ultimoCalculo; }, get contexto() { return ultimoContexto; }, mapa, get cobertura() { return cob; }, get ejercicios() { return ej; }, get revelado() { return revelado; }, enlaceCompartir, recalcular, get vista() { return vista; }, ponerVista, get rep() { return ultimoRep; }, get perfilesR() { return perfilesR; }, get antenas() { return ultimoAntenas; }, get busq() { return busq; } };
