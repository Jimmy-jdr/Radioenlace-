/* Radioenlace PtP, página de mudanza — © 2026-2027 Jaime Díaz Rodríguez (Jimmy-jdr). Licencia CC BY-NC-SA 4.0 */
// Lleva a la dirección nueva los enlaces ya repartidos y los datos guardados en la antigua. Solo lee: no borra nada.
import { codificarDatos } from './js/enlace.js';
import { crearProyecto, nombreProyecto } from './js/proyecto.js';

const NUEVA = 'https://radioenlace.jaimakes.com/';
// Cloudflare garantiza direcciones de hasta 16 KB (developers.cloudflare.com/workers/platform/limits). Criterio: se deja margen.
const MAX_DIRECCION = 15000;
const $ = (id) => document.getElementById(id);
const leer = (clave) => { try { return localStorage.getItem(clave); } catch { return null; } };   // null: nada o sin almacenamiento
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };

// Enlaces de ejercicios (?g=) y de datos (?z= o ?e=)
const p = new URLSearchParams(location.search);
const enlace = ['g', 'z', 'e'].some((k) => p.has(k)) ? NUEVA + location.search + location.hash : '';

const texto = leer('radioenlace-pxp-v1');
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const g = json(texto);
const datos = g && [g.a, g.b].every((x) => num(x?.lat) && num(x?.lon)) ? g : null;   // null: dañado, se ofrece la copia tal cual
const vista = leer('radioenlace-vista-v1');
const z = json(leer('radioenlace-zonas-v1'));
const zonas = (Array.isArray(z) ? z : []).filter((x) => typeof x?.nombre === 'string');

// La app guarda el ejemplo de Talavera al abrirse por primera vez: sin cambios, no es trabajo de nadie.
// Es el estado que guarda la 1.8.9; los campos que añade al abrirse por segunda vez se completan antes de comparar.
const INICIAL = '{"a":{"apunt":{"modo":"auto"},"diag":null,"g":30,"h":20,"l":1,"lat":39.96,"linea":{"elementos":[],"modo":"manual"},"lon":-4.832,"nombre":"Talavera de la Reina (centro)"},"altcrit":{"clima":"templado","criterio":"60","obstaculo":"aislado"},"altmin":"b","b":{"apunt":{"modo":"auto"},"diag":null,"g":30,"h":15,"l":1,"lat":40.1541,"linea":{"elementos":[],"modo":"manual"},"lon":-4.7434,"nombre":"Cerro Cruces (Sierra de San Vicente)"},"cap":{"alfa":0.25,"cs":28,"objetivo":99.99,"r":0.9,"sel":["2","3","4L","4H","5L","5H","6L","6H","7","8"],"umbrales":{}},"cobertura":{"g":0,"h":10,"l":0,"opacidad":60,"radio":10,"res":"normal","rx":"b","visible":true},"colocar":"ninguno","disp":{"f1703":{"reparto":100,"tramo":"acceso"},"nieve":true,"objetivo":99.999,"propios":{}},"ejemplo":"talavera","f":{"u":"GHz","v":5.8},"gases":false,"girada":false,"itm":{"clima":5,"n0":301,"pol":"V","suelo":"medio","tiempo":50},"k":"4/3","lidar":{"activo":false,"crec":0},"modelo":"espacio-libre","obstaculo":{"d":5,"z":50},"p":{"u":"W","v":0.5},"pendiente":{"a":100,"b":300},"plano":{"exag":10,"formato":"A4"},"r":{"activo":false,"apA":{"modo":"auto"},"apB":{"modo":"auto"},"dA":null,"dB":null,"f2":null,"gA":30,"gB":30,"hA":30,"hB":30,"lA":0,"lB":0,"lat":null,"lc":0,"lon":null,"nombre":"R","p":null,"sens":null,"tipo":"activo","ver":1},"sens":-80,"terreno":"ign","verHaz":false,"xpd":27}';
const ordenar = (o) => (!o || typeof o !== 'object' ? o : Array.isArray(o) ? o.map(ordenar)
  : Object.fromEntries(Object.keys(o).sort().map((k) => [k, ordenar(o[k])])));
