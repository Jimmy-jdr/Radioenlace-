/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0: https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es */
// =====================================================================
// novedades.js — Aviso de versión nueva (1.7.0).
// Cuando el service worker de una versión nueva se activa y encuentra la
// caché de una versión anterior, deja una marca con esa versión en la
// caché «radioenlace-novedades» (sw.js). Este módulo la lee al abrir la
// app (y cuando el service worker nuevo toma el control), muestra una
// sola vez qué ha cambiado desde entonces y borra la marca. Quien
// instala la app por primera vez no lo ve. No se guarda nada más ni se
// envía nada a ningún sitio.
// =====================================================================
import { VERSION } from './version.js';

export const NOVEDADES = [
  {
    version: '1.8.9',
    puntos: [
      'Corregido: al actualizarse, Radioenlace ya no borra la copia sin conexión de otras apps del mismo sitio web.',
      'Corregido: el aviso de novedades sale al abrir la versión nueva, no la vez siguiente.',
    ],
  },
  {
    version: '1.8.8',
    puntos: [
      'Capacidad a 5,8 GHz (la frecuencia por defecto): ahora salen el umbral, el margen y la disponibilidad de cada modulación. Como 5,8 GHz no es una banda de la ETSI EN 302 217-2, la app usa como orientación el cuadro C.6 (marcado con ≈) y lo explica en la tarjeta. Pasa igual en cualquier frecuencia entre 3,41 y 11,7 GHz que no sea banda de la norma.',
      'La tarjeta de capacidad dice en qué banda de la norma está el enlace, con su rango de frecuencias y sus cuadros, y qué hacer si no está en ninguna.',
      'Bandas revisadas contra la norma: la de 7 GHz llega a 7,9 GHz; la de 15 GHz son dos tramos (14,5–14,62 y 15,23–15,35 GHz); el canal de 112 MHz del anexo C solo existe a 11 GHz (en las demás bandas se deriva, con asterisco), y el de 40 MHz a 8 GHz, hasta 8,275 GHz.',
      'Radiolín: nueva respuesta con todas las bandas de la norma, para probar frecuencias y comparar umbrales.',
    ],
  },
  {
    version: '1.8.7',
    puntos: [
      'Ejercicios de cobertura: el alumno también puede descargar su entrega en PDF («Descargar la entrega (PDF)», en la tarjeta del ejercicio), con sus puntos, sus coordenadas y la respuesta elegida, sin la solución.',
      'La hoja de entrega lleva el logotipo de la app, cabe en una sola hoja (con todas las respuestas escritas, en los trece niveles) y tiene todo el texto y las líneas en negro.',
      'Licencia: desde esta versión, CC BY-NC-SA 4.0. Puedes adaptar la app, sin fines comerciales, citando al autor y compartiendo tu versión con la misma licencia. Las versiones anteriores conservan la suya (CC BY-NC-ND 4.0).',
    ],
  },
  {
    version: '1.8.6',
    puntos: [
      'Ejercicios aleatorios: el alumno puede descargar su entrega en PDF («Descargar la entrega (PDF)», en Tus resultados) con su identificador, el enunciado y los valores que ha escrito, sin la solución, para entregarla al profesor. Lleva un código de comprobación que cambia si se modifica alguna cifra.',
      'Planos: el rótulo de cada extremo dice ahora «terreno … m + mástil … m = antena … m», para que no se confunda la cota del terreno con la de la antena.',
      'Planos: en «Resultados», un valor largo (como «Árboles y edificios») se parte en dos líneas en lugar de cortarse.',
    ],
  },
  {
    version: '1.8.5',
    puntos: [
      'Radiolín, el asistente, lleva ahora el rótulo «Ayuda» junto a su icono, en la barra de pestañas. En un dispositivo nuevo se presenta solo la primera vez que se abre la app.',
      'Los edificios del LiDAR se dibujan en escalones (techo plano y paredes verticales) en el perfil y en los planos PDF y DXF; los árboles siguen igual. Los cálculos no cambian.',
      'Texto más claro sobre los árboles: la vegetación sí atenúa, pero la app no calcula cuánto (UIT-R P.833-10), porque depende de datos que no tiene (especie, densidad, frecuencia…).',
      'Al final de Datos, un botón para borrar los datos que la app guarda en este dispositivo, con confirmación.',
      'Accesibilidad: todas las ventanas se cierran con Escape y devuelven el foco a donde estaba, y los deslizadores se leen con su unidad.',
      'Los proyectos y enlaces dañados se rechazan o se corrigen sin romper la app.',
    ],
  },
  {
    version: '1.8.4',
    puntos: [
      'Corregido: la descarga de los árboles y edificios (y la del relieve) podía quedarse en el 99 % si el servidor del IGN dejaba una petición sin contestar. Ahora cada petición se corta a los 20 s y se repite hasta tres veces; si aun así no llega, se avisa y se sigue sin esos datos.',
    ],
  },
  {
    version: '1.8.3',
    puntos: [
      'El mapa tiene un candado y empieza bloqueado: al bajar por la página con la rueda o con el dedo ya no se mueve sin querer. Para ampliarlo usa Ctrl + rueda (⌘ + rueda en el Mac) o dos dedos, o abre el candado. A, B y R se siguen colocando y arrastrando igual.',
      'Nueva opción en Datos, junto al relieve: «Incluir árboles y edificios (LiDAR del IGN)». Se dibujan sobre el perfil; los edificios cuentan como obstáculo y los árboles en el despeje (sin sumar pérdida). Puedes añadir un margen de crecimiento a la vegetación. Están también en los planos y en el informe.',
    ],
  },
  {
    version: '1.8.2',
    puntos: [
      'Más seguridad: la app solo ejecuta su propio código (política de seguridad de contenidos), las estadísticas anónimas ya no cargan código de otro sitio y el nombre de un diagrama de antena leído de un archivo se muestra siempre como texto. Tus datos, proyectos y enlaces no cambian.',
    ],
  },
  {
    version: '1.8.1',
    puntos: [
      'Planos (Descargas › Planos): exageración vertical «Automática», que elige la escala vertical para que el perfil llene el dibujo (por ejemplo, un salto llano de 32 km en A4 sale a V 1:1.000, ×200), y también ×50 y ×100. Por defecto sigue siendo ×10; si el perfil va a quedar muy bajo, la app sugiere la automática.',
    ],
  },
  {
    version: '1.8.0',
    puntos: [
      'Manual de uso, 3.ª edición (Descargas › Manual de uso): capítulo nuevo «Enlace con repetidor» (activo, pasivo, búsqueda de R y descargas), objetivo de disponibilidad, difracción de dos obstáculos, proyecto en archivo y niveles 12 y 13, con ejemplos resueltos sacados de la app.',
      'Radiolín conoce los apartados nuevos del manual y te los propone cuando no encuentra una respuesta.',
    ],
  },
  {
    version: '1.7.9',
    puntos: [
      'Ejercicios con repetidor: el nivel 12 (también en la vista básica) plantea un enlace que la curvatura de la Tierra tapa y pide el presupuesto de los dos saltos de un repetidor activo; el nivel 13 (vista completa) pide la disponibilidad de los dos saltos y si se cumple el 99,999 %.',
      'En los ejercicios del nivel 12 puedes desmarcar «Con repetidor R» para ver el enlace directo sin que cuente como datos cambiados.',
      'Radiolín responde sobre el repetidor (cómo ponerlo, activo o pasivo, peor salto, suma de indisponibilidades, búsqueda de R y desvío), los «cinco nueves» y cómo pasar porcentajes a minutos.',
    ],
  },
  {
    version: '1.7.8',
    puntos: [
      'Búsqueda automática del repetidor: en Datos › Repetidor R, «Buscar la mejor posición de R» estudia unas 600 posiciones entre A y B con el relieve del IGN y propone las 5 mejores, numeradas en el mapa, con la altura mínima de cada antena de R. «Aplicar» pone R en una de ellas y «Deshacer» la devuelve a donde estaba.',
      'Se ordenan por la indisponibilidad total frente al objetivo (o por el margen, o por el mástil más bajo). En la vista básica, por el mástil más bajo con visión directa. Antes de decidir, comprueba en el terreno los accesos, los permisos y la vegetación, que el modelo del terreno no ve.',
    ],
  },
  {
    version: '1.7.7',
    puntos: [
      'Difracción de varios obstáculos: la app busca en el perfil todos los obstáculos y combina los dos que manda la UIT-R P.526-16 (§ 4.3: principal y secundario, con su corrección). Con un solo obstáculo, el resultado es el de siempre.',
      'El perfil y los planos marcan el obstáculo secundario, y Cálculos da cada obstáculo paso a paso y una tabla con lo que dan otros métodos (Epstein–Peterson, Deygout y Bullington), para ver la horquilla.',
      'Con el repetidor ya se descargan el informe CSV, el perfil CSV de los dos saltos, el plano PDF (una lámina por salto), los DXF y el KML, con R incluido.',
      'La vista básica se llama ahora así, «Vista básica» («Básica» en el móvil), y está pensada para el nivel de Grado Medio de FP.',
    ],
  },
  {
    version: '1.7.6',
    puntos: [
      'Repetidor pasivo: en Datos, con «Con repetidor R» marcado, elige «Pasivo» (dos antenas espalda con espalda unidas por un latiguillo, sin equipos). Es un solo enlace de A a B: un presupuesto, un margen y una indisponibilidad en B, con cada criterio explicado en Cálculos (UIT-R P.530-19 § 2.4.6.4 para la lluvia).',
      'Vista básica: ya se puede calcular el enlace con repetidor activo (con la potencia de A, la frecuencia del enlace y la sensibilidad de Datos).',
    ],
  },
  {
    version: '1.7.5',
    puntos: [
      'Proyecto en archivo (pestaña Descargas): «Guardar proyecto» guarda todo lo que tienes en la app en un archivo .radioenlace.json y «Abrir proyecto…» lo recupera, en este o en otro dispositivo. También un ejercicio a medias, con tus respuestas.',
      'Si mueves A o B más de 500 m del sitio del ejemplo, el punto deja de llamarse como en el ejemplo (pasa a «A» o «B»): ponle tu nombre en Datos.',
    ],
  },
  {
    version: '1.7.4',
    puntos: [
      'Enlace con repetidor activo A–R–B: marca «Con repetidor R» (pestaña Enlace o Datos), sitúa R con «Mover: R» y escribe sus datos en Datos (alturas, ganancias y pérdidas de sus dos antenas; umbral, potencia y frecuencia del 2.º salto).',
      'Dos perfiles, uno por salto, con su Fresnel, su difracción y su altura mínima: elige «Salto 1 · A–R» o «Salto 2 · R–B».',
      'Resultado del enlace: margen del peor salto, indisponibilidad suma de las dos frente al objetivo de Datos, dB que faltan o sobran en cada salto y capacidad del salto más lento; cada salto, paso a paso en Cálculos.',
      'Las antenas de R admiten diagramas de radiación y apuntamiento, y A y B apuntan a R.',
    ],
  },
  {
    version: '1.7.3',
    puntos: [
      'Capacidad según la modulación: si su objetivo no coincide con el de Datos, la tarjeta lo dice y ofrece «Usar el objetivo de Datos».',
      'Preparado el cálculo del enlace con repetidor (A–R–B): llegará a la pantalla en la próxima versión.',
    ],
  },
  {
    version: '1.7.2',
    puntos: [
      'Objetivo de disponibilidad en Datos: 99,9 %, 99,99 %, 99,995 %, 99,999 % («cinco nueves», por defecto), según la UIT-R F.1703 o un valor a mano, con su tiempo de corte admitido al año.',
      'Veredicto «Cumple / No cumple» frente a la indisponibilidad por lluvia y multitrayecto de la UIT-R P.530, con el margen necesario y los dB que faltan o sobran (resumen de Enlace y tarjeta de disponibilidad).',
      'En la vista básica, solo el veredicto y los minutos al año, como dato informativo.',
    ],
  },
  {
    version: '1.7.0',
    puntos: [
      'Radiolín, el asistente de la app: pregúntale cómo se usa o qué significa un resultado, un término o un aviso. Funciona sin conexión y tus preguntas no salen del dispositivo.',
      'Con «Llévame ahí» te lleva al apartado de la app del que habla.',
      'Respeta la vista básica y el modo ejercicio: explica conceptos, fórmulas y pasos, pero no da los resultados de tu enlace.',
      'Manual reimpreso con el anexo E (Radiolín) y la tabla de tolerancias de cada pregunta de los ejercicios.',
    ],
  },
];

