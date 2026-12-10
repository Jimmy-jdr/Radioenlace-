/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// busqueda-r-ui.js — Panel «Buscar la mejor posición de R» (versión 1.7.8, R6), en Datos › Repetidor R.
// 1) Malla de posiciones en la elipse A–B (busqueda-r.js). 2) Relieve de la zona: las teselas del MDT25 (con
// confirmación y estimación en MB si hay que descargar). 3) Cálculo en Web Workers (uno en el móvil), cancelable,
// sin bloquear la pantalla; sin workers de módulo, en la página por tandas. 4) Las 5 mejores, numeradas en el mapa
// y en una tabla; «Aplicar» pone R (posición y alturas) y «Deshacer» vuelve a la anterior.
// =====================================================================
import * as B from './busqueda-r.js';
import * as C from './cobertura.js';
import { contarFaltan, guardarZona } from './terreno.js';
import { textoTiempo } from './objetivo.js';

export function iniciarBusquedaR(h) {
  // h = { mapa, contexto() → {ctx} | {error}, aplicar(c), estadoR(), restaurarR(r), toast, contar, f, esc, basica(), ocultando() }
  const $ = (s) => document.querySelector(s);
  const f = h.f, esc = h.esc;
  const mb = (bytes) => `${f(bytes / 1e6, bytes < 1e7 ? 1 : 0)} MB`;
  let trabajo = null;        // cálculo en marcha
  let confirmar = null;      // huella de una descarga pendiente de confirmar
  let resultado = null;      // { mejores, recuento, criterio, paso, huella, segundos, avisos }
  let anterior = null;       // R antes de «Aplicar» (para «Deshacer»)

  function leerHmax() {
    const el = $('#busq-hmax'), v = +String(el.value).replace(',', '.');
    const ok = Number.isFinite(v) && v >= B.BUSQ.hMin && v <= 200;
    el.parentElement.querySelector('.error').textContent = ok ? '' : `Escribe un número entre ${B.BUSQ.hMin} y 200`;
    return ok ? v : null;
  }
  function criterio() { return h.basica() ? 'mastil' : $('#busq-criterio').value; }

  function progreso(x, texto) {
    $('#busq-progreso').hidden = false;
    $('#busq-progreso .barra-prog span').style.width = `${Math.round(Math.max(0, Math.min(1, x)) * 100)}%`;
    $('#busq-progreso-texto').textContent = texto;
  }
  function ocupado(si) {
    $('#busq-buscar').disabled = si;
    $('#busq-cancelar').hidden = !si;
    if (!si) $('#busq-progreso').hidden = true;
  }
  function quitarMarcas() {
    for (let i = 1; i <= B.BUSQ.mostrar; i++) h.mapa.quitarMarcador(`C${i}`);
    h.mapa.dibujar();
  }
  function ponerMarcas() {
    quitarMarcas();
    if (!resultado || h.ocultando()) return;
    resultado.mejores.forEach((c, i) => h.mapa.ponerMarcador(`C${i + 1}`, c, String(i + 1), 'marcador-cand'));
  }

  async function buscar() {
    if (trabajo) return;
    const hMax = leerHmax();
    if (hMax == null) return;
    const base = h.contexto();
    if (base.error) { h.toast(base.error); return; }
    const ctx = { ...base.ctx, hMax, hMin: B.BUSQ.hMin };
    const crit = criterio();
    const zona = B.zonaBusqueda(ctx.est.a, ctx.est.b);
    if (!zona.candidatos.length) { h.toast('A y B están demasiado cerca para buscar un repetidor.'); return; }
    const caja = [zona.caja[0] - 0.005, zona.caja[1] - 0.005, zona.caja[2] + 0.005, zona.caja[3] + 0.005];
    const huellaDatos = B.huellaBusqueda(ctx, crit), huella = huellaDatos + JSON.stringify(caja);
    const real = ctx.terreno !== 'plano';
    if (real && confirmar !== huella) {
      const urls = C.urlsTeselasCaja(caja);
      const faltan = await contarFaltan(urls);
      if (faltan) {
        confirmar = huella;
        $('#busq-confirmar').hidden = false;
        $('#busq-confirmar-texto').textContent = `Hay que descargar ${faltan} de ${urls.length} zonas de relieve (≈ ${mb(faltan * C.BYTES_TESELA)}, estimación) para estudiar ${f(zona.candidatos.length, 0)} posiciones de R.`;
        $('#busq-buscar').textContent = 'Confirmar y buscar';
        return;
      }
    }
    confirmar = null;
    $('#busq-confirmar').hidden = true;
    $('#busq-buscar').textContent = 'Buscar posición de R';
    const ctl = new AbortController();
    const t0 = performance.now();
    trabajo = { ctl, trabajadores: [], cancelado: false };
    ocupado(true);
    try {
      // 1) Relieve de la zona
      let alm = null, avisos = [];
      if (real) {
        progreso(0, 'Preparando el relieve de la zona…');
        const rel = await C.prepararRelieveCaja(caja, { lat: (ctx.est.a.lat + ctx.est.b.lat) / 2, lon: (ctx.est.a.lon + ctx.est.b.lon) / 2 }, {
          señal: ctl.signal,
          alProgreso: (fase, x, s) => progreso(x * 0.3, fase === 'ign' ? `Relieve del IGN: ${Math.round(x * 100)} %${s?.bytes ? ` · ${mb(s.bytes)} descargados` : ''}` : `Completando con Copernicus: ${Math.round(x * 100)} %`),
        });
        if (trabajo.cancelado) return;
        alm = rel.alm; avisos = rel.avisos;
        if (rel.urls.length) {
          guardarZona({ id: `R:${caja.map((x) => x.toFixed(3)).join(',')}`, nombre: `Búsqueda de R (${ctx.est.a.nombre || 'A'}–${ctx.est.b.nombre || 'B'})`, lat: (caja[1] + caja[3]) / 2, lon: (caja[0] + caja[2]) / 2,
            radioKm: Math.round(zona.dKm * 0.65), fecha: new Date().toISOString(), urls: rel.urls, bytes: rel.bytes });
          navigator.storage?.persist?.().catch(() => {});
        }
      } else alm = C.almacenDeMensaje({ fuente: 'mdt25', ign: [], cop: [] });
      // 2) Cálculo de las posiciones
      const N = zona.candidatos.length, res = new Array(N);
      let hechos = 0;
      const t1 = performance.now();
      const alLote = (lote) => {
        for (const { i, r } of lote) res[i] = r;
        hechos += lote.length;
        const x = hechos / N, seg = (performance.now() - t1) / 1000, resta = x > 0.05 ? seg * (1 / x - 1) : null;
        progreso(0.3 + 0.7 * x, `Estudiando posiciones de R: ${hechos} de ${N}${resta != null ? ` · quedan unos ${resta < 60 ? `${Math.max(1, Math.round(resta))} s` : `${Math.round(resta / 60)} min`}` : ''}`);
      };
      const lista = zona.candidatos.map((c, i) => ({ ...c, i }));
      const movil = matchMedia('(pointer: coarse)').matches;
      const nW = Math.max(1, movil ? 1 : Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
      const hecho = await conWorkers(ctx, alm, lista, nW, alLote).catch(async (err) => {
        if (trabajo?.cancelado) return false;
        if (hechos > 0) throw err;
        // Sin Web Workers de módulo: en la página, por tandas
        const c = { ...ctx, alm };
        for (let k = 0; k < lista.length; k += 4) {
          if (trabajo?.cancelado) return false;
          alLote(lista.slice(k, k + 4).map((x) => ({ i: x.i, r: B.evaluarCandidato(x, c) })));
          await new Promise((ok) => setTimeout(ok, 0));
        }
        return true;
      });
      if (!hecho || trabajo?.cancelado) return;
      const orden = B.ordenarCandidatos(res, crit);
      resultado = { ...orden, recuento: B.recuento(res), paso: zona.paso, huella, huellaDatos, segundos: (performance.now() - t0) / 1000, avisos, hMax, tipo: ctx.rep.tipo, basica: h.basica(), criterioPedido: crit };
      pintar();
      ponerMarcas();
      h.contar('repetidor-buscado', 'Búsqueda automática de R');
      h.toast(resultado.mejores.length ? `Búsqueda terminada: ${resultado.mejores.length} posiciones propuestas para R (numeradas en el mapa).` : 'Búsqueda terminada: ninguna posición cumple el despeje con ese mástil.');
    } catch (err) {
      if (err.name !== 'AbortError') { h.toast(`No se pudo buscar la posición de R: ${err.message}`); $('#busq-resultado').textContent = `Error: ${err.message}`; }
    } finally {
      for (const w of trabajo?.trabajadores || []) w.terminate();
      trabajo = null;
      ocupado(false);
    }
  }

  function conWorkers(ctx, alm, lista, nW, alLote) {
    return new Promise((resolver, rechazar) => {
      let ws;
      try { ws = Array.from({ length: nW }, () => new Worker(new URL('./busqueda-r-worker.js', import.meta.url), { type: 'module' })); }
      catch (e) { rechazar(e); return; }
      trabajo.trabajadores = ws;
      trabajo.resolver = resolver;
      const msg = C.almacenAMensaje(alm);
      const { f: _f, ...ctxMsg } = ctx;          // las funciones no viajan al worker
      let terminados = 0;
      ws.forEach((w, k) => {
        const parte = lista.filter((_, j) => j % nW === k);
        w.onmessage = (e) => {
          const d = e.data;
          if (d.tipo === 'lote') alLote(d.lote);
          else if (d.tipo === 'fin') { if (++terminados === nW) resolver(true); }
          else if (d.tipo === 'error') rechazar(new Error(d.mensaje));
        };
        w.onerror = (e) => { e.preventDefault?.(); rechazar(new Error(e.message || 'el cálculo en segundo plano no está disponible')); };
        w.postMessage({ ctx: ctxMsg, alm: msg, candidatos: parte });
      });
    });
  }

  function cancelar() {
    if (!trabajo) return;
    trabajo.cancelado = true;
    trabajo.ctl.abort();
    for (const w of trabajo.trabajadores) w.terminate();
    trabajo.resolver?.(false);
    h.toast('Búsqueda de R cancelada.');
  }

  const pct = (U) => (U == null ? '—' : U === 0 ? '0 %' : U < 0.001 ? `${f(U, 6).replace(/0+$/, '')} %` : `${f(U, 4).replace(/0+$/, '').replace(/,$/, '')} %`);
  function pintar() {
    const el = $('#busq-resultado');
    if (!resultado) { el.innerHTML = ''; return; }
    const r = resultado, rc = r.recuento, bas = r.basica, pas = r.tipo === 'pasivo';
    const crit = { indisponibilidad: 'menor indisponibilidad total', margen: 'mayor margen del enlace', mastil: 'menor mástil' }[r.criterio];
    const cambio = r.criterio !== r.criterioPedido ? ' (sin los mapas climáticos de la UIT no se puede calcular la indisponibilidad: se ordena por el margen)' : '';
    const cab = `<p class="nota">${f(rc.total, 0)} posiciones estudiadas (malla de ${f(r.paso, 0)} m en la elipse A–B, d₁ + d₂ ≤ 1,3·d): <b>${f(rc.ok, 0)}</b> cumplen el despeje con antenas de R de ${f(r.hMax, 0)} m como mucho${!bas && rc.ok ? ` (${f(rc.cumpleObjetivo, 0)} cumplen además el objetivo de disponibilidad)` : ''}; ${f(rc.mastil, 0)} necesitan un mástil más alto${rc.faltan ? `; ${f(rc.faltan, 0)} sin relieve` : ''}${rc.lejos ? `; ${f(rc.lejos, 0)} con un salto de más de 80 km` : ''}. Orden: ${crit}${cambio}. Tiempo: ${f(r.segundos, 1)} s.</p>`;
    if (!r.mejores.length) { el.innerHTML = cab + '<p class="aviso-texto">Ninguna posición cumple el despeje con ese mástil: prueba con un mástil máximo mayor.</p>'; return; }
    const th = ['Nº', 'Recorrido d₁ + d₂', 'Antenas de R (hacia A / hacia B)', ...(bas ? ['Veredicto'] : ['Margen', 'Indisponibilidad', ...(pas ? ['Desvío en R'] : [])]), ''];
    const filas = r.mejores.map((c, i) => {
      const cols = [
        `<td class="num"><span class="busq-num">${i + 1}</span></td>`,
        `<td>${f(c.d1Km, 2)} + ${f(c.d2Km, 2)} km<br><small>${f(c.lat, 6)}, ${f(c.lon, 6)} · cota ${f(c.zR, 0)} m</small></td>`,
        `<td class="num">${f(c.hRA, 1)} / ${f(c.hRB, 1)} m</td>`,
      ];
      if (bas) cols.push(`<td>${c.titulo || '—'}</td>`);
      else {
        cols.push(`<td class="num">${f(c.margen, 1)} dB</td>`);
        cols.push(`<td class="num">${pct(c.U)}${c.min != null ? `<br><small>${textoTiempo(c.min, f)} al año</small>` : ''}${c.cumple == null ? '' : `<br><small class="${c.cumple ? 'ok-texto' : 'aviso-texto'}">${c.cumple ? 'cumple' : 'no cumple'} el objetivo</small>`}</td>`);
        if (pas) cols.push(`<td class="num">${f(c.desvio, 1)}°${c.nota1 ? '<br><small>Nota 1</small>' : ''}</td>`);
      }
      cols.push(`<td><button type="button" class="boton secundario busq-aplicar" data-i="${i}">Aplicar</button></td>`);
      // En el móvil cada fila es una tarjeta: cada dato lleva su rótulo (data-etq)
      return `<tr>${cols.map((td, k) => td.replace('<td', `<td data-etq="${th[k]}"`)).join('')}</tr>`;
    }).join('');
    el.innerHTML = cab + `<div class="tabla-scroll"><table class="tabla-busq"><thead><tr>${th.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table></div>
      <p class="nota">Las alturas son las mínimas para el despeje del criterio de <i>Datos</i> (con 3 m como mínimo práctico, criterio de la app), redondeadas al decímetro. <b>El modelo del terreno no ve los accesos, los permisos, la propiedad, los edificios ni la vegetación</b>: comprueba cada posición sobre el terreno antes de decidir.${pas ? ' En el pasivo, el desvío en R es el ángulo entre los dos tramos; por encima de 5° la lluvia se calcula con la Nota 1 de la UIT-R P.530-19 § 2.4.6.4.1.' : ''}</p>
      ${r.avisos.length ? `<p class="aviso-texto">${r.avisos.map(esc).join(' ')}</p>` : ''}`;
    $('#busq-quitar').hidden = false;
  }

  function aplicar(i) {
    const c = resultado?.mejores[i];
    if (!c) return;
    anterior = h.estadoR();
    h.aplicar(c);
    $('#busq-deshacer').hidden = false;
    h.toast(`R en la posición ${i + 1}: antenas a ${f(c.hRA, 1)} m (hacia A) y ${f(c.hRB, 1)} m (hacia B). «Deshacer» vuelve a la anterior.`);
  }
  function deshacer() {
    if (!anterior) return;
    h.restaurarR(anterior);
    anterior = null;
    $('#busq-deshacer').hidden = true;
    h.toast('R ha vuelto a su posición y sus alturas anteriores.');
  }

  $('#busq-buscar').addEventListener('click', buscar);
  $('#busq-cancelar').addEventListener('click', cancelar);
  $('#busq-deshacer').addEventListener('click', deshacer);
  $('#busq-quitar').addEventListener('click', () => { quitarMarcas(); resultado = null; pintar(); $('#busq-quitar').hidden = true; });
  $('#busq-resultado').addEventListener('click', (ev) => { const b = ev.target.closest('.busq-aplicar'); if (b) aplicar(+b.dataset.i); });
  for (const id of ['#busq-hmax', '#busq-criterio']) $(id).addEventListener('change', () => { confirmar = null; $('#busq-confirmar').hidden = true; $('#busq-buscar').textContent = 'Buscar posición de R'; });

  return {
    // La app llama a esto tras cada cálculo: si han cambiado los datos, el resultado queda desactualizado
    alRecalcular() {
      const base = h.contexto();
      $('#busq').hidden = !!base.oculto;
      if (base.oculto && trabajo) cancelar();
      if (!resultado) return;
      if (base.oculto || h.ocultando()) { quitarMarcas(); return; }
      const vigente = !base.error && B.huellaBusqueda({ ...base.ctx, hMax: resultado.hMax }, resultado.criterioPedido) === resultado.huellaDatos;
      $('#busq-desact').hidden = vigente;
      ponerMarcas();
    },
    quitar() { quitarMarcas(); resultado = null; pintar(); },
    get resultado() { return resultado; },
    buscar, cancelar,
    contexto: () => h.contexto(),   // para las pruebas
  };
}
