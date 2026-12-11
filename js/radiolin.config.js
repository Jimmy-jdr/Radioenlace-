/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// radiolin.config.js — Lo propio de Radiolín en Radioenlace PtP.
// El motor (js/asistente/motor.js) es común a los asistentes de las
// apps; para Cotitas (Cotas3D) basta con otro archivo como este y su
// propia base de conocimiento.
// La base (datos/radiolin.json) no se edita a mano: la genera
// herramientas/asistente/generar_kb.py desde la hoja aprobada.
// =====================================================================
export default {
  nombre: 'Radiolín',
  app: 'Radioenlace PtP',
  base: './datos/radiolin.json',
  figura: './iconos/radiolin.svg',        // figura animada (estados: reposo, pensando, respondiendo, nolose)
  icono: './iconos/radiolin-icono.svg',   // icono estático del botón
  manual: './manual/manual-radioenlace-ptp.pdf',

  // Pestañas de la app: id de la vista (v-…) y de su pestaña (t-…)
  vistas: ['enlace', 'datos', 'calculos', 'descargas', 'acerca'],

  // Preguntas sugeridas en cada pestaña (Nº de la hoja; se muestran las 4 primeras que se pueden ver)
  sugerencias: {
    enlace: [17, 21, 23, 79, 43, 4],
    datos: [27, 32, 36, 33, 28, 34, 31],
    calculos: [5, 75, 72, 86, 90, 40, 41],
    descargas: [58, 52, 59, 281, 62],
    acerca: [11, 66, 63, 14, 3],
  },

  // Versión 1.8.5: la primera vez que se abre la app, Radiolín se presenta solo (una vez por dispositivo).
  // No se abre en un ejercicio compartido (?g=), en modo ejercicio ni si hay otra hoja abierta (novedades…).
  primeraVez: { clave: 'radioenlace-radiolin-presentado', espera: 1500 },

  // Eventos de GoatCounter (radiolin.js): solo el nombre, nunca el texto de la pregunta
  eventos: { abierto: 'radiolin-abierto', sinRespuesta: 'radiolin-sin-respuesta', llevame: 'radiolin-llevame', claveSesion: 'radiolin-abierto' },

  // Contexto (contexto.js): dónde muestra la app sus avisos y cómo se reconocen su vista básica y su modo ejercicio
  contexto: {
    avisos: ['#toast', '.campo .error', '.aviso-texto', '.aviso-perfil'],
    claseBasica: 'basica',
    selectorEjercicio: '#app.ejercicio',
    excluir: '.rl-panel',
  },

  // Intenciones (sobre el texto normalizado: minúsculas y sin tildes)
  intenciones: {
    // «¿qué significa este aviso?», «explícame el error», «por qué sale ese mensaje»…
    aviso: '\\b(este|ese|esta|esa|el|ultimo|un)\\s+(aviso|error|mensaje|alerta)\\b|\\b(aviso|error|mensaje)\\s+(que\\s+)?(me\\s+)?(sale|salio|aparece|aparecio|ha\\s+salido)\\b',
    // En modo ejercicio: pedir los resultados del propio enlace o la solución
    resultado: '\\b(mi|mis|me\\s+(da|sale|salen|dan)|cuanto\\s+(me\\s+)?(da|sale|vale|es|son|tengo)|cual\\s+es\\s+(el|la|mi)|solucion|resultado|resultados|respuesta\\s+correcta|dime\\s+el\\s+valor)\\b',
  },

  textos: {
    abrir: 'Ayuda: abrir Radiolín',
    rotulo: 'Ayuda',                     // Versión 1.8.5: texto visible junto al icono del botón
    cerrar: 'Cerrar Radiolín',
    titulo: 'Radiolín',
    subtitulo: 'Ayuda de Radioenlace PtP',
    etiqueta: 'Escribe tu pregunta',
    marcador: '¿Qué quieres saber?',
    enviar: 'Preguntar',
    sugeridas: 'Preguntas sugeridas',
    teRefieres: '¿Te refieres a…?',
    llevame: 'Llévame ahí',
    abrirManual: 'Abrir en el manual',
    pagina: 'p.',
    manualEntero: 'Abrir el manual de uso',
    vistaCompleta: 'Esto forma parte de la vista completa. Para verlo en la app, desactiva «Vista básica» en la cabecera.',
    noVisible: 'Ese apartado no se ve ahora mismo en la app.',
    noVisibleBasica: 'Ese apartado está en la vista completa: desactiva «Vista básica» en la cabecera para verlo.',
    cargando: 'Un momento…',
    sinBase: 'No he podido cargar mis respuestas. La primera vez necesito conexión; después funciono sin ella.',
    ejercicio: 'Estás en modo ejercicio: te explico conceptos, fórmulas y pasos, pero no los resultados de tu enlace.',
    basica: 'Vista básica',
    ultimoAviso: 'Explícame el último aviso',
    sinAviso: 'No he visto ningún aviso reciente de la app que sepa explicar. Si lo copias aquí, lo busco.',
    modoEjercicio: 'Modo ejercicio',
  },

  // Palabras sin significado propio en las preguntas de esta app (además de las del español)
  vacias: ['app', 'aplicacion', 'radiolin', 'radioenlace', 'ptp'],

  // Formas de hablar del alumnado → términos de la base (se buscan con menos peso que las palabras propias)
  sinonimos: {
    torre: 'mástil altura', poste: 'mástil altura', torreta: 'mástil altura',
    monte: 'obstáculo relieve', montaña: 'obstáculo relieve', cerro: 'obstáculo relieve', colina: 'obstáculo relieve',
    loma: 'obstáculo relieve', sierra: 'obstáculo relieve', edificio: 'obstáculo', árbol: 'obstáculo',
    plato: 'parabólica antena', parábola: 'parabólica antena',
    alcance: 'distancia cobertura', lejos: 'distancia', kilómetros: 'distancia',
    offline: 'sin conexión', internet: 'conexión', wifi: 'conexión',
    'imprimir imprimo': 'pdf planos', excel: 'csv tablas', google: 'kml',
    'pasar paso pasa': 'compartir', 'enviar envío envía': 'compartir', 'mandar mando manda': 'compartir',
    compañero: 'compartir', 'subir subo sube': 'altura mínima', 'bajar bajo baja': 'descargar',
    fallo: 'aviso error', mensaje: 'aviso',
    móvil: 'teléfono pantalla', tablet: 'pantalla',
    eirp: 'pire', erp: 'pra', ganar: 'ganancia', 'pierde perder pierdo': 'pérdida',
    atenuación: 'pérdida', pérdida: 'atenuación',
    profe: 'profesorado', profesor: 'profesorado', alumnos: 'alumnado', clase: 'alumnado ejercicio',
    rayo: 'línea visión', lluvia: 'lluvia', tierra: 'curvatura',
  },

  // Apartados del manual que solo tratan de la vista completa (no se ofrecen en la vista básica)
  // (1.8.0: también el 7.4, «Repetidor pasivo», que solo está en la vista completa)
  manualSoloCompleta: ['c5-4', 'c5-6', 'c5-7', 'c7-4', 'anexo-a', 'anexo-d'],

  // Umbrales de confianza (cobertura de la pregunta, de 0 a 1, y puntuación mínima)
  umbrales: { respuesta: 0.7, sugerencia: 0.5, empate: 0.85, minimo: 1.5, manual: 0.5 },
};
