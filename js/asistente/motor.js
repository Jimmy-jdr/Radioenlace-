/* Radioenlace PtP — © 2026 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-ND 4.0: https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es */
// =====================================================================
// asistente/motor.js — Motor de búsqueda de los asistentes (Radiolín;
// el mismo archivo servirá para Cotitas en Cotas3D). Común a todas las
// apps: lo propio de cada una (nombre, base, sinónimos, umbrales…) va
// en su archivo de configuración (js/radiolin.config.js).
//
// · Sin IA externa, sin servidor y sin DOM: busca en la base de
//   conocimiento de la app (preguntas, glosario, avisos y apartados del
//   manual), que se carga una vez del mismo origen (cargarBase).
// · Privacidad: buscar() y explicarAviso() son funciones puras y
//   síncronas; el texto de la pregunta no sale del dispositivo.
// · Nunca inventa: si no hay una respuesta clara, devuelve
//   «sin-respuesta» con, como mucho, tres apartados del manual.
//
// Búsqueda: BM25F por campos (pregunta, otras formas, término en inglés,
// categoría, respuesta), normalización del español (sin tildes, letras
// griegas, subíndices, «P.530» → «p530»), raíces ligeras, sinónimos,
// tolerancia a erratas (Levenshtein 1 o 2), coincidencia de frase y
// umbrales de confianza por cobertura de la pregunta.
// =====================================================================

// ------------------------------------------------------------ Texto
const GRIEGAS = { 'ψ': 'psi', 'ν': 'nu', 'λ': 'lambda', 'α': 'alfa', 'β': 'beta', 'θ': 'theta', 'φ': 'phi', 'ϕ': 'phi',
  'γ': 'gamma', 'η': 'eta', 'π': 'pi', 'δ': 'delta', 'σ': 'sigma', 'μ': 'micro', 'µ': 'micro', 'ε': 'epsilon',
  'ω': 'omega', 'τ': 'tau', 'ρ': 'rho', 'κ': 'kappa', 'χ': 'chi', 'ξ': 'xi' };

/** Texto en minúsculas, sin tildes, con griegas en letras y «P.530» → «p530». */
export function normalizar(s) {
  let t = String(s ?? '').normalize('NFKC').toLowerCase();
  t = t.replace(/[Ͱ-Ͽµ]/g, (c) => ` ${GRIEGAS[c] ?? ''} `);
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  t = t.replace(/\b([a-z])\.\s?(\d)/g, '$1$2');            // P.530, F.1245, G.826
  return t.replace(/[^a-z0-9]+/g, ' ').trim();
}

const VACIAS_ES = new Set(('a al algo algun alguna alguno ante como con contra cual cuales cuando de del desde donde '
  + 'e el ella en entre era es esa ese eso esta estan estar este esto estos estas ha han hay he la las le les lo los '
  + 'me mi mis muy nos o os para pero por porque que se ser si sin sobre su sus te ti tu tus u un una unas uno unos '
  + 'y ya yo usted ustedes mio mia cosa cosas quiero queria quisiera puedo puede pueden podria '
  + 'explicame dime saber sabe favor hola gracias cual cuanto cuanta cuantos cuantas debo deberia '
  + 'otra otro otras otros mas menos tambien asi aqui ahi alli').split(' '));
// Palabras débiles: se ignoran salvo que la pregunta no tenga otras («¿para qué sirve?»)
const DEBILES_ES = new Set(('hacer hago hace significa significan sirve sirven decir dice quiere tengo tiene tienen '
  + 'sale salen pasa pasan veo ver explica bien mal esto eso').split(' '));

/** Raíz ligera del español: plural, vocal final y como mucho 6 letras. */
export function raiz(w) {
  if (w.length <= 3 || /^\d/.test(w)) return w;
  if (w.endsWith('ces') && w.length > 5) w = `${w.slice(0, -3)}z`;
  else if (/[lnrdzj]es$/.test(w) && w.length > 5) w = w.slice(0, -2);
  else if (w.endsWith('s') && w.length > 4) w = w.slice(0, -1);
  if (w.length > 4 && /[aeo]$/.test(w)) w = w.slice(0, -1);
  return w.slice(0, 6);
}

