// Pruebas del motor de Radiolín (versiones 1.6.2 a 1.6.4): node pruebas/prueba-radiolin.mjs
// Base generada por herramientas/asistente/generar_kb.py desde la hoja aprobada.
// Comprueba: carga, búsqueda (preguntas propias, otras formas, erratas, paráfrasis),
// «no encontrado», vista básica (principio 7), modo ejercicio (principio 6), avisos,
// privacidad (principio 3: nada sale del dispositivo), rendimiento y reutilización (Cotitas).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crearMotor, cargarBase, normalizar, raiz, distancia } from '../js/asistente/motor.js';
import cfg from '../js/radiolin.config.js';
import { VERSION } from '../js/version.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
let fallos = 0, total = 0;
const ok = (n, c, extra = '') => { total++; if (!c) fallos++; console.log(`${c ? 'OK   ' : 'FALLO'} ${n}${extra ? ` (${extra})` : ''}`); };

// ---------------------------------------------------------------- Privacidad: espías de red antes de nada
const red = [];
globalThis.fetch = async (url, ...resto) => {
  red.push(String(url));
  if (String(url) === cfg.base) return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(`${RAIZ}datos/radiolin.json`, 'utf8')) };
  return { ok: false, status: 404, json: async () => ({}) };
};
globalThis.XMLHttpRequest = class { open(...a) { red.push(`xhr ${a[1]}`); } send() {} };
globalThis.WebSocket = class { constructor(u) { red.push(`ws ${u}`); } };
Object.defineProperty(globalThis, 'navigator', { value: { sendBeacon: (u) => { red.push(`beacon ${u}`); return true; } }, configurable: true });
globalThis.goatcounter = { count: (o) => red.push(`goatcounter ${JSON.stringify(o)}`) };

// ---------------------------------------------------------------- Carga
const kb = await cargarBase(cfg.base);
const original = JSON.stringify(kb);
const M = crearMotor(kb, cfg);
ok('Carga: una sola petición, a la base del mismo origen', red.length === 1 && red[0] === './datos/radiolin.json', red.join(', '));
ok(`Base: formato 1, versión ${VERSION} de la app y nombre «${kb.app}»`, kb.formato === 1 && kb.version === VERSION && kb.app === 'Radioenlace PtP');
const E = kb.entradas;
ok(`Base: ${E.length} entradas con Nº único y campos válidos`, E.length >= 280 && new Set(E.map((e) => e.n)).size === E.length
  && E.every((e) => ['pregunta', 'glosario', 'aviso'].includes(e.t) && ['básica', 'completa', 'ambas'].includes(e.nivel) && e.p && e.r && typeof e.ej === 'boolean'));
