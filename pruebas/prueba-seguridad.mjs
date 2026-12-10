// Pruebas de seguridad (versión 1.8.2): node pruebas/prueba-seguridad.mjs   (añade --listar para ver lo que falta revisar)
// 1. HTML generado: en cada innerHTML, outerHTML e insertAdjacentHTML de js/, cada valor que se intercala (${…}) o es
//    seguro por su forma (esc(…), un número con formato, un literal) o está revisado a mano en html-revisado.json,
//    con el motivo. Si se añade o cambia una línea así, la prueba falla hasta revisarla (y la lista no guarda restos).
// 2. Nada de eval, new Function, temporizadores con texto, document.write ni enlaces «javascript:».
// 3. index.html: política de seguridad de contenidos (CSP) en la cabecera, sin scripts en línea, sin manejadores
//    on…= y sin scripts de otros sitios; los enlaces que abren otra pestaña llevan rel="noopener".
// 4. contador.js (GoatCounter sin código ajeno): la petición que forma y cuándo no cuenta.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { urlConteo, enviar, esLocal, DESTINO } from '../js/contador.js';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, mal = 0;
const comprobar = (nombre, cond, extra = '') => { if (cond) ok++; else mal++; console.log(`${cond ? 'OK   ' : 'FALLO'} ${nombre}${extra ? `  [${extra}]` : ''}`); };
const leer = (r) => readFileSync(join(APP, r), 'utf8');
const archivosJS = ['js', 'js/asistente'].flatMap((d) => readdirSync(join(APP, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));

// ---------------------------------------------------------------------
// Lector mínimo de JavaScript: cadenas, plantillas (con ${…} anidados), comentarios y expresiones regulares
// ---------------------------------------------------------------------
function cadena(s, i, q) { i++; while (s[i] !== q) { if (s[i] === '\\') i++; i++; } return i + 1; }
function regex(s, i) { i++; let clase = false; for (;;) { const c = s[i]; if (c === '\\') { i += 2; continue; } if (c === '[') clase = true; else if (c === ']') clase = false; else if (c === '/' && !clase) break; i++; } i++; while (/[a-z]/.test(s[i])) i++; return i; }
const ANTES_DE_REGEX = /[(,=:[!&|?{};+]/;
function plantilla(s, i) {
  const partes = []; i++;
  while (s[i] !== '`') {
    if (s[i] === '\\') { i += 2; continue; }
    if (s[i] === '$' && s[i + 1] === '{') {
      const a = i + 2; let d = 1, prev = '{'; i += 2;
      while (d) {
        const c = s[i];
        if (c === "'" || c === '"') { i = cadena(s, i, c); prev = 'a'; continue; }
        if (c === '`') { i = plantilla(s, i).fin; prev = 'a'; continue; }
        if (c === '/' && ANTES_DE_REGEX.test(prev)) { i = regex(s, i); prev = 'a'; continue; }
        if (c === '{') d++; else if (c === '}') d--;
        if (!/\s/.test(c)) prev = c;
        i++;
      }
      partes.push(s.slice(a, i - 1));
      continue;
    }
    i++;
  }
  return { fin: i + 1, partes };
}
function expresion(s, i, asign) {
  const ini = i, pila = asign ? [] : ['(']; let prev = '=';
  while (i < s.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') { i = s.indexOf('\n', i); continue; }
    if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 2; continue; }
    if (c === "'" || c === '"') { i = cadena(s, i, c); prev = 'a'; continue; }
    if (c === '`') { i = plantilla(s, i).fin; prev = 'a'; continue; }
    if (c === '/' && ANTES_DE_REGEX.test(prev)) { i = regex(s, i); prev = 'a'; continue; }
    if ('([{'.includes(c)) pila.push(c);
    else if (')]}'.includes(c)) { pila.pop(); if (!asign && !pila.length) return { fin: i + 1, texto: s.slice(ini, i) }; }
    else if (!pila.length && (c === ';' || (c === '\n' && !/[+?:,(=&|]\s*$/.test(s.slice(ini, i)) && !/^\s*[.?:+]/.test(s.slice(i + 1))))) return { fin: i, texto: s.slice(ini, i) };
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return { fin: i, texto: s.slice(ini, i) };
}
function sumideros(src) {
  const out = [], re = /\.(innerHTML|outerHTML)\s*(\+?=)(?!=)|\.insertAdjacentHTML\s*\(/g; let m;
  while ((m = re.exec(src))) {
    const { fin, texto } = expresion(src, m.index + m[0].length, !!m[2]);
    out.push({ linea: src.slice(0, m.index).split('\n').length, texto });
    re.lastIndex = fin;
  }
  return out;
}
function interpolaciones(t) {
  const r = []; let i = 0;
  while (i < t.length) {
    const c = t[i];
    if (c === "'" || c === '"') { i = cadena(t, i, c); continue; }
    if (c === '`') { const p = plantilla(t, i); r.push(...p.partes); i = p.fin; continue; }
    i++;
  }
  return r;
}
// Seguro por su forma: esc(…), una función de formato numérico, un número o un literal sin comillas dentro
const FORMATOS = ['esc', 'f', 'fe', 'nn', 'pc', 'pct', 'pctDisp', 'sci', 'minutos', 'mb', 'textoTiempo', 'qrSVG'];
function cierraAlFinal(e) { let d = 0; for (let i = 0; i < e.length; i++) { const c = e[i]; if (c === "'" || c === '"' || c === '`') { i = cadena(e, i, c) - 1; continue; } if (c === '(') d++; else if (c === ')' && --d === 0) return i === e.length - 1; } return false; }
function seguroPorForma(e) {
  if (/^-?\d+(\.\d+)?$/.test(e)) return true;
  if (/^(['"])(?:(?!\1)[^\\`]|\\.)*\1$/.test(e)) return true;
  const m = /^([A-Za-z_]+)\(/.exec(e);
  if (m && FORMATOS.includes(m[1]) && cierraAlFinal(e)) return true;
  return /^[\w.?[\]]+\.map\(esc\)\.join\((['"])[^'"`$]*\1\)$/.test(e);
}
const norm = (e) => e.replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------
// 1. HTML generado
// ---------------------------------------------------------------------
const revisado = JSON.parse(leer('pruebas/html-revisado.json'));
const TIPOS = Object.keys(revisado.tipos);
const claves = new Map(revisado.lista.map((x) => [`${x.archivo} | ${x.expr}`, x]));
let nSum = 0, nInt = 0, nForma = 0; const faltan = [], usados = new Set();
for (const a of archivosJS) {
  for (const s of sumideros(leer(a))) {
    nSum++;
    const ex = /`/.test(s.texto) ? interpolaciones(s.texto) : [s.texto];
    for (const e0 of ex) {
      const e = norm(e0); nInt++;
      if (seguroPorForma(e)) { nForma++; continue; }
      const k = `${a} | ${e}`;
      if (claves.has(k)) usados.add(k); else faltan.push(`${a}:${s.linea} | ${e}`);
    }
  }
}
comprobar(`Lector: encuentra los ${nSum} puntos donde se genera HTML (al menos 90) y sus ${nInt} valores intercalados`, nSum >= 90 && nInt >= 300, `${nSum} · ${nInt}`);
comprobar(`Cada valor intercalado es seguro por su forma (${nForma}) o está revisado en html-revisado.json (${usados.size})`, !faltan.length, faltan.slice(0, 4).join(' ‖ '));
const sobran = [...claves.keys()].filter((k) => !usados.has(k));
comprobar('html-revisado.json no guarda revisiones de líneas que ya no existen', !sobran.length, sobran.slice(0, 3).join(' ‖ '));
comprobar('Cada revisión tiene uno de los tipos explicados en la lista', revisado.lista.every((x) => TIPOS.includes(x.tipo)), revisado.lista.filter((x) => !TIPOS.includes(x.tipo)).map((x) => x.expr).slice(0, 3).join(' ‖ '));
if (process.argv.includes('--listar')) for (const x of faltan) console.log('  por revisar:', x);

// Correcciones de la 1.8.2: el nombre de un diagrama (cabecera o nombre del archivo) se escapa al llegar al HTML
const EXP = leer('js/explicacion.js'), COB = leer('js/cobertura-ui.js'), BUS = leer('js/busqueda-r-ui.js');
comprobar('Pasos del cálculo: el nombre y el archivo del diagrama se escapan (explicacion.js)', /archivo \$\{esc\(d\.archivo \|\| d\.nombre\)\}/.test(EXP) && /d\.origen === 'norma' \? esc\(d\.nombre\)/.test(EXP));
comprobar('Cobertura: el nombre del diagrama de cada antena se escapa (textoAntenas en cobertura-ui.js)', /\$\{textoAntenas\(p\.antenas\)\}/.test(COB) && /const nom = \(d\) => esc\(/.test(COB));
comprobar('Búsqueda de R: los avisos del relieve se escapan', /r\.avisos\.map\(esc\)\.join\(' '\)/.test(BUS));

// ---------------------------------------------------------------------
// 2. Código que se ejecuta a partir de texto
// ---------------------------------------------------------------------
const PELIGROSOS = [[/\beval\s*\(/, 'eval'], [/\bnew\s+Function\s*\(/, 'new Function'], [/\bset(Timeout|Interval)\s*\(\s*['"`]/, 'temporizador con texto'],
  [/\bdocument\.write(ln)?\s*\(/, 'document.write'], [/javascript:/i, 'javascript:']];
const hallados = [];
for (const a of [...archivosJS, 'sw.js', 'index.html']) {
  const t = leer(a).replace(/\/\/.*$/gm, '');
  for (const [re, n] of PELIGROSOS) if (re.test(t)) hallados.push(`${a}: ${n}`);
}
comprobar('Ni eval, ni new Function, ni temporizadores con texto, ni document.write, ni «javascript:»', !hallados.length, hallados.join(', '));

// ---------------------------------------------------------------------
// 3. index.html
// ---------------------------------------------------------------------
const HTML = leer('index.html');
const cab = HTML.slice(HTML.indexOf('<head>'), HTML.indexOf('</head>'));
const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(cab)?.[1] || '';
const dir = Object.fromEntries(csp.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k, v]));
const ESPERADA = {
  'default-src': ["'self'"], 'script-src': ["'self'"], 'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:', 'https://www.ign.es', 'https://tile.openstreetmap.org', 'https://radioenlace.goatcounter.com'],
  'connect-src': ["'self'", 'https://servicios.idee.es', 'https://wcs-mds.idee.es', 'https://api.open-meteo.com'], 'worker-src': ["'self'"], 'font-src': ["'self'"],
  'manifest-src': ["'self'"], 'object-src': ["'none'"], 'base-uri': ["'self'"], 'form-action': ["'none'"], 'frame-src': ["'none'"],
};
comprobar('CSP en la cabecera, antes de cualquier script o estilo', csp && cab.indexOf('Content-Security-Policy') < Math.min(...['<script', '<link rel="stylesheet"'].map((t) => cab.indexOf(t)).filter((i) => i >= 0)));
comprobar('CSP con las directivas y orígenes previstos (ni más ni menos)', JSON.stringify(Object.keys(dir).sort()) === JSON.stringify(Object.keys(ESPERADA).sort())
  && Object.entries(ESPERADA).every(([k, v]) => JSON.stringify(dir[k]) === JSON.stringify(v)), csp);
comprobar("CSP: scripts solo de la propia app, sin 'unsafe-inline' ni 'unsafe-eval'", !/unsafe-eval/.test(csp) && !dir['script-src'].includes("'unsafe-inline'"));
const scripts = [...HTML.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
comprobar('Sin scripts en línea: todos con src', scripts.length >= 4 && scripts.every(([, at, cuerpo]) => /\bsrc="/.test(at) && !cuerpo.trim()));
comprobar('Todos los scripts son archivos de la app (rutas relativas, ninguno de otro sitio)', scripts.every(([, at]) => /\bsrc="js\/[\w-]+\.js"/.test(at)) && !/zgo\.at/.test(HTML));
comprobar('contador.js se carga antes que app.js (los eventos de GoatCounter lo encuentran listo)', HTML.indexOf('src="js/contador.js"') > 0 && HTML.indexOf('src="js/contador.js"') < HTML.indexOf('src="js/app.js"'));
comprobar('Sin manejadores en línea (onclick=, onsubmit=…) en index.html', !/\son[a-z]+\s*=/i.test(HTML.replace(/<!--[\s\S]*?-->/g, '')));
const blancos = [...archivosJS.map(leer), HTML].flatMap((t) => [...t.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map((m) => m[0]));
comprobar(`Los ${blancos.length} enlaces que abren otra pestaña llevan rel="noopener"`, blancos.length > 3 && blancos.every((a) => /rel="[^"]*noopener/.test(a)));

// ---------------------------------------------------------------------
// 4. contador.js
// ---------------------------------------------------------------------
const lugar = (host, path = '/Radioenlace-/', search = '?g=eyJjIjoiSzdNMlFYIn0') => ({ protocol: 'https:', hostname: host, host, pathname: path, search });
const fotos = [];
const entorno = (loc, extra = {}) => ({ location: loc, document: { title: 'Radioenlace PtP', referrer: 'https://www.google.com/', visibilityState: 'visible' },
  screen: { width: 390, height: 844 }, devicePixelRatio: 3, navigator: {}, Image: class { set src(u) { fotos.push(u); } }, ...extra });
const pub = lugar('jimmy-jdr.github.io');
const uv = new URL(urlConteo(undefined, entorno(pub)));
comprobar('Visita: a radioenlace.goatcounter.com/count con la ruta, el título, la procedencia y la pantalla',
  `${uv.origin}${uv.pathname}` === DESTINO && uv.searchParams.get('p') === '/Radioenlace-/' && uv.searchParams.get('t') === 'Radioenlace PtP'
  && uv.searchParams.get('r') === 'https://www.google.com/' && uv.searchParams.get('s') === '390,844,3' && !uv.searchParams.has('e'), uv.href);
comprobar('Nunca sale la consulta de la dirección (?g=, ?e=, ?z=)', !uv.href.includes('eyJ') && !uv.searchParams.has('q') && uv.searchParams.get('p') === pub.pathname);
const ue = new URL(urlConteo({ path: 'radiolin-abierto', title: 'Radiolín abierto', event: true }, entorno(pub)));
comprobar('Evento: el nombre en p, e=true y sin procedencia', ue.searchParams.get('p') === 'radiolin-abierto' && ue.searchParams.get('e') === 'true' && !ue.searchParams.has('r'), ue.href);
const ur = new URL(urlConteo(undefined, { ...entorno(pub), document: { title: 'x', referrer: 'https://jimmy-jdr.github.io/Radioenlace-/#datos' } }));
comprobar('La procedencia del propio sitio no se envía', !ur.searchParams.has('r'));
fotos.length = 0;
const envio = enviar(undefined, entorno(pub));
comprobar('enviar() pide la imagen una vez en el sitio publicado', envio && fotos.length === 1 && fotos[0] === envio);
fotos.length = 0;
const nada = ['localhost', '127.0.0.1', 'app.localhost', 'equipo.local', 'radio.test'].map((h) => enviar(undefined, entorno({ ...lugar(h), protocol: 'http:' })));
comprobar('No cuenta en local (localhost, 127.0.0.1, *.localhost, *.local, *.test) ni en file:', nada.every((x) => x === null) && esLocal({ protocol: 'file:', hostname: '' }) && !fotos.length);
comprobar('No cuenta con navegadores automatizados ni al precargar la página, ni un evento sin nombre',
  enviar(undefined, entorno(pub, { navigator: { webdriver: true } })) === null
  && enviar(undefined, entorno(pub, { document: { title: '', referrer: '', visibilityState: 'prerender' } })) === null
  && enviar({ event: true }, entorno(pub)) === null && !fotos.length);
const CONT = leer('js/contador.js');
comprobar('contador.js: sin fetch, cookies ni almacenamiento; solo una imagen', !/fetch\s*\(|document\.cookie|localStorage|sessionStorage|indexedDB|sendBeacon|XMLHttpRequest/.test(CONT.replace(/\/\/.*$/gm, '')));

console.log(`\n${ok} de ${ok + mal} correctas${mal ? ` · ${mal} FALLOS` : ''}`);
process.exit(mal ? 1 : 0);