function esInicial(e) {
  const lado = (x) => ({ apunt: { modo: 'auto' }, diag: null, ...x });
  return JSON.stringify(ordenar({ verHaz: false, ...e, colocar: 'ninguno', a: lado(e.a), b: lado(e.b), disp: { objetivo: 99.999, ...e.disp } })) === INICIAL;
}
const hayDatos = texto !== null && !(datos && esInicial(datos));

if (enlace && !hayDatos && !zonas.length) location.replace(enlace);
else {
  $('abrir').href = enlace || NUEVA + location.hash;
  if (enlace) $('abrir').textContent = p.has('g') ? 'Abrir el ejercicio de tu enlace' : 'Abrir los datos de tu enlace';
  if (zonas.length) {
    $('zonas').textContent = zonas.slice(0, 12).map((x) => `«${x.nombre.slice(0, 60)}»${num(x.radioKm) ? ` (radio ${x.radioKm} km)` : ''}`).join(', ')
      + (zonas.length > 12 ? ` y ${zonas.length - 12} zonas más` : '');
    $('con-zonas').hidden = false;
  }
  if (hayDatos) await conDatos();
}

async function conDatos() {
  const nombre = (x, otro) => (typeof x?.nombre === 'string' && x.nombre ? x.nombre.slice(0, 60) : otro);
  $('resumen').textContent = !datos ? 'Los datos guardados están dañados. Puedes guardar una copia tal como está.'
    : `En este dispositivo tienes el enlace «${nombre(datos.a, 'A')} – ${nombre(datos.b, 'B')}»${datos.generado || datos.ejcob ? ' y un ejercicio empezado' : ''}.`;
  let destino = '';
  if (datos) {
    const { clave, valor } = await codificarDatos(datos);   // completos: también los diagramas de antena de archivo
    destino = `${NUEVA}?${clave}=${valor}${['basica', 'completa'].includes(vista) ? `&vista=${vista}` : ''}`;
  }
  // En el iPhone y el iPad, la app instalada guarda sus datos aparte de Safari: un enlace los dejaría donde no se ven
  const sinEnlace = !datos ? '' : navigator.standalone === true ? 'Como la tienes instalada, llévate los datos con un archivo.'
    : destino.length > MAX_DIRECCION ? 'Tus diagramas de antena no caben en un enlace: llévate los datos con un archivo, que lo incluye todo.' : '';
  $('solo-archivo').textContent = sinEnlace;
  $('solo-archivo').hidden = !sinEnlace;
  $('llevar').hidden = $('sustituye').hidden = !datos || !!sinEnlace;
  $('archivo').classList.toggle('secundario', !$('llevar').hidden);
  for (const id of ['con-datos', ...(datos ? ['paso-archivo', 'paso-abrir'] : [])]) $(id).hidden = false;
  $('abrir').classList.add('secundario');
  $('llevar').addEventListener('click', () => { location.href = destino; });
  $('archivo').addEventListener('click', async () => {
    const r = datos
      ? await descargar(crearProyecto(datos, { version: '1.8.9', vista: vista === 'basica' ? 'basica' : 'completa' }), nombreProyecto(datos))
      : await descargar(texto, 'Radioenlace-copia.json');
    if (r) $('aviso').textContent = datos ? 'Archivo guardado. En la dirección nueva: Descargas → «Abrir proyecto…».' : 'Copia guardada.';
  });
}

// Como descargar() de la app: instalada en iPhone o iPad, con el menú Compartir (Guardar en Archivos). false: cancelado
async function descargar(contenido, nombre) {
  const tipo = 'application/json';
  const archivo = new File([contenido], nombre, { type: tipo });
  if (navigator.standalone === true && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo], title: nombre }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