ok('Base: cuenta de la hoja = entradas + mensajes', kb.hoja.entradas === E.length + Object.keys(kb.mensajes).length);
ok('Base: mensajes de bienvenida y «no encontrado» (sin el marcador de los apartados)', !!M.mensaje('bienvenida')?.texto && /^No tengo una respuesta clara/.test(M.mensaje('no-encontrado')?.texto) && !/\[/.test(M.mensaje('no-encontrado').texto));
ok('Base: los avisos tienen patrón y las demás entradas no', E.every((e) => (e.t === 'aviso') === !!e.patron));
ok('Base: «Llévame ahí» con sitio y id', E.filter((e) => e.ir).every((e) => e.ir.donde && /^[\w-]+$/.test(e.ir.id)));
{
  const html = fs.readFileSync(`${RAIZ}index.html`, 'utf8');
  const malos = E.filter((e) => e.ir && !html.includes(`id="${e.ir.id}"`) && !html.includes(`id="v-${e.ir.id}"`)).map((e) => e.n);
  ok('Base: cada destino de «Llévame ahí» existe en index.html', malos.length === 0, malos.join(','));
}
const AP = kb.manual.apartados;
ok(`Base: ${AP.length} apartados del manual con página dentro del PDF (${kb.manual.paginas} páginas)`, AP.length >= 60 && AP.every((a) => a.id && a.titulo && a.pagina >= 1 && a.pagina <= kb.manual.paginas && a.texto.length > 50));
ok('Base: el manual en PDF existe', fs.existsSync(`${RAIZ}${kb.manual.archivo}`));
ok('Base: con las filas corregidas al cerrar la 1.6.2 (155, 197 y 291)', [155, 197, 291].every((n) => E.some((e) => e.n === n)) && !/F\.1336/.test(M.entrada(155).r) && /FEC/.test(M.entrada(197).r));

// ---------------------------------------------------------------- Texto
ok('normalizar: tildes, griegas, subíndices, superíndices y «P.530»', normalizar('P.530-19: ψ, ν y r₁ a 10⁻⁶ ¿Atenuación?') === 'p530 19 psi nu y r1 a 10 6 atenuacion', normalizar('P.530-19: ψ, ν y r₁ a 10⁻⁶ ¿Atenuación?'));
ok('raiz: singular y plural, género y erratas de final iguales', raiz('antenas') === raiz('antena') && raiz('márgenes'.normalize('NFD').replace(/[̀-ͯ]/g, '')) === raiz('margen') && raiz('despejado') === raiz('despeje') && raiz('fresnell') === raiz('fresnel'));
ok('distancia de Levenshtein con corte', distancia('fresnel', 'fresnell') === 1 && distancia('difraccion', 'difracion') === 1 && distancia('antena', 'atenuacion', 2) === 3);

// ---------------------------------------------------------------- Búsqueda
const vistaDe = (e) => (e.nivel === 'básica' ? 'basica' : 'completa');
const top = (q, ctx = {}) => M.buscar(q, ctx);
{
  const malos = E.filter((e) => { const r = top(e.p, { vista: vistaDe(e) }); return !(r.tipo === 'respuesta' && r.resultados[0].entrada.n === e.n); });
  ok(`Cada pregunta o término de la hoja encuentra su propia entrada (${E.length - malos.length} de ${E.length})`, malos.length === 0, malos.slice(0, 8).map((e) => e.n).join(','));
}
{
  let n = 0; const malos = [];
  for (const e of E) for (const o of e.otras ?? []) {
    if (!M._frase(o).split(' ').some((r) => r.length > 1)) continue;     // abreviaturas que coinciden con palabras vacías («LA», «U», «EN»)
    n++;
    const r = top(o, { vista: vistaDe(e) });
    const enLista = r.resultados.some((x) => x.entrada.n === e.n);
    const compartida = r.resultados[0] && [r.resultados[0].entrada.p, ...(r.resultados[0].entrada.otras ?? [])].some((x) => M._frase(x) === M._frase(o));
    if (!enLista && !compartida) malos.push(`${e.n}:${o}`);
  }
  ok(`Otras formas de preguntarlo: la entrada sale, o sale otra que tiene esa misma forma (${n - malos.length} de ${n})`, malos.length <= 2, malos.join(' | '));
}
const PARAFRASIS = [
  ['qué es el margen', 5], ['como se calcula la pire', 6], ['mi enlace no funciona', 75], ['porque me sale enlace no viable', 75],
  ['como guardo el enlace', 13], ['se guardan mis datos', 13], ['como imprimo el perfil', 52],
  ['la app no funciona sin internet', 3], ['que es el factor k', 129], ['k=4/3', 129], ['qué es la zona de fresnel', 126],
  ['60 por ciento', 128], ['que significa dBm', 112], ['como se hace un ejercicio', 49], ['el mapa de cobertura sale gris', 45],
  ['que modelo elijo', 34], ['qué es la difracción', 135], ['como oriento la antena', 36], ['qué es el acimut', 157],
  ['que es la vista basica', 60], ['quien ha hecho la app', 63], ['es gratis', 12], ['QUÉ ES LA PIRE???', 6],
];
{
  const malos = PARAFRASIS.filter(([q, n]) => { const r = top(q); return !(r.tipo === 'respuesta' && r.resultados[0].entrada.n === n); });
  ok(`Paráfrasis del alumnado → respuesta directa (${PARAFRASIS.length - malos.length} de ${PARAFRASIS.length})`, malos.length === 0, malos.map(([q]) => q).join(' | '));
}
const CERCA = [['como paso de vatios a dbm', 28], ['donde veo la solución', 51], ['como creo un ejercicio para mis alumnos', 281],
  ['como le paso el enlace a un compañero', 58], ['que es la sensibilidad del receptor', 170], ['por qué está en rojo', 75], ['fresnell', 126], ['difracion', 135],
  ['polarizacion crusada', 152], ['sensivilidad', 170], ['cuanto tengo que subir la antena', 23], ['que modelo de propagacion uso', 34]];
{
  const malos = CERCA.filter(([q, n]) => !top(q).resultados.some((x) => x.entrada.n === n));
  ok(`Preguntas vagas y erratas → la entrada buena entre las propuestas (${CERCA.length - malos.length} de ${CERCA.length})`, malos.length === 0, malos.map(([q]) => q).join(' | '));
  const r = top('como paso de vatios a dbm');
  ok('Si hay varias candidatas parecidas, pregunta «¿Te refieres a…?» con 3 como mucho', r.tipo === 'sugerencias' && r.resultados.length <= 3);
}

// ---------------------------------------------------------------- Contexto (1.6.4): pestaña activa
{
  const sin = top('cuantos dB pierde el cable'), datos = top('cuantos dB pierde el cable', { destinos: new Set(['datos', 'formulario', 'lineas', 'p-valor']) });
  ok('Contexto: con los destinos de la pestaña Datos, la respuesta de Datos pasa delante', sin.resultados[0].entrada.n === 118 && datos.resultados[0].entrada.n === 31);
  const fuerte = top('qué es el margen', { destinos: new Set(['enlace', 'altmin']) });
  ok('Contexto: no cambia una respuesta clara (el margen sigue siendo el margen en Enlace)', fuerte.tipo === 'respuesta' && fuerte.resultados[0].entrada.n === 5);
  const basicaAqui = top('qué es la capacidad', { vista: 'basica', destinos: new Set(['calculos', 'cap']) });
  ok('Contexto: la pestaña no salta la vista básica (lo de la vista completa sigue marcado)', basicaAqui.resultados.every((x) => x.entrada.nivel !== 'completa' || x.vistaCompleta));
}

// ---------------------------------------------------------------- No encontrado (principio 4: nunca inventa)
for (const q of ['receta de paella', 'quién ganó la liga', 'capital de francia', 'asdfghjk qwerty', '', '   ¿?¡! ', 'hola']) {
  const r = top(q);
  ok(`Sin respuesta para «${q}»: ni respuesta ni propuestas; como mucho 3 apartados del manual`, r.tipo === 'sin-respuesta' && r.resultados.length === 0 && r.manual.length <= 3, r.manual.map((a) => a.num).join(','));
}
{
  const r = top('cómo se calcula el apartado del manual sobre bandas etsi y radiotelescopios');
  ok('Sin respuesta: los apartados que se ofrecen llevan número, título y página', r.manual.every((a) => a.num !== undefined && a.titulo && a.pagina > 0));
}

// ---------------------------------------------------------------- Vista básica (principio 7)
{
  const basica = { vista: 'basica' };
  const consultas = [...E.filter((e) => e.nivel !== 'completa').flatMap((e) => [e.p, ...(e.otras ?? [])]), ...PARAFRASIS.map(([q]) => q), ...CERCA.map(([q]) => q),
    'antena', 'pérdidas', 'margen', 'modulación', 'disponibilidad', 'diagrama', 'modelo', 'k', 'lluvia', 'clima', 'velocidad'];
  let fugas = [];
  for (const q of consultas) {
    const r = top(q, basica);
    for (const [i, x] of r.resultados.entries()) {
      if (x.entrada.nivel === 'completa' && !(r.tipo === 'respuesta' && i === 0 && x.vistaCompleta)) fugas.push(`${q} → ${x.entrada.n}`);
    }
  }
  ok(`Vista básica: ninguna entrada de la vista completa sin pedirla (${consultas.length} consultas)`, fugas.length === 0, fugas.slice(0, 5).join(' | '));
  const lr = top('longley rice', basica), cap = top('qué es la capacidad', basica);
  ok('Vista básica: si se pregunta por algo de la vista completa, responde y lo marca («está en la vista completa»)',
    lr.tipo === 'respuesta' && lr.resultados[0].entrada.n === 8 && lr.resultados[0].vistaCompleta && cap.resultados[0]?.vistaCompleta === true);
  const completa = E.filter((e) => e.nivel === 'básica').flatMap((e) => top(e.p, { vista: 'completa' }).resultados).filter((x) => x.entrada.nivel === 'básica');
  ok('Vista completa: no ofrece las entradas propias de la vista básica', completa.length === 0);
  const prohibidos = new Set(cfg.manualSoloCompleta);
  const ofrecidos = AP.flatMap((a) => M.manualCercano(a.titulo, basica)).filter((a) => prohibidos.has(a.id));
  ok('Vista básica: no ofrece los apartados del manual solo de la vista completa (5.4, 5.6, 5.7, 7.4, anexos A y D)', ofrecidos.length === 0 && M.manualCercano('Longley–Rice (ITM)', { vista: 'completa' }).some((a) => a.id === 'c5-4'));
}

// ---------------------------------------------------------------- Modo ejercicio (principio 6)
{
  const ej = { ejercicio: true };
  const conEjemplo = AP.filter((a) => a.ejemplo);
  const ofrecidos = AP.flatMap((a) => [...M.manualCercano(a.titulo, ej), ...M.manualCercano(a.texto.slice(0, 200), ej)]).filter((a) => conEjemplo.some((c) => c.id === a.id));
  ok(`Modo ejercicio: nunca ofrece apartados del manual con ejemplo resuelto (${conEjemplo.length} apartados)`, conEjemplo.length > 0 && ofrecidos.length === 0
    && M.manualCercano(conEjemplo[0].titulo, {}).some((a) => a.id === conEjemplo[0].id));
  // Entradas marcadas «No» en la hoja (ahora no hay ninguna): con una base de prueba
  const kb2 = JSON.parse(original);
  for (const e of kb2.entradas) if (e.n % 3 === 0) e.ej = false;
  const M2 = crearMotor(kb2, cfg);
  let fugas = 0, vistas = 0;
  for (const e of kb2.entradas) {
    for (const q of [e.p, ...(e.otras ?? [])]) {
      const r = M2.buscar(q, { ...ej, vista: vistaDe(e) });
      fugas += r.resultados.filter((x) => x.entrada.ej === false).length;
      vistas += r.resultados.length;
    }
    if (e.patron) for (const m of JSON.parse(fs.readFileSync(`${RAIZ}pruebas/avisos-muestra.json`, 'utf8')).filter((x) => x.n === e.n)) if (M2.explicarAviso(m.mensaje, ej)?.entrada.ej === false) fugas++;
  }
  ok('Modo ejercicio: nunca muestra entradas marcadas «No» en la hoja (base de prueba con un tercio marcadas)', fugas === 0 && vistas > 300, `${fugas} de ${vistas}`);
  const sinEj = M2.buscar(kb2.entradas.find((e) => !e.ej && e.nivel === 'ambas').p, {});
  ok('Fuera del modo ejercicio esas entradas sí salen', sinEj.tipo === 'respuesta' && sinEj.resultados[0].entrada.ej === false);
}

// ---------------------------------------------------------------- Avisos de la app
{
  const muestra = JSON.parse(fs.readFileSync(`${RAIZ}pruebas/avisos-muestra.json`, 'utf8'));
  const malos = muestra.filter((m) => M.explicarAviso(m.mensaje)?.entrada.n !== m.n);
  const avisos = E.filter((e) => e.patron);
  ok(`Avisos: cada uno de los ${muestra.length} mensajes reales de la app se explica con su entrada (${new Set(muestra.map((m) => m.n)).size} de ${avisos.length} avisos)`,
    malos.length === 0 && new Set(muestra.map((m) => m.n)).size === avisos.length, malos.slice(0, 3).map((m) => m.mensaje).join(' | '));
  const pegados = muestra.filter((m) => { const r = top(m.mensaje); return !(r.tipo === 'respuesta' && r.resultados[0].entrada.n === m.n); });
  ok('Avisos: pegar el texto del aviso en la pregunta da su explicación', pegados.length === 0, pegados.slice(0, 3).map((m) => m.mensaje).join(' | '));
  ok('Avisos: «Escribe un número» y «Escribe un número mayor que 0» no se confunden', M.explicarAviso('Escribe un número')?.entrada.n === 229 && M.explicarAviso('Escribe un número mayor que 0 (p. ej. 1,33)')?.entrada.n === 258);
  ok('Avisos: un texto que no es un aviso no se explica', ['Hola', 'El enlace funciona', 'Margen 23,4 dB', ''].every((t) => M.explicarAviso(t) === null));
  ok('Avisos: en una búsqueda libre no se responden directamente salvo que se pregunte por ellos', top('como cambio la frecuencia').tipo !== 'respuesta' || top('como cambio la frecuencia').resultados[0].entrada.t !== 'aviso');
}

// ---------------------------------------------------------------- Privacidad (principio 3)
{
  const antes = red.length;
  const consultas = [...E.map((e) => e.p), ...PARAFRASIS.map(([q]) => q), 'mi contraseña es 1234', 'jimmy.jdr112@gmail.com'];
  for (const q of consultas) { top(q); top(q, { vista: 'basica', ejercicio: true }); M.explicarAviso(q); M.manualCercano(q); }
  ok(`Privacidad: ${consultas.length * 4} búsquedas sin ninguna petición de red, baliza ni recuento`, red.length === antes, red.slice(antes).join(', '));
  const src = fs.readFileSync(`${RAIZ}js/asistente/motor.js`, 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
  ok('Privacidad: el motor solo usa la red en cargarBase (un único fetch) y no toca el almacenamiento, el DOM ni las estadísticas',
    (src.match(/\bfetch\s*\(/g) ?? []).length === 1 && !/XMLHttpRequest|sendBeacon|WebSocket|EventSource|goatcounter|localStorage|sessionStorage|indexedDB|document\.|window\.|navigator\.|import\s*\(/.test(src));
  const srcCfg = fs.readFileSync(`${RAIZ}js/radiolin.config.js`, 'utf8');
  ok('Privacidad: la configuración no contiene direcciones externas', !/https?:\/\//.test(srcCfg.replace(/^\/\*.*\*\/$/m, '')));
  ok('Pureza: buscar no modifica la base y es determinista', JSON.stringify(kb) === original && JSON.stringify(top('qué es el margen')) === JSON.stringify(top('qué es el margen')));
}

// ---------------------------------------------------------------- Rendimiento
{
  const qs = [...E.map((e) => e.p), ...E.flatMap((e) => e.otras ?? []), 'fresnell', 'receta de paella'];
  const t0 = performance.now();
  for (const q of qs) top(q);
  const ms = (performance.now() - t0) / qs.length;
  ok(`Rendimiento: ${qs.length} búsquedas a ${ms.toFixed(2)} ms de media (< 10 ms)`, ms < 10);
  const t1 = performance.now(); crearMotor(JSON.parse(original), cfg); const mi = performance.now() - t1;
  ok(`Rendimiento: el índice se crea en ${mi.toFixed(0)} ms (< 500 ms)`, mi < 500);
  const kbBytes = fs.statSync(`${RAIZ}datos/radiolin.json`).size;
  ok(`Tamaño de la base: ${(kbBytes / 1024).toFixed(0)} KB (< 350 KB)`, kbBytes < 350 * 1024);
}

// ---------------------------------------------------------------- Reutilización (Cotitas en Cotas3D)
{
  const kbC = {
    entradas: [
      { n: 1, t: 'pregunta', cat: 'Uso', p: '¿Cómo exporto la pieza a STL?', r: 'Pestaña Exportar.', nivel: 'ambas', ej: true, otras: ['exportar stl', 'imprimir en 3D'] },
      { n: 2, t: 'glosario', cat: 'Diseño', p: 'Cota', r: 'Medida de una pieza en un plano.', nivel: 'ambas', ej: true },
      { n: 3, t: 'aviso', cat: 'Avisos', p: '«La pared es demasiado fina»', r: 'Aumenta el grosor.', nivel: 'ambas', ej: true, patron: '^La pared es demasiado fina' },
    ],
    mensajes: { bienvenida: { texto: 'Hola, soy Cotitas.' } }, manual: { apartados: [] },
  };
  const C = crearMotor(kbC, { nombre: 'Cotitas', sinonimos: { impresora: 'imprimir' } });
  ok('Reutilización: el mismo motor con otra base y otra configuración (Cotitas)', C.buscar('qué es una cota').resultados[0]?.entrada.n === 2
    && C.buscar('como exporto a stl').resultados[0]?.entrada.n === 1 && C.explicarAviso('La pared es demasiado fina (0,4 mm)')?.entrada.n === 3
    && C.buscar('receta de paella').tipo === 'sin-respuesta' && C.mensaje('bienvenida').texto === 'Hola, soy Cotitas.');
}

console.log(`\n${total - fallos} de ${total} correctas${fallos ? ` · ${fallos} FALLOS` : ''}`);
process.exit(fallos ? 1 : 0);
