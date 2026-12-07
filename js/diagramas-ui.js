/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// diagramas-ui.js — Tarjeta «Antenas: diagramas de radiación y apuntamiento» de la
// pestaña Datos (versión 1.5.3). Los cálculos están en diagramas.js, diagramas-norma.js
// y apuntamiento.js; app.js calcula las ganancias hacia el otro extremo en cada recálculo
// (antenasActuales) y esta tarjeta solo las pinta.
//
// · Cada antena: «Sin diagrama» (como hasta ahora), «De norma» o «De archivo».
// · Apuntamiento: «Al otro extremo» (por defecto) o acimut y elevación a mano.
// · Común: «Antena B girada 90°» y XPD (27 dB por defecto, editable).
// · Versión 1.5.4, vista básica 1.º IT: «Antenas: orientación y polarización». Cada antena es
//   «la misma ganancia en todas las direcciones» (sin diagrama) o «directiva típica» (UIT-R F.1245-3
//   con la ganancia de la tabla); un diagrama elegido en la vista completa se conserva y se usa.
//   Orientación hacia el otro extremo o a mano, pérdida por desorientación y antena B girada 90°.
// · Versión 1.7.4, repetidor activo A–R–B: también las dos antenas de R («ra», hacia A, y «rb», hacia B),
//   cada una con su diagrama y su apuntamiento; A y B apuntan a R. La antena de R hacia B y la B usan la
//   frecuencia del 2.º salto.
// =====================================================================
import * as D from './diagramas.js';
import * as N from './diagramas-norma.js';
import { anguloVertical } from './diagramas.js';

const $ = (s, el = document) => el.querySelector(s);
const MAX_BYTES = 2 * 1024 * 1024;