/** Distancia de Levenshtein con corte: devuelve max + 1 si la supera. */
export function distancia(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let minFila = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < minFila) minFila = cur[j];
    }
    if (minFila > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// ------------------------------------------------------------ Carga (único acceso a la red: la base, del mismo origen)
/** Descarga la base de conocimiento de la app (JSON del mismo origen; el service worker la guarda). */
export async function cargarBase(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo cargar la base de conocimiento (${r.status})`);
  return r.json();
}

// ------------------------------------------------------------ Motor
const UMBRALES = { respuesta: 0.7, sugerencia: 0.5, empate: 0.85, minimo: 1.5, manual: 0.5, avisos: 0.5, pestana: 1.2 };
const PESOS = { p: 3, otras: 2.5, en: 1.2, cat: 0.5, r: 1 };
const PESOS_MANUAL = { p: 3, r: 1 };
const K1 = 1.2, B = 0.75;

/**
 * Crea un motor sobre una base ya cargada.
 * @param {object} kb   base de conocimiento ({ entradas, mensajes, manual })
 * @param {object} cfg  configuración de la app (vacias, sinonimos, umbrales, pesos, manualSoloCompleta)
 */
export function crearMotor(kb, cfg = {}) {
  const U = { ...UMBRALES, ...(cfg.umbrales ?? {}) };
  const vacias = VACIAS_ES;
  const debiles = new Set([...DEBILES_ES, ...(cfg.vacias ?? []).map(normalizar)]);
  const sinonimos = new Map();       // raíz de la palabra → palabras que se añaden a la búsqueda
  for (const [k, v] of Object.entries(cfg.sinonimos ?? {})) for (const w of normalizar(k).split(' ')) sinonimos.set(raiz(w), normalizar(v));
  const soloCompleta = new Set(cfg.manualSoloCompleta ?? []);
  const entradas = (kb.entradas ?? []).filter((e) => e.t !== 'aviso' || e.patron);
  const avisos = entradas.filter((e) => e.patron).map((e) => ({ e, rx: new RegExp(e.patron) }));
  const apartados = kb.manual?.apartados ?? [];

  function palabras(s) {
    const ws = normalizar(s).split(' ').filter((w) => w && !vacias.has(w));
    const fuertes = ws.filter((w) => !debiles.has(w));
    return fuertes.length ? fuertes : ws;
  }
  const frase = (s) => palabras(s).map(raiz).join(' ');
  // Frases con las que una entrada coincide «exactamente»: la pregunta o término (también sin el
  // paréntesis y el contenido del paréntesis), las otras formas de preguntarlo y el término en inglés
  function frasesDe(d) {
    const p = d.p ?? '', titulo = new Set(), otras = new Set();
    const partes = d.t === 'glosario' ? [p.replace(/\s*\([^)]*\)/g, ''), ...[...p.matchAll(/\(([^)]*)\)/g)].flatMap((m) => m[1].split(','))] : [];
    for (const x of [p, ...partes]) {
      const f = frase(x); if (f) titulo.add(f);
    }
    for (const x of [...(d.otras ?? []), ...(d.en ? d.en.split(',') : [])]) { const f = frase(x); if (f && !titulo.has(f)) otras.add(f); }
    return { completo: normalizar(p), titulo, otras };
  }

  // Índice BM25F de un conjunto de documentos con campos de texto
  function indexar(docs, campos) {
    const df = new Map(), largos = {}, vocab = new Map();   // vocab: palabra normalizada → raíz
    for (const c of Object.keys(campos)) largos[c] = 0;
    const idx = docs.map((d) => {
      const tf = {}, len = {}, vistos = new Set();
      for (const [c, txt] of Object.entries(campos)) {
        const ws = [].concat(d[txt] ?? []).flatMap((x) => palabras(x));
        for (const w of ws) if (!/^\d/.test(w) && w.length > 3) vocab.set(w, raiz(w));
        const rs = ws.map(raiz);
        len[c] = rs.length; largos[c] += rs.length;
        const m = new Map();
        for (const r of rs) { m.set(r, (m.get(r) ?? 0) + 1); vistos.add(r); }
        tf[c] = m;
      }
      for (const r of vistos) df.set(r, (df.get(r) ?? 0) + 1);
      return { d, tf, len, frases: frasesDe(d) };
    });
    const N = docs.length;
    for (const c of Object.keys(largos)) largos[c] = largos[c] / Math.max(N, 1) || 1;
    const idf = (r) => Math.log(1 + (N - (df.get(r) ?? 0) + 0.5) / ((df.get(r) ?? 0) + 0.5));
    return { idx, df, idf, largos, vocab, pesos: campos };
  }

  const IE = indexar(entradas, { p: 'p', otras: 'otras', en: 'en', cat: 'cat', r: 'r' });
  const pesosE = { ...PESOS, ...(cfg.pesos ?? {}) };
  const IM = indexar(apartados.map((a) => ({ ...a, p: a.titulo, r: a.texto })), { p: 'p', r: 'r' });

  // Términos de la pregunta: raíces con su peso (1 propias, 0,8 corregidas, 0,6 sinónimos)
  // Conceptos de la pregunta: cada palabra con sus alternativas (raíz propia 1; corregida 0,8; sinónimos 0,6)
  function terminos(texto, I) {
    const conceptos = new Map(), desconocidos = [], orden = [];
    for (const w of palabras(texto)) {
      let r = raiz(w), peso = 1;
      if (!I.df.has(r)) {
        const c = corregir(w, I);
        if (c) { r = c; peso = 0.8; } else desconocidos.push(w);
      }
      orden.push(r);
      if (conceptos.has(r)) continue;
      const alts = new Map([[r, peso]]);
      const s = sinonimos.get(raiz(w));
      if (s) for (const w2 of s.split(' ')) if (w2 && !vacias.has(w2) && !alts.has(raiz(w2))) alts.set(raiz(w2), 0.6);
      conceptos.set(r, alts);
    }
    return { conceptos: [...conceptos.values()], desconocidos, frase: orden.join(' ') };
  }

  // Errata: la palabra del vocabulario más cercana (1 cambio desde 5 letras, 2 desde 8)
  function corregir(w, I) {
    if (w.length < 5 || /^\d/.test(w)) return null;
    const max = w.length >= 8 ? 2 : 1;
    let mejor = null, dm = max + 1;
    for (const [v, rv] of I.vocab) {
      if (Math.abs(v.length - w.length) > max) continue;
      const dd = distancia(w, v, max);
      if (dd < dm || (dd === dm && dd <= max && (I.df.get(rv) ?? 0) > (I.df.get(mejor) ?? 0))) { dm = dd; mejor = rv; }
    }
    return dm <= max ? mejor : null;
  }

  // BM25F: por cada concepto cuenta su mejor alternativa; la cobertura es la parte (en idf) de los
  // conceptos de la pregunta que aparece en el documento
  function puntuar(I, pesos, q) {
    const pesoConcepto = q.conceptos.map((alts) => Math.max(...[...alts].map(([r, p]) => I.idf(r) * p)));
    const total = pesoConcepto.reduce((a, b) => a + b, 0);
    return I.idx.map((x) => {
      let s = 0, cubierto = 0;
      q.conceptos.forEach((alts, k) => {
        let mejor = 0;
        for (const [r, p] of alts) {
          let tfp = 0;
          for (const c of Object.keys(pesos)) {
            const f = x.tf[c]?.get(r);
            if (f) tfp += pesos[c] * f / (1 - B + B * (x.len[c] / I.largos[c]));
          }
          if (tfp > 0) mejor = Math.max(mejor, I.idf(r) * p * tfp / (K1 + tfp));
        }
        if (mejor > 0) { s += mejor; cubierto += pesoConcepto[k]; }
      });
      return { x, s, cobertura: total > 0 ? Math.min(1, cubierto / total) : 0 };
    });
  }

  // Visibilidad según el contexto (vista y modo ejercicio)
  const vista = (ctx) => (ctx?.vista === 'basica' ? 'basica' : 'completa');
  function visible(e, ctx) {
    if (ctx?.ejercicio && e.ej === false) return 'no';
    if (e.nivel === 'básica' && vista(ctx) !== 'basica') return 'no';
    if (e.nivel === 'completa' && vista(ctx) === 'basica') return 'completa';
    return 'si';
  }
  const apartadoVisible = (a, ctx) => !(ctx?.ejercicio && a.ejemplo) && !(vista(ctx) === 'basica' && soloCompleta.has(a.id));

  function resultado(e, ctx, extra = {}) { return { entrada: e, vistaCompleta: visible(e, ctx) === 'completa', ...extra }; }
  const resumenApartado = (a) => ({ id: a.id, num: a.num, titulo: a.titulo, pagina: a.pagina });

  function manualCercano(texto, ctx, n = 3) {
    const q = terminos(texto, IM);
    return puntuar(IM, PESOS_MANUAL, q)
      .filter((r) => r.s > 0 && r.cobertura >= U.manual && apartadoVisible(r.x.d, ctx))
      .sort((a, b) => b.s - a.s).slice(0, n).map((r) => resumenApartado(r.x.d));
  }

  /**
   * Busca la respuesta a una pregunta.
   * @param {string} texto  la pregunta tal como la escribe el usuario
   * @param {{vista?: 'basica'|'completa', ejercicio?: boolean, destinos?: Set<string>}} ctx
   *        destinos: id de lo que hay en la pestaña activa (contexto.js); sus respuestas pesan algo más
   * @returns {{tipo: 'respuesta'|'sugerencias'|'sin-respuesta', resultados: object[], manual: object[]}}
   */
  function buscar(texto, ctx = {}) {
    if (!palabras(texto).length) return { tipo: 'sin-respuesta', resultados: [], manual: [] };
    // Un aviso de la app pegado tal cual: se explica directamente
    const av = explicarAviso(texto, ctx);
    if (av) {
      return { tipo: 'respuesta', resultados: [{ ...av, confianza: 1 }], manual: [] };
    }
    const q = terminos(texto, IE);
    const completo = normalizar(texto);
    const qs = new Set(q.frase.split(' '));
    let lista = puntuar(IE, pesosE, q).map((r) => {
      const v = visible(r.x.d, ctx), F = r.x.frases;
      // 3: la pregunta exacta; 2: el término o el título; 1: otra forma de preguntarlo o el término en inglés
      const exacta = F.completo === completo ? 3 : F.titulo.has(q.frase) ? 2 : F.otras.has(q.frase) ? 1 : 0;
      // El término o título está entero en la pregunta («sensibilidad del receptor» → Sensibilidad)
      let dentro = 0;
      for (const f of F.titulo) {
        const rs = f.split(' ');
        if (rs.every((x) => qs.has(x))) dentro = Math.max(dentro, rs.length / qs.size);
      }
      // Contexto: se prefieren las respuestas que llevan a la pestaña en la que está el usuario
      const aqui = ctx.destinos?.has?.(r.x.d.ir?.id) ? U.pestana : 1;
      const s = r.s * (exacta ? 1 + exacta : 1) * (1 + 0.5 * Math.min(1, dentro)) * (r.x.d.t === 'aviso' ? U.avisos : 1) * aqui;
      return { ...r, v, exacta, s };
    }).filter((r) => r.v !== 'no' && r.s > 0)
      .sort((a, b) => b.exacta - a.exacta || b.s - a.s || a.x.d.n - b.x.d.n);

    // Una entrada solo de la vista completa, en la vista básica, solo si se pregunta por ella
    // (un aviso solo se da como respuesta si se pregunta por él con sus palabras o se pega su texto)
    const fuerte = (r) => r.exacta > 0 || (r.x.d.t !== 'aviso' && r.cobertura >= U.respuesta && r.s >= U.minimo);
    lista = lista.filter((r, i) => r.v === 'si' || (i === 0 && fuerte(r)));

    const [a, b] = lista;
    const empata = b && !(a.exacta > b.exacta) && b.s >= U.empate * a.s && b.cobertura >= a.cobertura;
    if (a && fuerte(a) && !empata) {
      return { tipo: 'respuesta', resultados: [resultado(a.x.d, ctx, { confianza: a.exacta ? 1 : a.cobertura })], manual: [] };
    }
    const cerca = lista.filter((r) => r.v === 'si' && r.cobertura >= U.sugerencia && r.s >= U.minimo / 2).slice(0, 3);
    if (cerca.length) return { tipo: 'sugerencias', resultados: cerca.map((r) => resultado(r.x.d, ctx, { confianza: r.cobertura })), manual: [] };
    return { tipo: 'sin-respuesta', resultados: [], manual: manualCercano(texto, ctx) };
  }

  /** Explica un aviso o error de la app a partir de su texto (patrones de la hoja). */
  function explicarAviso(texto, ctx = {}) {
    const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    const m = avisos.find(({ e, rx }) => rx.test(t) && !(ctx?.ejercicio && e.ej === false));
    return m ? resultado(m.e, ctx) : null;
  }

  return {
    buscar,
    explicarAviso,
    manualCercano,
    entrada: (n) => entradas.find((e) => e.n === n) ?? null,
    mensaje: (clave) => kb.mensajes?.[clave] ?? null,
    apartado: (id) => apartados.find((a) => a.id === id) ?? null,
    get total() { return entradas.length; },
    _frase: frase,
  };
}