const num = (v) => v.split('.').map(Number);
export const posterior = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };

/** Novedades de las versiones posteriores a «desde» (hasta la actual). */
export const novedadesDesde = (desde, actual = VERSION) => NOVEDADES.filter((n) => posterior(n.version, desde) && !posterior(n.version, actual));

function mostrar(lista) {
  const hoja = document.createElement('div');
  hoja.className = 'hoja novedades';
  hoja.id = 'novedades';
  const caja = document.createElement('div');
  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-modal', 'true'); caja.setAttribute('aria-labelledby', 'novedades-tit');
  const h = document.createElement('h3'); h.id = 'novedades-tit'; h.textContent = `Novedades de la versión ${VERSION}`;
  const ul = document.createElement('ul');
  for (const n of lista) for (const p of n.puntos) { const li = document.createElement('li'); li.textContent = p; ul.append(li); }
  const botones = document.createElement('div'); botones.className = 'botones-exportar';
  const cerrar = () => hoja.remove();
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'boton'; ok.textContent = 'Entendido'; ok.addEventListener('click', cerrar);
  botones.append(ok);
  if (window.radiolin && lista.some((n) => n.version === '1.7.0' || n.version === '1.8.5')) {   // 1.8.5: rótulo «Ayuda»
    const r = document.createElement('button'); r.type = 'button'; r.className = 'boton secundario'; r.textContent = 'Abrir Radiolín';
    r.addEventListener('click', () => { cerrar(); window.radiolin.abrir(); });
    botones.append(r);
  }
  caja.append(h, ul, botones);
  hoja.append(caja);
  hoja.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
  hoja.addEventListener('click', (e) => { if (e.target === hoja) cerrar(); });
  document.body.append(hoja);
  ok.focus();
}

const CACHE = 'radioenlace-novedades', MARCA = './novedades-desde';
let mostrado = false;
async function revisar() {
  try {
    if (mostrado || !('caches' in window) || !(await caches.has(CACHE))) return;
    const c = await caches.open(CACHE);
    const r = await c.match(MARCA);
    if (!r) return;
    const desde = (await r.text()).trim();
    await c.delete(MARCA);
    const lista = novedadesDesde(desde);
    if (lista.length) { mostrado = true; setTimeout(() => mostrar(lista), 600); }   // tras el arranque de la app y de Radiolín
  } catch { /* sin caché: sin aviso */ }
}
revisar();
// Al cambiar de service worker se espera a que el nuevo esté activado: hasta entonces no ha dejado
// la marca de la versión anterior en la caché de novedades y el aviso saldría una apertura tarde (1.8.9)
const sw = navigator.serviceWorker;
sw?.addEventListener('controllerchange', () => {
  const nuevo = sw.controller;
  if (!nuevo || nuevo.state === 'activated') { revisar(); return; }
  nuevo.addEventListener('statechange', function alActivar() {
    if (nuevo.state === 'activated') { nuevo.removeEventListener('statechange', alActivar); revisar(); }
  });
});