export function iniciarDiagramas(h) {
  // h = { estado(), fMHz(), pol(), resultado(), recalcular(), contar(), toast(), basica(), f, fe, esc, leerNumero }
  const { f, fe, esc } = h;
  const panel = $('#diagramas');
  // Versión 1.7.4: lados de la tarjeta; los de R guardan su ganancia, diagrama y apuntamiento en estado.r
  const LADOS_R = { ra: ['gA', 'dA', 'apA'], rb: ['gB', 'dB', 'apB'] };
  const lados = () => (h.repetidor?.() ? ['a', 'b', 'ra', 'rb'] : ['a', 'b']);
  const lado = (s) => {
    if (!LADOS_R[s]) return h.estado()[s];
    const r = h.estado().r, [G, Dg, Ap] = LADOS_R[s];
    return { get g() { return r[G]; }, set g(v) { r[G] = v; }, get diag() { return r[Dg]; }, set diag(v) { r[Dg] = v; }, get apunt() { return r[Ap]; }, set apunt(v) { r[Ap] = v; } };
  };
  const rep = () => !!h.repetidor?.();
  const otro = (s) => ({ a: rep() ? 'R' : 'B', b: rep() ? 'R' : 'A', ra: 'A', rb: 'B' })[s];
  const nombre = (s) => ({ a: 'A', b: 'B', ra: 'R hacia A', rb: 'R hacia B' })[s];
  const fM = (s) => (h.fMHzLado ? h.fMHzLado(s) : h.fMHz());
  const opt = (v, t, sel) => `<option value="${esc(v)}" ${sel ? 'selected' : ''}>${esc(t)}</option>`;
  const leer = (t) => h.leerNumero(t);

  const modoDe = (d) => (!d ? 'ninguno' : d.origen === 'norma' ? 'norma' : 'archivo');
  const basica = () => !!h.basica?.();
  // Vista básica: «directiva típica» = diagrama de norma F.1245-3 con D/λ a partir de la ganancia
  const esDirectiva = (d) => d?.origen === 'norma' && d.norma === 'F.1245' && (d.params.fuenteDl || 'ganancia') === 'ganancia';
  const tipoBasico = (d) => (!d ? 'ninguno' : esDirectiva(d) ? 'directiva' : 'otro');
  const directiva = () => D.crearDiagramaNorma({ norma: 'F.1245', xpd: h.estado().xpd });

  // ---------- Formulario de cada lado ----------
  function htmlNorma(s, d) {
    const p = d.params, fGHz = fM(s) / 1000;
    const num = (campo, valor, etq, ancho = '7em', ph = '') => `<label class="lin-num" style="--ancho:${ancho}"><span>${etq}</span><input type="text" inputmode="decimal" data-campo="${campo}" value="${esc(valor ?? '')}" placeholder="${esc(ph)}"></label>`;
    let extra = '';
    if (d.norma === 'F.1245' || d.norma === 'F.699' || d.norma === 'ETSI') {
      extra += `<label class="lin-sel"><span>D/λ (tamaño eléctrico)</span><select data-campo="fuenteDl">${opt('ganancia', 'A partir de la ganancia (F.699-9 rec. 3)', p.fuenteDl === 'ganancia')}${opt('haz', 'A partir del ancho de haz (rec. 4)', p.fuenteDl === 'haz')}${opt('diametro', 'A partir del diámetro', p.fuenteDl === 'diametro')}</select></label>`;
      if (p.fuenteDl === 'haz') extra += num('haz', fe(p.haz, 2), 'Haz a −3 dB (°)');
      if (p.fuenteDl === 'diametro') extra += num('D', fe(p.D, 3), 'Diámetro (m)');
    }
    if (d.norma === 'ETSI') {
      const r = N.rangoEtsi(fGHz);
      const clases = r ? Object.keys(r.clases) : [];
      const actual = String(p.clase);
      const ops = clases.map((c) => opt(c, `Clase ${c}${r.clases[c].soloV ? ' (solo polarización V)' : ''}`, c === actual)).join('') + (clases.includes(actual) ? '' : opt(actual, `Clase ${actual} (no definida a esta frecuencia)`, true));
      extra += `<label class="lin-sel"><span>Clase (${r ? `${fe(r.fmin, 2)}–${fe(r.fmax, 2)} GHz` : 'sin clases a esta frecuencia'})</span><select data-campo="clase">${ops}</select></label>`;
    }
    if (d.norma.startsWith('F.1336')) {
      extra += `<label class="lin-sel"><span>Lóbulos laterales</span><select data-campo="tipo">${opt('medio', 'Medios (estudios estadísticos)', p.tipo !== 'pico')}${opt('pico', 'De pico (envolvente)', p.tipo === 'pico')}</select></label>`;
      if (d.norma === 'F.1336-sector') extra += num('phi3', fe(p.phi3, 1), 'Haz horizontal φ3 (°)', '8em', '65');
      if (d.norma !== 'F.1336-baja') extra += num('theta3', fe(p.theta3, 2), 'Haz vertical θ3 (°)', '8em', 'de la ganancia');
      if (d.norma !== 'F.1336-baja') extra += num('beta', fe(p.beta, 1), 'Inclinación eléctrica (°)', '9em', '0');
      if (d.norma !== 'F.1336-baja') extra += `<label class="interruptor dia-chk"><input type="checkbox" data-campo="mejorada" ${p.mejorada ? 'checked' : ''}> Lóbulos laterales mejorados</label>`;
    }
    return `<div class="lin-datos dia-datos"><label class="lin-sel"><span>Diagrama de norma</span><select data-campo="norma">${N.NORMAS.map((n) => opt(n.id, n.nombre, n.id === d.norma)).join('')}</select></label>${extra}</div>`;
  }

  function htmlArchivo(s, d) {
    let info = '';
    if (d && d.origen === 'archivo') {
      const g = Number.isFinite(d.gmax) ? `${f(D.gananciaMaxima(d, fM(s), lado(s).g, h.pol()), 2)} dBi (del archivo)` : 'la de la tabla (el archivo no la trae)';
      const fr = d.banda ? `${fe(d.banda[0], 1)}–${fe(d.banda[1], 1)} MHz` : d.frecuencias.length > 1 ? `${d.frecuencias.length} frecuencias` : Number.isFinite(d.frecuencias[0].fMHz) ? `${fe(d.frecuencias[0].fMHz, 1)} MHz` : 'sin indicar';
      info = `<dl class="dia-info"><dt>Archivo</dt><dd>${esc(d.archivo || d.nombre)}</dd><dt>Formato</dt><dd>${esc(D.FORMATOS[d.formato] || d.formato)}</dd>` +
        `<dt>Antena</dt><dd>${esc([d.fabricante, d.modelo].filter(Boolean).join(' · ') || d.nombre || '—')}</dd><dt>Ganancia máxima</dt><dd>${g}</dd><dt>Frecuencia</dt><dd>${fr}</dd>` +
        (Number.isFinite(d.inclinacionElectrica) && d.inclinacionElectrica ? `<dt>Inclinación eléctrica</dt><dd>${fe(d.inclinacionElectrica, 1)}°</dd>` : '') + '</dl>';
    } else if (d && d.origen === 'fijo') {
      info = `<p class="nota">El diagrama${d.nombre ? ` «${esc(d.nombre)}»` : ''} de esta antena no viaja en los enlaces compartidos: se usa la ganancia hacia el otro extremo que calculó quien lo compartió (G = ${f(d.co, 2)} dBi; contrapolar ${f(d.x, 2)} dBi) en cualquier dirección. Carga el archivo para volver a calcularla.</p>`;
    }
    return `<div class="dia-archivo">${info}<label class="boton secundario dia-cargar"><input type="file" data-acc="archivo" accept=".msi,.pln,.ant,.adf,.txt,.csv,text/plain,text/csv" hidden>${d ? 'Cargar otro archivo…' : 'Cargar archivo…'}</label>` +
      '<small class="nota">MSI/Planet (.msi, .pln), Radio Mobile (.ant), NSMA (.adf) o CSV/TXT «ángulo;dB» (ver la guía, § 17).</small></div>';
  }

  function htmlApunt(s) {
    const ap = lado(s).apunt || { modo: 'auto' };
    const man = ap.modo === 'manual';
    return `<div class="dia-apunt"><span class="dia-etq">Apuntamiento</span><div class="lin-modo" role="radiogroup" aria-label="Apuntamiento de la antena ${nombre(s)}">` +
      `<label><input type="radio" name="dia-ap-${s}" value="auto" ${man ? '' : 'checked'}> Al otro extremo</label><label><input type="radio" name="dia-ap-${s}" value="manual" ${man ? 'checked' : ''}> A mano</label></div>` +
      (man ? `<div class="lin-datos"><label class="lin-num" style="--ancho:7em"><span>Acimut (°)</span><input type="text" inputmode="decimal" data-ap="az" value="${esc(fe(ap.az, 2))}"></label>` +
        `<label class="lin-num" style="--ancho:7em"><span>Elevación (°)</span><input type="text" inputmode="decimal" data-ap="el" value="${esc(fe(ap.el, 2))}"></label>` +
        '<button type="button" class="boton secundario" data-acc="apuntar">Apuntar al otro extremo</button></div>' : '') + '</div>';
  }

  function pintarLadoBasico(s) {
    const d = lado(s).diag, tipo = tipoBasico(d);
    const nombre = d ? (d.origen === 'fijo' ? 'ganancia recibida en el enlace' : d.nombre || d.archivo || 'diagrama') : '';
    const op = (v, t) => `<label><input type="radio" name="dia-tipo-${s}" value="${v}" ${tipo === v ? 'checked' : ''}> ${t}</label>`;
    $(`#dia-${s}`).innerHTML = `<div class="lin-cab"><h3>Antena ${s.toUpperCase()}</h3></div>` +
      `<div class="dia-basica-tipo"><span class="dia-etq">Tipo de antena</span><div class="lin-modo" role="radiogroup" aria-label="Tipo de la antena ${s.toUpperCase()}">` +
      op('ninguno', 'La misma ganancia en todas las direcciones') + op('directiva', 'Directiva típica (UIT-R F.1245-3)') +
      (tipo === 'otro' ? op('otro', `La de la vista completa: ${esc(nombre)}`) : '') + '</div></div>' +
      htmlApunt(s) +
      `<div class="dia-res" data-res="${s}"></div>` +
      `<div class="dia-polares" data-polares="${s}"></div>`;
  }

  function pintarLado(s) {
    if (basica()) { delete $(`#dia-${s}`).dataset.pidiendo; pintarLadoBasico(s); return; }
    const x = lado(s), d = x.diag;
    const cont = $(`#dia-${s}`);
    const modo = cont.dataset.pidiendo ? 'archivo' : modoDe(d);
    cont.innerHTML = `<div class="lin-cab"><h3>Antena ${nombre(s)}</h3>` +
      `<div class="lin-modo" role="radiogroup" aria-label="Diagrama de la antena ${nombre(s)}">` +
      ['ninguno', 'norma', 'archivo'].map((m) => `<label><input type="radio" name="dia-modo-${s}" value="${m}" ${modo === m ? 'checked' : ''}> ${{ ninguno: 'Sin diagrama', norma: 'De norma', archivo: 'De archivo' }[m]}</label>`).join('') + '</div></div>' +
      (modo === 'norma' ? htmlNorma(s, d) : modo === 'archivo' || cont.dataset.pidiendo ? htmlArchivo(s, d) : '') +
      htmlApunt(s) +
      `<div class="dia-res" data-res="${s}"></div>` +
      `<div class="dia-polares" data-polares="${s}"></div>`;
  }

  function pintar() {
    const ls = lados();
    for (const s of ['ra', 'rb']) { const c = $(`#dia-${s}`); if (c) { c.hidden = !ls.includes(s); if (c.hidden) c.innerHTML = ''; } }
    for (const s of ls) pintarLado(s);
    const e = h.estado();
    $('#dia-girada').checked = !!e.girada;
    $('#dia-haz').checked = !!e.verHaz;   // versión 1.5.6
    $('#dia-xpd').value = fe(e.xpd ?? N.XPD_DEFECTO, 1);
    pintarFuentes();
    actualizarSalidas();
  }

  // ---------- Resultados (tras cada recálculo) ----------
  function polar(pts, gmax, marca, tipo, tam = 150) {
    const c = tam / 2, R = c - 14, rel = (v) => Math.max(0, Math.min(1, (v - gmax + 40) / 40)) * R;
    const xy = (a, r) => (tipo === 'H' ? [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)] : [c + r * Math.cos(a * Math.PI / 180), c - r * Math.sin(a * Math.PI / 180)]);
    const camino = (i) => pts.map(([a, ...g], k) => `${k ? 'L' : 'M'}${xy(a, rel(g[i])).map((v) => v.toFixed(1)).join(' ')}`).join(' ') + ' Z';
    let s = `<svg viewBox="0 0 ${tam} ${tam}" class="dia-svg" role="img" aria-label="Corte ${tipo === 'H' ? 'horizontal' : 'vertical'} del diagrama">`;
    for (let k = 1; k <= 4; k++) s += `<circle cx="${c}" cy="${c}" r="${(R * k / 4).toFixed(1)}" class="dia-anillo"/>`;
    const [x0, y0] = xy(0, R), [x1, y1] = xy(180, R), [x2, y2] = xy(90, R), [x3, y3] = xy(-90, R);
    s += `<path d="M${x0} ${y0}L${x1} ${y1}M${x2} ${y2}L${x3} ${y3}" class="dia-eje"/>`;
    if (pts.some((p) => Number.isFinite(p[2]))) s += `<path d="${camino(1)}" class="dia-x"/>`;
    s += `<path d="${camino(0)}" class="dia-co"/>`;
    if (marca) { const [mx, my] = xy(marca.a, rel(marca.g)); s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4" class="dia-marca"/>`; }
    const t = tipo === 'H' ? ['0°', '90°', '180°', '−90°'] : ['0°', '+90°', '180°', '−90°'];
    const pos = tipo === 'H' ? [[c, 10], [tam - 2, c + 4], [c, tam - 3], [2, c + 4]] : [[tam - 2, c + 4], [c, 10], [2, c + 4], [c, tam - 3]];
    s += pos.map(([px, py], i) => `<text x="${px}" y="${py}" text-anchor="${px === c ? 'middle' : px > c ? 'end' : 'start'}" class="dia-txt">${t[i]}</text>`).join('');
    return s + '</svg>';
  }

  function polaresDe(s, tam) {
    const r = h.resultado(), x = r && r[s];
    if (!x || !x.diag || x.diag.origen === 'fijo') return '';
    const cd = D.cortesDibujo(x.diag, fM(s), lado(s).g, x.pol, 2, h.estado().xpd);
    const gmax = x.gmax;
    const mH = { a: x.dir.phi, g: x.g.co }, mV = { a: anguloVertical(x.dir.phi, x.dir.theta), g: x.g.co };
    return `<figure class="dia-fig"><figcaption>Horizontal (visto desde arriba)</figcaption>${polar(cd.H, gmax, Math.abs(x.dir.theta) < 45 ? mH : null, 'H', tam)}</figure>` +
      `<figure class="dia-fig"><figcaption>Vertical (de perfil)</figcaption>${polar(cd.V, gmax, Math.abs(x.dir.phi) < 45 || Math.abs(x.dir.phi) > 135 ? mV : null, 'V', tam)}</figure>`;
  }

  function actualizarSalidas() {
    const r = h.resultado(), e = h.estado();
    for (const s of lados()) {
      const cont = $(`[data-res="${s}"]`);
      const pol = $(`[data-polares="${s}"]`);
      if (!cont) continue;
      const x = r && r[s];
      if (!x) { cont.innerHTML = '<p class="nota">Esperando el perfil del terreno para la elevación de cada antena.</p>'; pol.innerHTML = ''; continue; }
      const o = otro(s);
      if (basica()) {
        cont.innerHTML = `<dl class="dia-tabla">` +
          `<dt>Hacia ${o}</dt><dd>rumbo ${f(x.haciaAz, 1)}° · elevación ${f(x.haciaEl, 2)}°</dd>` +
          `<dt>Apunta a</dt><dd>acimut ${f(x.apunt.az, 1)}° · elevación ${f(x.apunt.el, 2)}°</dd>` +
          `<dt>Desorientación</dt><dd>${f(x.dir.psi, 2)}° fuera del eje</dd>` +
          `<dt>Ganancia</dt><dd>máxima ${f(x.gmax, 2)} dBi · hacia ${o} <b>${f(x.g.co, 2)} dBi</b></dd>` +
          `<dt>Pérdida por desorientación</dt><dd><b>${f(x.Ldes, 2)} dB</b></dd></dl>`;
        pol.innerHTML = x.diag && x.diag.origen !== 'fijo' ? `${polaresDe(s, 150)}<button type="button" class="boton secundario dia-ampliar" data-acc="ampliar" data-lado="${s}">Ampliar</button>` : '';
        continue;
      }
      cont.innerHTML = `<dl class="dia-tabla">` +
        `<dt>Hacia ${o}</dt><dd>rumbo ${f(x.haciaAz, 2)}° · elevación ${f(x.haciaEl, 3)}°</dd>` +
        `<dt>Apunta a</dt><dd>acimut ${f(x.apunt.az, 2)}° · elevación ${f(x.apunt.el, 3)}°</dd>` +
        `<dt>Fuera del eje</dt><dd>ψ = ${f(x.dir.psi, 3)}°${x.diag ? ` (φ′ = ${f(x.dir.phi, 2)}°, θ′ = ${f(x.dir.theta, 2)}°)` : ''}</dd>` +
        `<dt>Ganancia máxima</dt><dd>${f(x.gmax, 2)} dBi</dd>` +
        `<dt>Ganancia hacia ${o}</dt><dd><b>${f(x.g.co, 2)} dBi</b>${x.diag ? ` · contrapolar ${f(x.g.x, 2)} dBi` : ''}</dd>` +
        `<dt>Desapuntamiento</dt><dd>L = ${f(x.Ldes, 2)} dB</dd></dl>`;
      pol.innerHTML = x.diag && x.diag.origen !== 'fijo' ? `${polaresDe(s, 150)}<button type="button" class="boton secundario dia-ampliar" data-acc="ampliar" data-lado="${s}">Ampliar</button>` : '';
    }
    $('#dia-pol').innerHTML = basica()
      ? (r && e.girada ? `Antena B girada 90°: pérdida por polarización cruzada <b>${f(r.lpol, 2)} dB</b>.` : 'Las dos antenas tienen la misma polarización.')
      : r && r.activo
      ? (e.girada ? `B girada 90°: pérdida por polarización <b>${f(r.lpol, 2)} dB</b>${r.rep ? ' en el salto R → B' : ''} (UIT-R F.699-9, rec. 7.1).` : Math.abs(r.lpol) >= 0.005 ? `Acoplamiento contrapolar entre las antenas: ${f(-r.lpol, 3)} dB (F.699-9, anexo 2, ec. 2).` : 'Misma polarización en las dos antenas.')
      : 'Misma polarización en las dos antenas.';
    $('#dia-avisos').innerHTML = (r?.avisos || []).map(esc).join('<br>');
    const res = lados().map((s) => { const d = lado(s).diag; return d ? `${nombre(s)}: ${basica() && esDirectiva(d) ? 'directiva típica' : d.origen === 'norma' ? d.nombre : d.nombre || 'archivo'}` : null; }).filter(Boolean);
    if (basica()) for (const s of ['a', 'b']) if (lado(s).apunt?.modo === 'manual') res.push(`${s.toUpperCase()} orientada a mano`);
    if (e.girada) res.push('B girada 90°');
    $('#dia-resumen').textContent = res.length ? res.join(' · ') : 'Sin diagramas';
  }

  function pintarFuentes() {
    $('#dia-fuentes').innerHTML = '<ul>' + [
      'UIT-R F.1245-3 (01/2019): diagrama medio de antenas punto a punto, 1–86 GHz (por defecto).',
      'UIT-R F.699-9 (02/2026): diagrama de referencia (envolvente); rec. 3 y 4: D/λ desde la ganancia o el ancho de haz; rec. 7.1: polarización cruzada.',
      'UIT-R F.1336-5 (01/2019): antenas omnidireccionales, sectoriales y de baja ganancia.',
      'ETSI EN 302 217-4 V2.2.1 (2025-07): clases de antena (envolventes en dBi) y XPD mínima (27 dB en 3–57 GHz, categoría 1).',
      'Archivos: NSMA WG16.99.050 / TIA-804-B, formato MSI/Planet y formato .ant de Radio Mobile.',
      'Ganancia en una dirección cualquiera con dos cortes: Gil et al. (2001), IEEE Antennas Propag. Mag. 43(2), 132–137.',
      'Elevación hacia el otro extremo con la k de «Datos»: θ ≈ Δh/d − d/(2kR) (exacta en la esfera de radio kR).',
    ].map((t) => `<li>${esc(t)}</li>`).join('') + '</ul>';
  }

  // ---------- Eventos ----------
  const cambiar = (fn, repintar = false) => { fn(); h.recalcular(); if (repintar) pintar(); };

  async function leerArchivo(s, file) {
    if (file.size > MAX_BYTES) { h.toast('El archivo es demasiado grande (máximo 2 MB).'); return; }
    const buf = await file.arrayBuffer();
    let texto;
    try { texto = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { texto = new TextDecoder('windows-1252').decode(buf); }
    try {
      const d = D.leerDiagrama(texto, file.name);
      D.cortesParaFrecuencia(d, fM(s), h.pol());      // comprueba que tiene cortes utilizables
      cambiar(() => { lado(s).diag = d; if (Number.isFinite(d.gmax)) lado(s).g = Math.round(D.gananciaMaxima(d, fM(s), lado(s).g, h.pol()) * 100) / 100; }, true);
      h.contar('diagrama-cargado', `Diagrama de radiación cargado (${d.formato})`);
      h.toast(`Diagrama de la antena ${nombre(s)} cargado: ${d.nombre || file.name}.`);
    } catch (err) {
      h.toast(`No se ha podido leer el archivo: ${err.message}`);
    }
  }

  panel.addEventListener('change', (ev) => {
    const t = ev.target, cont = t.closest('.dia-lado');
    if (t.id === 'dia-girada') { cambiar(() => { h.estado().girada = t.checked; }); if (t.checked) h.contar('antena-girada', 'Antena B girada 90° (polarización cruzada)'); return; }
    if (!cont) return;
    const s = cont.dataset.lado;
    // Vista básica (1.5.4): tipo de antena
    if (t.name === `dia-tipo-${s}`) {
      if (t.value === 'ninguno') cambiar(() => { lado(s).diag = null; }, true);
      if (t.value === 'directiva') { cambiar(() => { lado(s).diag = directiva(); }, true); h.contar('diagrama-generico', 'Diagrama genérico de norma'); }
      return;
    }
    if (t.name === `dia-modo-${s}`) {
      if (t.value === 'ninguno') { delete cont.dataset.pidiendo; cambiar(() => { lado(s).diag = null; }, true); return; }
      if (t.value === 'norma') {
        delete cont.dataset.pidiendo;
        cambiar(() => { lado(s).diag = D.crearDiagramaNorma({ norma: 'F.1245', xpd: h.estado().xpd }); }, true);
        h.contar('diagrama-generico', 'Diagrama genérico de norma');
        return;
      }
      cont.dataset.pidiendo = '1';       // «De archivo»: se muestra el botón hasta que se cargue uno
      if (lado(s).diag?.origen === 'norma') { lado(s).diag = null; h.recalcular(); }
      pintarLado(s); actualizarSalidas();
      $('input[data-acc="archivo"]', cont)?.click();
      return;
    }
    if (t.dataset.acc === 'archivo') { if (t.files?.[0]) leerArchivo(s, t.files[0]); return; }
    if (t.name === `dia-ap-${s}`) {
      // Vista básica: sin diagrama la desorientación no cambia la ganancia → se pasa a «directiva típica»
      const ponerDirectiva = basica() && t.value === 'manual' && !lado(s).diag;
      cambiar(() => {
        const r = h.resultado()?.[s];
        lado(s).apunt = t.value === 'manual' ? { modo: 'manual', az: r ? +r.haciaAz.toFixed(2) : 0, el: r ? +r.haciaEl.toFixed(3) : 0 } : { modo: 'auto' };
        if (ponerDirectiva) lado(s).diag = directiva();
      }, true);
      if (ponerDirectiva) h.toast(`Antena ${nombre(s)}: directiva típica (UIT-R F.1245-3), para que se vea la pérdida por desorientación.`);
      if (t.value === 'manual') h.contar('apuntamiento-manual', 'Apuntamiento de la antena a mano');
      return;
    }
    const d = lado(s).diag;
    if (t.tagName === 'SELECT' && d?.origen === 'norma') {
      const c = t.dataset.campo;
      cambiar(() => {
        if (c === 'norma') { lado(s).diag = D.crearDiagramaNorma({ norma: t.value, xpd: h.estado().xpd }); return; }
        d.params[c] = c === 'clase' && /^\d$/.test(t.value) ? +t.value : t.value;
        d.nombre = D.crearDiagramaNorma({ norma: d.norma, ...d.params }).nombre;
      }, true);
      return;
    }
    if (t.type === 'checkbox' && t.dataset.campo === 'mejorada' && d?.origen === 'norma') cambiar(() => { d.params.mejorada = t.checked; });
  });

  panel.addEventListener('input', (ev) => {
    const t = ev.target, cont = t.closest('.dia-lado');
    if (t.id === 'dia-xpd') {
      const v = leer(t.value), malo = !(Number.isFinite(v) && v >= 0 && v <= 60);
      t.classList.toggle('invalido', malo);
      if (!malo) cambiar(() => { h.estado().xpd = v; for (const s of lados()) if (lado(s).diag?.origen === 'norma') lado(s).diag.xpd = v; });
      return;
    }
    if (!cont || t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'radio' || t.type === 'file') return;
    const s = cont.dataset.lado;
    if (t.dataset.ap) {
      const v = leer(t.value), ok = Number.isFinite(v) && (t.dataset.ap === 'az' ? true : v >= -90 && v <= 90);
      t.classList.toggle('invalido', !ok);
      if (ok) cambiar(() => { const ap = lado(s).apunt; ap[t.dataset.ap] = t.dataset.ap === 'az' ? ((v % 360) + 360) % 360 : v; });
      return;
    }
    const d = lado(s).diag, c = t.dataset.campo;
    if (d?.origen !== 'norma' || !c) return;
    const vacio = t.value.trim() === '', v = leer(t.value);
    const lim = { haz: [0.1, 180], D: [0.05, 20], phi3: [1, 360], theta3: [0.5, 90], beta: [-30, 30] }[c];
    const ok = vacio ? c !== 'haz' && c !== 'D' : Number.isFinite(v) && v >= lim[0] && v <= lim[1];
    t.classList.toggle('invalido', !ok);
    if (ok) cambiar(() => { d.params[c] = vacio ? (c === 'beta' ? 0 : null) : v; });
  });

  panel.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-acc]');
    if (!b) return;
    const s = b.closest('.dia-lado')?.dataset.lado || b.dataset.lado;
    if (b.dataset.acc === 'apuntar') {
      const r = h.resultado()?.[s];
      if (r) cambiar(() => { lado(s).apunt = { modo: 'manual', az: +r.haciaAz.toFixed(2), el: +r.haciaEl.toFixed(3) }; }, true);
    } else if (b.dataset.acc === 'ampliar') {
      $('#hoja-dia-tit').textContent = `Diagrama de radiación de la antena ${nombre(s)}`;
      $('#dia-grande').innerHTML = polaresDe(s, 320);
      $('#hoja-dia').hidden = false;
      h.contar('diagrama-ampliado', 'Diagrama de radiación ampliado');
    }
  });
  $('#hoja-dia').addEventListener('click', (ev) => { if (ev.target.id === 'hoja-dia' || ev.target.closest('.cerrar-hoja')) $('#hoja-dia').hidden = true; });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('#hoja-dia').hidden) $('#hoja-dia').hidden = true; });

  return {
    pintar,
    alRecalcular() { actualizarSalidas(); },
  };
}
