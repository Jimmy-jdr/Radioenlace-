/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// asistente/interfaz.js — Botón y panel de los asistentes (Radiolín;
// el mismo archivo servirá para Cotitas). Lo propio de cada app (textos,
// figura, sugerencias, pestañas) llega en su configuración.
//
// · El botón ocupa un hueco propio en la barra de pestañas: nunca tapa
//   el mapa ni los controles. En el móvil, en la barra inferior; en
//   pantallas anchas, al final de la barra superior.
// · El panel no es modal: Esc lo cierra y el foco vuelve al botón.
//   Las respuestas se anuncian en una región «log» (aria-live).
// · Todo el texto se pone con textContent: nada de la base ni de la
//   pregunta se interpreta como HTML. La conversación no se guarda.
// · No toca app.js: lee el estado de la app en el DOM con contexto.js
//   (pestaña, vista básica, modo ejercicio, avisos mostrados) y navega
//   pulsando sus pestañas. Nunca lee resultados numéricos del enlace.
// =====================================================================
import { crearMotor, cargarBase, normalizar } from './motor.js';
import { crearContexto } from './contexto.js';

const crear = (tag, props = {}, ...hijos) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'texto') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos) if (h) el.append(h);
  return el;
};
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarAsistente(cfg) {
  const T = cfg.textos;
  const pref = 'rl';
  let motor = null, carga = null, figura = null, temporizador = null;

  // ---------------------------------------------------------- Estado de la app (solo lectura del DOM)
  const contexto = crearContexto(cfg);
  const ctx = () => contexto.estado();
  const pestana = () => contexto.pestana();
  const intencion = Object.fromEntries(Object.entries(cfg.intenciones ?? {}).map(([k, v]) => [k, new RegExp(v)]));

  // ---------------------------------------------------------- Botón
  const boton = crear('button', { type: 'button', id: `${pref}-boton`, class: `${pref}-boton`, 'aria-label': T.abrir, title: T.abrir,
    'aria-expanded': 'false', 'aria-controls': `${pref}-panel` }, crear('img', { src: cfg.icono, alt: '', width: 32, height: 32, decoding: 'async' }),
    // Versión 1.8.5: rótulo visible («Ayuda»); forma parte del nombre accesible (aria-label lo empieza igual)
    T.rotulo ? crear('span', { class: `${pref}-rotulo`, 'aria-hidden': 'true', texto: T.rotulo }) : null);
  const nav = document.querySelector('.pestanas');
  (nav ?? document.body.lastElementChild).after(boton);
  document.body.classList.add('con-asistente');

  // En pantallas anchas la barra de pestañas es pegajosa: el botón sigue su altura
  let pendiente = false;
  function colocar() {
    pendiente = false;
    if (!nav || matchMedia('(max-width: 799px)').matches) { boton.style.top = ''; return; }
    const r = nav.getBoundingClientRect();
    boton.style.top = `${Math.max(0, r.top) + (r.height - boton.offsetHeight) / 2}px`;
  }
  const pedirColocar = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(colocar); } };
  addEventListener('scroll', pedirColocar, { passive: true });
  addEventListener('resize', pedirColocar);
  colocar();

  // ---------------------------------------------------------- Panel
  const log = crear('div', { class: `${pref}-conversacion`, role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', 'aria-label': T.titulo });
  const chips = crear('div', { class: `${pref}-chips` });
  const sugeridas = crear('div', { class: `${pref}-sugeridas`, role: 'group', 'aria-labelledby': `${pref}-sug-tit` },
    crear('p', { id: `${pref}-sug-tit`, class: `${pref}-sug-tit`, texto: T.sugeridas }), chips);
  const entrada = crear('input', { id: `${pref}-pregunta`, type: 'text', autocomplete: 'off', enterkeyhint: 'send', maxlength: 200,
    placeholder: T.marcador, spellcheck: 'true' });
  const form = crear('form', { class: `${pref}-form`, onsubmit: (e) => { e.preventDefault(); preguntar(entrada.value); } },
    crear('label', { for: `${pref}-pregunta`, class: 'oculto', texto: T.etiqueta }), entrada,
    crear('button', { type: 'submit', class: `${pref}-enviar`, 'aria-label': T.enviar, title: T.enviar },
      crear('span', { 'aria-hidden': 'true', texto: '➤' })));
  const titulo = crear('h2', { id: `${pref}-titulo`, tabindex: '-1', texto: T.titulo });
  const caja = crear('span', { class: `${pref}-figura`, 'aria-hidden': 'true' });
  const estado = crear('p', { class: `${pref}-estado` });
  const cerrarBtn = crear('button', { type: 'button', class: `${pref}-cerrar`, 'aria-label': T.cerrar, title: T.cerrar, onclick: () => cerrar(true) },
    crear('span', { 'aria-hidden': 'true', texto: '×' }));
  const panel = crear('section', { id: `${pref}-panel`, class: `${pref}-panel`, role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': `${pref}-titulo`, hidden: true },
    crear('header', { class: `${pref}-cab` }, caja,
      crear('div', {}, titulo, estado), cerrarBtn),
    log, sugeridas, form);
  boton.after(panel);

  fetch(cfg.figura).then((r) => (r.ok ? r.text() : '')).then((svg) => {
    if (!svg.startsWith('<svg')) return;
    caja.innerHTML = svg;          // archivo propio de la app (mismo origen), no texto del usuario
    figura = caja.querySelector('svg');
    ponerEstado('reposo');
  }).catch(() => {});

  function ponerEstado(e) {
    if (!figura) return;
    figura.classList.remove('reposo', 'pensando', 'respondiendo', 'nolose');
    figura.classList.add(e);
    figura.classList.toggle('discreto', ctx().ejercicio);
  }

  function rotulo() {
    const c = ctx();
    estado.textContent = [T.subtitulo, c.vista === 'basica' ? T.basica : '', c.ejercicio ? T.modoEjercicio : ''].filter(Boolean).join(' · ');
  }

  // ---------------------------------------------------------- Mensajes
  const bajar = () => { log.scrollTop = log.scrollHeight; };
  function burbuja(quien, ...hijos) {
    const b = crear('div', { class: `${pref}-msg ${pref}-${quien}` }, ...hijos);
    log.append(b); bajar();
    return b;
  }
  function botonIr(ir) {
    return crear('button', { type: 'button', class: `${pref}-ir`, onclick: () => llevar(ir), texto: `${T.llevame} · ${ir.donde}` });
  }
  function enlaceManual(a) {
    return crear('a', { class: `${pref}-man`, href: `${cfg.manual}#page=${a.pagina}`, target: '_blank', rel: 'noopener',
      texto: `${a.num ? `${a.num} ` : ''}${a.titulo} · ${T.abrirManual} (${T.pagina} ${a.pagina})` });
  }
  function respuesta(res) {
    const e = res.entrada;
    const partes = [crear('p', { class: `${pref}-tit`, texto: e.p }),
      crear('p', { texto: e.r })];
    if (res.vistaCompleta) partes.push(crear('p', { class: `${pref}-nota`, texto: T.vistaCompleta }));
    if (e.ir) partes.push(botonIr(e.ir));
    burbuja('radiolin', ...partes);
  }

  // Versión 1.8.5: la primera vez (apertura automática) saluda con el mensaje «Primera vez» de la hoja
  function bienvenida(clave = 'bienvenida') {
    const m = motor.mensaje(clave) ?? motor.mensaje('bienvenida');
    const p = [crear('p', { texto: m?.texto ?? '' })];
    if (ctx().ejercicio) p.push(crear('p', { class: `${pref}-nota`, texto: T.ejercicio }));
    burbuja('radiolin', ...p);
  }

  let ultimoN = null;
  function pintarSugerencias() {
    chips.replaceChildren();
    if (!motor) return;
    const c = ctx();
    const lista = (cfg.sugerencias[pestana()] ?? []).map((n) => motor.entrada(n))
      .filter((e) => e && !(c.ejercicio && !e.ej) && !(e.nivel === 'completa' && c.vista === 'basica') && !(e.nivel === 'básica' && c.vista !== 'basica'))
      .slice(0, 4);
    const av = contexto.ultimoAviso(motor, c);
    ultimoN = av?.entrada.n ?? null;
    if (av) chips.append(crear('button', { type: 'button', class: `${pref}-chip ${pref}-chip-aviso`, texto: `${T.ultimoAviso}: ${av.entrada.p}`, onclick: () => explicarUltimo() }));
    for (const e of lista) chips.append(crear('button', { type: 'button', class: `${pref}-chip`, texto: e.p, onclick: () => preguntar(e.p) }));
    sugeridas.hidden = !chips.children.length;
  }

  function explicarUltimo() {
    burbuja('usuario', crear('p', { texto: T.ultimoAviso }));
    const av = contexto.ultimoAviso(motor);
    if (av) { respuesta(av); ponerEstado('respondiendo'); }
    else { burbuja('radiolin', crear('p', { texto: T.sinAviso })); ponerEstado('nolose'); }
  }

  // ---------------------------------------------------------- Preguntar
  function preguntar(texto) {
    const q = String(texto ?? '').trim().slice(0, 200);
    if (!q || !motor) return;
    entrada.value = '';
    const c = ctx(), qn = normalizar(q);
    // «¿Qué significa este aviso?»: el último aviso que ha mostrado la app
    if (intencion.aviso?.test(qn) && !motor.explicarAviso(q, c)) {
      burbuja('usuario', crear('p', { texto: q }));
      const av = contexto.ultimoAviso(motor, c);
      if (av) { respuesta(av); ponerEstado('respondiendo'); } else { burbuja('radiolin', crear('p', { texto: T.sinAviso })); ponerEstado('nolose'); }
      return;
    }
    burbuja('usuario', crear('p', { texto: q }));
    // Modo ejercicio: si se piden los resultados del propio enlace, se recuerda que no se dan (principio 6)
    if (c.ejercicio && intencion.resultado?.test(qn)) burbuja('radiolin', crear('p', { class: `${pref}-nota`, texto: T.ejercicio }));
    ponerEstado('pensando');
    const r = motor.buscar(q, c);
    clearTimeout(temporizador);
    const pintar = () => {
      if (r.tipo === 'respuesta') respuesta(r.resultados[0]);
      else if (r.tipo === 'sugerencias') {
        const lista = crear('ul', { class: `${pref}-lista` });
        for (const x of r.resultados) lista.append(crear('li', {}, crear('button', { type: 'button', class: `${pref}-chip`, texto: x.entrada.p, onclick: () => { burbuja('usuario', crear('p', { texto: x.entrada.p })); respuesta(x); ponerEstado('respondiendo'); } })));
        burbuja('radiolin', crear('p', { texto: T.teRefieres }), lista);
      } else {
        const m = motor.mensaje('no-encontrado');
        const partes = [crear('p', { texto: m?.texto ?? '' })];
        if (r.manual.length) { const ul = crear('ul', { class: `${pref}-lista` }); for (const a of r.manual) ul.append(crear('li', {}, enlaceManual(a))); partes.push(ul); }
        partes.push(crear('a', { class: `${pref}-man`, href: cfg.manual, target: '_blank', rel: 'noopener', texto: T.manualEntero }));
        burbuja('radiolin', ...partes);
      }
      ponerEstado(r.tipo === 'sin-respuesta' ? 'nolose' : 'respondiendo');
      if (r.tipo !== 'sin-respuesta') temporizador = setTimeout(() => ponerEstado('reposo'), 2500);
      panel.dispatchEvent(new CustomEvent('asistente:respuesta', { detail: { tipo: r.tipo } }));   // sin el texto de la pregunta
    };
    if (sinMovimiento()) pintar(); else setTimeout(pintar, 350);
  }

  // ---------------------------------------------------------- «Llévame ahí»
  function llevar(ir) {
    const esVista = cfg.vistas.includes(ir.id);
    const destino = document.getElementById(esVista ? `v-${ir.id}` : ir.id);
    if (!destino) return;
    const seccion = destino.closest('[role="tabpanel"]') ?? (esVista ? destino : null);
    const v = seccion?.id?.replace(/^v-/, '');
    if (v && pestana() !== v) document.getElementById(`t-${v}`)?.click();
    for (let d = destino.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    const visible = destino.getClientRects().length > 0 && getComputedStyle(destino).visibility !== 'hidden';
    if (!visible) {
      burbuja('radiolin', crear('p', { class: `${pref}-nota`, texto: ctx().vista === 'basica' ? T.noVisibleBasica : T.noVisible }));
      return;
    }
    cerrar(false);
    destino.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' });
    const enfocable = destino.matches('a[href], button, input, select, textarea, summary, [tabindex]');
    if (!enfocable) destino.setAttribute('tabindex', '-1');
    destino.focus({ preventScroll: true });
    destino.classList.add(`${pref}-destino`);
    setTimeout(() => destino.classList.remove(`${pref}-destino`), 2500);
    panel.dispatchEvent(new CustomEvent('asistente:llevame', { detail: { id: ir.id } }));
  }

  // ---------------------------------------------------------- Abrir y cerrar
  // Versión 1.8.5: abrir({ auto: true }) es la presentación automática de la primera vez: el foco va al
  // título (no salta el teclado ni se escribe sin querer) y el saludo es el de «Primera vez»
  async function abrir(op = {}) {
    const auto = op?.auto === true;
    panel.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    document.body.classList.add('asistente-abierto');
    rotulo(); ajustarAbajo();
    // En pantallas táctiles el foco va al título (sin abrir el teclado); con teclado, al campo de la pregunta
    if (auto || matchMedia('(pointer: coarse)').matches) titulo.focus(); else entrada.focus();
    panel.dispatchEvent(new CustomEvent('asistente:abierto'));
    if (motor) { pintarSugerencias(); return; }
    if (!carga) {
      ponerEstado('pensando');
      estado.textContent = T.cargando;
      carga = cargarBase(cfg.base).then((kb) => {
        motor = crearMotor(kb, cfg);
        rotulo(); ponerEstado('reposo'); bienvenida(auto ? 'primera-vez' : 'bienvenida'); pintarSugerencias();
      }).catch(() => {
        carga = null; rotulo(); ponerEstado('nolose');
        burbuja('radiolin', crear('p', { texto: T.sinBase }));
      });
    }
  }
  function cerrar(devolverFoco) {
    if (panel.hidden) return;
    panel.hidden = true;
    boton.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('asistente-abierto');
    if (devolverFoco) boton.focus();
  }
  boton.addEventListener('click', () => (panel.hidden ? abrir() : cerrar(true)));
  // (el clic no pasa el evento a abrir(): la apertura con el botón nunca es «automática»)
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(true); } });

  // Barras fijas del móvil (modo ejercicio): el panel se queda encima de ellas
  const barra = document.getElementById('barra-ejercicio');
  function ajustarAbajo() {
    const h = barra && !barra.hidden ? barra.offsetHeight : 0;
    panel.style.setProperty('--rl-barra', `${h}px`);
  }
  addEventListener('resize', ajustarAbajo);

  // Cambios de pestaña, de vista o de modo ejercicio: sugerencias, rótulo y figura al día
  const alCambiar = () => { pedirColocar(); ajustarAbajo(); if (panel.hidden) return; rotulo(); pintarSugerencias(); figura?.classList.toggle('discreto', ctx().ejercicio); };
  // Un aviso nuevo con el panel abierto: se añade su botón (sin repintar si no cambia, para no mover el foco)
  setInterval(() => { if (!panel.hidden && motor && (contexto.ultimoAviso(motor)?.entrada.n ?? null) !== ultimoN) pintarSugerencias(); }, 3000);
  const obs = new MutationObserver(alCambiar);
  for (const v of cfg.vistas) { const t = document.getElementById(`t-${v}`); if (t) obs.observe(t, { attributes: true, attributeFilter: ['aria-selected'] }); }
  obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const app = document.getElementById('app');
  if (app) obs.observe(app, { attributes: true, attributeFilter: ['class'] });
  if (barra) obs.observe(barra, { attributes: true, attributeFilter: ['hidden'] });

  return { abrir, cerrar: () => cerrar(true), get abierto() { return !panel.hidden; }, preguntar, explicarUltimo, contexto, get motor() { return motor; }, boton, panel };
}
