# Radioenlace PtP — guía rápida

**Radioenlace PtP** (*Point-to-Point*, punto a punto) es una aplicación web instalable (PWA)
para planificar y estudiar radioenlaces punto a punto: mapa táctil, perfil del terreno con
datos del IGN/CNIG, línea de visión, 1.ª zona de Fresnel con el límite del 60 %, curvatura
terrestre con factor k, presupuesto de enlace en espacio libre o con el modelo
**Longley–Rice (ITM)**, con cada cálculo explicado (fórmula, sustitución y unidades),
**mapas de cobertura** alrededor del transmisor, **altura mínima de las antenas** y
**ejercicios aleatorios con comprobación automática** para clase (con su código QR) y
**pérdidas de línea y accesorios** calculadas con los datos de las fichas de los fabricantes.
Desde la 1.5.1 incluye un **manual de uso en PDF** (pestaña *Descargas*, tarjeta «Manual de uso») y, desde
la 1.5.4, una **vista básica** para el nivel de Grado Medio de FP (apartado 18). La 1.5.7 añade
los **niveles 10 y 11 de ejercicios**: orientación de las antenas (apartado 11). La **1.6.0** cierra la serie de los
diagramas de radiación con la **2.ª edición del manual** (diagramas y orientación de las antenas, haz en el mapa,
cobertura con el diagrama de A, vista básica, relieve de pendiente, niveles 10 y 11 y anexo D de formatos de archivo).
La **1.7.2** añade el **objetivo de disponibilidad** (99,999 %, «cinco nueves», u otro, también según la UIT-R F.1703),
con el veredicto «Cumple / No cumple» y los dB que faltan o sobran (apartado 13). La **1.7.4** añade el **enlace con
repetidor activo A–R–B** (apartado 20), la **1.7.5**, el **proyecto en archivo** («Guardar proyecto» / «Abrir proyecto…», apartado 21)
y la **1.7.6**, el **repetidor pasivo** de dos antenas espalda con espalda (apartado 20.1) y el repetidor activo en la vista básica.
La **1.7.7** añade la **difracción de varios obstáculos** de la UIT-R P.526-16 (apartado 22) y las **exportaciones con el
repetidor** (informe y perfil CSV, PDF, DXF y KML con R; apartado 20). La **1.7.8** añade la **búsqueda automática de la
posición de R** (apartado 23) y la **1.7.9**, los **niveles 12 y 13 de ejercicios**, con repetidor (apartado 11), y las
respuestas de Radiolín sobre el repetidor y los «cinco nueves». La **1.8.0** cierra el plan del repetidor con la
**3.ª edición del manual** (capítulo 7 «Enlace con repetidor», objetivo de disponibilidad, difracción de dos obstáculos,
proyecto en archivo y niveles 12 y 13). La **1.8.1** lleva el código de Safe Creative de la 1.8.0 y la **exageración
vertical «Automática»** de los planos. La **1.8.2** refuerza la **seguridad** (CSP, estadísticas sin código ajeno y
revisión del HTML generado; apartado 15). La **1.8.3** añade el **candado del mapa** y los **árboles y edificios** del
LiDAR del IGN en el perfil; la **1.8.4** corrige una descarga que podía quedarse en el 99 % (límite de espera y reintentos).
La **1.8.5** pone el rótulo **«Ayuda»** a Radiolín (que se presenta solo la primera vez), dibuja los edificios en
escalones, añade **«Borrar los datos de este dispositivo»** (al final de Datos), mejora la accesibilidad de las ventanas y
de los deslizadores y hace que los proyectos y enlaces dañados no rompan la app. La **1.8.6** añade la **entrega del
ejercicio en PDF** para el alumno y aclara los rótulos de los planos («terreno + mástil = antena»). La **1.8.7** añade
la **entrega del ejercicio de cobertura**, pone el **logotipo** en la hoja de entrega (en una sola hoja y todo en negro) y
cambia la **licencia a CC BY-NC-SA 4.0** (hasta la 1.8.6, CC BY-NC-ND 4.0). La **1.8.8** da **umbrales orientativos
del cuadro C.6** entre 3,41 y 11,7 GHz fuera de las bandas de la norma (por ejemplo a 5,8 GHz, la frecuencia por defecto),
explica la banda en la tarjeta de capacidad y revisa las bandas contra la ETSI EN 302 217-2. La **1.8.9** corrige dos
errores: al actualizarse ya no borra la copia sin conexión de otras apps del mismo sitio web, y el aviso de novedades sale al
abrir la versión nueva.
Hasta la versión 1.1 se llamaba *Radioenlace PxP*.

No necesita cuentas, claves ni servidor propio: son archivos estáticos.

---

## 1. Qué hay en la carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La página de la aplicación |
| `css/app.css` | Aspecto visual (claro y oscuro) |
| `js/version.js` | Nombre, versión y **código de Safe Creative** (lo único que se cambia al registrar) |
| `js/radio.js` | **Todos los cálculos** (dBm, pérdidas, Fresnel, curvatura, análisis del perfil) |
| `js/itm.js` | Modelo **Longley–Rice (ITM)**, traducido de la implementación de referencia del NTIA |
| `js/modelos.js` | Modelos de propagación: espacio libre y Longley–Rice, con sus explicaciones |
| `js/terreno.js` | Cotas del MDT del IGN por zonas fijas, respaldo Copernicus, relieve guardado sin conexión y relieves teóricos (plano, obstáculo y pendiente) |
| `js/cobertura.js` | Cálculo de los mapas de cobertura (el mismo que el del enlace A–B, píxel a píxel) |
| `js/cobertura-worker.js` | Cálculo de la cobertura en segundo plano (Web Worker) |
| `js/cobertura-ui.js` | Panel, capa del mapa, leyenda, ficha del píxel y descargas de la cobertura |
| `js/cobertura-exportar.js` | Exportación de la cobertura a KMZ (Google Earth) y CSV |
| `js/ejercicios.js` | Ejercicios aleatorios (niveles 1 a 13; el 12 y el 13, con repetidor, desde la 1.7.9): datos por alumno, soluciones, tolerancias y puntos de los ejercicios de cobertura |
| `js/ejercicios-ui.js` | Ejercicios en la interfaz (profesor y alumno) y diálogo del código QR |
| `js/qr.js` | Generador de códigos QR (norma ISO/IEC 18004), sin conexión |
| `js/enlace.js` | Enlaces para compartir: normales (`?e=`), comprimidos (`?z=`) y de ejercicio (`?g=`) |
| `js/catalogo-lineas.js` | Datos de cables coaxiales, guías de onda y accesorios, cada uno con su fuente |
| `js/lineas.js` | Cálculo de las pérdidas de la línea y de los accesorios de cada lado |
| `js/lineas-ui.js` | Panel «Pérdidas de cada lado» de la pestaña *Datos* |
| `js/p838.js`, `js/p676.js` | Atenuación específica por lluvia (UIT-R P.838-3) y por gases (UIT-R P.676-13) |
| `js/p530.js` | UIT-R P.530-19: multitrayecto, lluvia, nieve húmeda, paso al año (P.841-7) y criterio de despeje |
| `js/datos-uit.js`, `datos/uit-espana.json` | Mapas climáticos oficiales de la UIT recortados a España y su interpolación |
| `js/disponibilidad.js`, `js/disponibilidad-ui.js` | Cálculo de la disponibilidad y tarjeta de la pestaña *Cálculos* |
| `js/etsi.js` | Umbrales de recepción y capacidad mínima de la norma ETSI EN 302 217-2 V3.4.1 |
| `js/capacidad.js`, `js/capacidad-ui.js` | Capacidad según la modulación y modulación adaptativa (tarjeta de *Cálculos*) |
| `js/diagramas.js` | Diagramas de radiación de las antenas: lectura de archivos de fabricante (MSI/Planet, .ant, NSMA, CSV) y ganancia en cualquier dirección (desde la 1.5.2) |
| `js/diagramas-norma.js` | Diagramas genéricos de norma: UIT-R F.1245-3, F.699-9, F.1336-5 y clases de la ETSI EN 302 217-4 |
| `js/apuntamiento.js` | Geometría de apuntamiento: elevación con la k de *Datos* y dirección del otro extremo vista desde cada antena |
| `js/diagramas-ui.js` | Tarjeta «Antenas: diagramas de radiación y apuntamiento» de la pestaña *Datos* (desde la 1.5.3) |
| `js/mapa.js` | Mapa táctil (capas IGN, ortofoto PNOA, MTN y OpenStreetMap) |
| `js/perfil.js` | Gráfico del perfil |
| `js/explicacion.js` | Textos de los cálculos paso a paso |
| `js/ejemplos.js` | Los dos ejemplos (aquí puedes añadir más) |
| `js/app.js` | Une todas las piezas |
| `manifest.webmanifest`, `sw.js`, `iconos/` | Lo que la hace instalable y usable sin conexión |
| `manual/manual-radioenlace-ptp.pdf` | **Manual de uso** (A4; 3.ª edición desde la 1.8.0; 2.ª edición de la 1.6.0 a la 1.7.9), que se descarga desde la pestaña *Descargas* |
| `js/radiolin.js`, `js/asistente/motor.js`, `js/asistente/interfaz.js`, `js/asistente/contexto.js`, `css/asistente.css`, `js/radiolin.config.js`, `datos/radiolin.json`, `iconos/radiolin*.svg` | Radiolín, el asistente sin conexión (motor desde la 1.6.2; botón y panel desde la 1.6.3; contexto, último aviso y bloqueo del modo ejercicio desde la 1.6.4; arranque y eventos desde la 1.7.0). Textos, sugerencias y sinónimos, en `radiolin.config.js`. La base `radiolin.json` la genera `herramientas/asistente/generar_kb.py` del kit: no se edita a mano |
| `js/novedades.js` | Aviso de novedades al abrir la app actualizada (desde la 1.7.0): se ve una sola vez y no en una instalación nueva |
| `js/objetivo.js` | Objetivo de disponibilidad (desde la 1.7.2): tiempo de corte admitido, veredicto frente a la P.530, margen necesario y objetivos de la UIT-R F.1703 |
| `js/repetidor.js` | Enlace con repetidor A–R–B (motor desde la 1.7.3, interfaz desde la 1.7.4): activo (cada salto por el mismo camino que el enlace A–B, peor margen, suma de indisponibilidades, objetivo y capacidad del salto más lento) y, desde la 1.7.6, pasivo (presupuesto único, multitrayecto de cada tramo y lluvia de d₁ + d₂ de la P.530-19 § 2.4.6.4, con sus pasos) |
| `js/proyecto.js` | Proyecto en archivo (desde la 1.7.5): contenido, nombre y lectura del archivo `.radioenlace.json` |
| `js/antenas.js` | Ganancia de cada antena hacia el otro extremo (desde la 1.7.4): el cálculo del enlace A–B de siempre, común a cada salto del repetidor |
| `js/difraccion.js` | Difracción de uno o dos obstáculos (desde la 1.7.7): UIT-R P.526-16 § 4.1 y § 4.3, con la comparación de métodos (Epstein–Peterson, Deygout y Bullington, § 4.5.1) |
| `js/busqueda-r.js`, `js/busqueda-r-worker.js`, `js/busqueda-r-ui.js` | Búsqueda automática de la posición de R (desde la 1.7.8): malla de la elipse A–B, altura mínima de las antenas de R, enlace completo y orden (sin DOM, común a la página, al Web Worker y a las pruebas), cálculo en segundo plano y panel de *Datos* |
| `pruebas/` | Pruebas automáticas de los cálculos y de los planos (opcional) |

---

## 2. Publicarla gratis en internet (GitHub Pages, sin usar la terminal)

Solo hay que hacerlo una vez. Tus alumnos **no** necesitan cuenta.

1. Entra en <https://github.com> y crea una cuenta gratuita (botón *Sign up*).
2. Arriba a la derecha pulsa **+ → New repository**.
   - *Repository name*: `radioenlace` (o el nombre que quieras).
   - Marca **Public**.
   - Pulsa **Create repository**.
3. En la página del repositorio vacío, pulsa el enlace **uploading an existing file**.
4. Abre la carpeta de la app en tu ordenador (la que contiene `index.html`), selecciona **todo su contenido**
   (`index.html`, `css`, `js`, `iconos`, `sw.js`, `manifest.webmanifest`…) y
   arrástralo a la ventana del navegador. Importante: arrastra el contenido, no la
   carpeta que lo contiene. Espera a que se suban todos los archivos.
5. Abajo, pulsa **Commit changes**.
6. Ve a **Settings → Pages**. En *Build and deployment*, *Source*: **Deploy from a branch**;
   *Branch*: **main** y carpeta **/ (root)**. Pulsa **Save**.
7. Espera 1–2 minutos y recarga esa página: aparecerá la dirección, del tipo
   `https://TU-USUARIO.github.io/radioenlace/`. Esa es la dirección para tus alumnos.

**Para actualizarla más adelante:** sube de nuevo los archivos modificados con
*Add file → Upload files*. Si cambias algo, abre `sw.js` y sube el número de
`VERSION` (por ejemplo `radioenlace-v1.4.1`) para que los móviles descarguen la versión nueva.

**Al registrar una versión en Safe Creative:** abre `js/version.js`, cambia el número de la
línea `REGISTRO` por el código nuevo y súbelo. La pestaña *Acerca de*, el informe CSV y los planos
PDF, DXF y KML lo toman de ahí. Cambia también el código y el enlace de las líneas 3 y 4 de
`LICENSE`.

> Alternativas equivalentes: Netlify, Cloudflare Pages o el servidor web del centro.
> Cualquier alojamiento de archivos estáticos con **https** sirve (la instalación como
> app y el modo sin conexión exigen https).

---

## 3. Compartir con los alumnos (enlace o código QR)

- **Enlace:** copia la dirección de GitHub Pages y pégala en el aula virtual.
- **Código QR:** en la pestaña *Descargas*, pulsa **Código QR** y elige *La app (sin
  datos)* o *Este enlace*. En la vista básica, los dos abren la app en la vista básica. Se genera en la propia app, también sin conexión: **Pantalla
  completa** para proyectarlo, o descárgalo en **PNG** o **SVG** para imprimirlo.
- **Compartir un ejercicio concreto:** dentro de la app, prepara los datos y pulsa
  **Compartir**. Se genera un enlace que abre la app con esos mismos emplazamientos y
  parámetros; desde la 1.4 va comprimido (`?z=`), así su QR es menos denso. Los enlaces
  `?e=` de versiones anteriores se siguen abriendo.

---

## 4. Añadirla a la pantalla de inicio

**iPhone / iPad (Safari)**
1. Abre la dirección en **Safari**.
2. Pulsa el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Elige **Añadir a pantalla de inicio** → **Añadir**.

(La app también muestra un botón **Instalar** con estas instrucciones.)

**Android (Chrome)**
1. Abre la dirección en **Chrome**.
2. Pulsa **Instalar** en la app, o menú **⋮ → Instalar aplicación**
   (en algunos móviles aparece como *Añadir a pantalla de inicio*).

Una vez instalada se abre a pantalla completa y, aunque no haya conexión, se abre igual;
el mapa y el relieve ya consultados quedan guardados. Para relieve de zonas nuevas
necesita internet.

---

## 5. Probarla en tu ordenador antes de publicarla (opcional)

Por seguridad, los navegadores no ejecutan esta app con doble clic sobre `index.html`.
Necesitas un pequeño servidor local. La forma más sencilla:

- **Con Visual Studio Code:** instala la extensión *Live Server*, abre la carpeta y pulsa
  *Go Live* (abajo a la derecha).
- **Con Python instalado:** abre una terminal dentro de la carpeta y escribe
  `python -m http.server 8000`; luego visita `http://localhost:8000`.

Si no quieres instalar nada, publícala directamente (apartado 2) y pruébala allí.

---

## 6. Cómo se usa (resumen para el alumnado)

1. **Enlace:** arriba se ve si la app ya está instalada en el dispositivo o un botón para
   instalarla. Elige *A* o *B* en «Mover» y toca el mapa para situar ese punto, arrastra
   su marcador o escribe las coordenadas. La distancia también se puede escribir: B se
   desplaza manteniendo el rumbo.
2. **Datos:** frecuencia (MHz o GHz), potencia (W o dBm), alturas de antena, ganancias
   (dBi), pérdidas de cada lado (dB, escritas a mano o **calculadas** con la línea y los
   accesorios), sensibilidad (dBm), factor k, tipo de relieve y **modelo de propagación**
   (espacio libre o Longley–Rice, con sus parámetros). Relieves teóricos para ejercicios: plano,
   plano con un obstáculo agudo y, desde la 1.5.7, **pendiente uniforme** entre las cotas de A y B.
3. **Perfil:** relieve con curvatura, línea de visión, 1.ª zona de Fresnel, límite del
   60 % y punto más comprometido. Toca el gráfico para leer los valores en cada punto.
   Los deslizadores cambian las alturas y la frecuencia al momento.
4. **Cálculos:** presupuesto, despeje de Fresnel y difracción (o Longley–Rice), disponibilidad
   (UIT-R P.530), capacidad según la modulación y cada fórmula con la sustitución numérica y sus unidades.
5. **Mapa de cobertura** (bajo el mapa, en *Enlace*): elige el radio y la antena receptora
   y pulsa *Calcular cobertura*. Con *Mover: Ninguno*, toca el mapa para ver los datos de un
   píxel y pulsa *Poner B aquí* para comprobarlo con el enlace A–B.
6. **Altura mínima** (bajo el perfil): altura de mástil de A, de B o de los dos para despejar
   el 60 % de la 1.ª zona de Fresnel; se dibuja en el perfil y se puede aplicar.
7. **Descargas:** enlace y código QR, ejercicios para clase, planos PDF/DXF/KML, tablas CSV
   para Excel y la cobertura en KMZ, PNG y CSV.
8. **Vista básica** (desde la 1.5.4; para el nivel de Grado Medio de FP): botón de la cabecera, junto a *Modo ejercicio*. Deja solo
   lo que se trabaja en el nivel de Grado Medio (apartado 18).
9. **Acerca de** (desde la 1.4.3): qué hace la app, para quién es, qué calcula, fuentes de los
   datos, privacidad, licencia completa, registro en Safe Creative y correo de contacto
   (jimmy.jdr112@gmail.com). Las demás pestañas solo llevan una línea con el autor y la licencia.

Ejemplos incluidos (menú *Elegir ejemplo…*):
- **Talavera de la Reina → Cerro Cruces** (Sierra de San Vicente): 5,8 GHz, 0,5 W,
  antenas de 30 dBi, relieve real del MDT25.
- **Ejercicio teórico de 5 GHz y 10 km:** comprueba automáticamente
  L = 126,4 dB, Prx = −23,4 dBm, margen = 66,6 dB y r₁ = 12,2 m en el punto medio.

---

## 7. Datos del relieve

- Fuente principal: **MDT25 del IGN/CNIG** (malla de 25 m), servido por el WCS INSPIRE
  de la IDEE (`servicios.idee.es/wcs-inspire/mdt`). Para trayectos de más de 80 km se usa
  el **MDT200**.
- Desde la versión 1.3 el relieve se pide por **zonas fijas** de 200 × 200 celdas (0,05° en
  el MDT25, unos 5,5 × 4,3 km), siempre con la misma petición. Así la cota de un punto es la
  misma en el enlace A–B y en el mapa de cobertura.
- Si el IGN no devuelve alguna cota (fuera de España, mar o fallo del servicio), se
  completa con **Copernicus GLO-90** (malla de 3″, ≈ 90 m) mediante la API pública de
  Open-Meteo, y la app lo indica. Si tampoco hay dato, avisa y marca en rojo los puntos sin cota.
- El relieve descargado se guarda en el dispositivo y **no se borra al actualizar la app**:
  el enlace A–B y los mapas de cobertura de las zonas ya descargadas funcionan sin
  conexión. En *Mapa de cobertura → Relieve guardado* se ven las zonas y se pueden borrar.
- El MDT es **suelo desnudo**: no incluye edificios ni arbolado.
- La app muestra en todo momento la fuente, la resolución y el número de cotas.
- La cobertura del MDT25 en EPSG:4258 es la Península y Baleares; en Canarias las cotas
  llegarán del respaldo Copernicus.

---

## 8. Modelo Longley–Rice (ITM)

En **Datos → Modelo de propagación** elige *Longley–Rice*. Aparecen sus parámetros:

| Parámetro | Por defecto | Notas |
|---|---|---|
| Clima radioeléctrico | 5 · continental templado | En la costa, 6 · marítimo templado sobre tierra |
| Refractividad N₀ | 301 unidades N | Entre 250 y 400 |
| Suelo | Medio (εr = 15, σ = 0,005 S/m) | También pobre, bueno, agua dulce y agua de mar |
| Polarización | Vertical | O horizontal |
| Fiabilidad en tiempo | 50 % (valor mediano) | También 90 %, 99 % y 99,9 % |

La variabilidad se calcula en modo *accidental*, sin variabilidad de ubicaciones
(emplazamientos fijos) y con las situaciones al 50 %.

- Con Longley–Rice, la pérdida **ya incluye el relieve**: no se suma la difracción en filo
  de cuchillo (UIT-R P.526). El despeje de Fresnel se sigue mostrando como información.
- El ITM calcula su propia curvatura a partir de N₀ y de la altitud del trayecto; el
  factor k de «Datos» solo se usa para dibujar el perfil y comprobar el despeje.
- El modo de propagación (línea de visión, difracción o dispersión troposférica) lo decide
  el ITM con su propio criterio: compara la distancia con el horizonte en tierra lisa de
  las alturas efectivas, no con el rayo real.
- Necesita el perfil completo. Si faltan cotas, la frecuencia está fuera de 20 MHz – 20 GHz
  o alguna antena fuera de 0,5–3000 m, la app lo avisa y usa espacio libre con difracción.
- `js/itm.js` reproduce función a función la implementación de referencia en C++ del
  NTIA/ITS (<https://github.com/NTIA/itm>, de dominio público). Se ha contrastado con ella en
  sus casos oficiales y en decenas de miles de casos aleatorios, con diferencias menores de
  10⁻⁹ dB (ver `pruebas/prueba-calculos.mjs`).

---

## 9. Mapas de cobertura

En la pestaña **Enlace**, debajo del mapa, despliega **Mapa de cobertura**:

| Opción | Valores | Notas |
|---|---|---|
| Radio | 5, **10**, 20 o 30 km | Con más de 20 km la app pide confirmación y dice cuánto hay que descargar |
| Resolución | **Normal** (200 × 200 píxeles) o fina (400 × 400) | Píxel de 50, 100, 200 o 300 m en normal; la fina, mejor en un ordenador |
| Antena receptora | **La de B** o propia | Altura, ganancia y pérdidas; se supone orientada hacia A |

- **Cómo se calcula:** para cada píxel se traza un perfil propio desde A hasta su centro,
  con las mismas cotas, el mismo número de puntos, el mismo modelo (el elegido en *Datos*) y
  el mismo presupuesto que el enlace A–B. Por eso **cada píxel da exactamente lo mismo que el
  enlace A–B con B en su centro**: compruébalo tocando el píxel y pulsando *Poner B aquí*.
- **Colores:** margen sobre la sensibilidad en bandas de 10 dB (0–10, 10–20, 20–30 y
  ≥ 30 dB); la leyenda indica también el nivel recibido en dBm. Gris: por debajo de la
  sensibilidad. Sin color: sin cálculo (faltan cotas, el modelo no se puede aplicar o a
  menos de 50 m de A).
- Se calcula en segundo plano, con barra de progreso y botón **Cancelar**. Si cambian los
  datos, el mapa se marca como *desactualizado* hasta volver a calcularlo.
- **Modo ejercicio:** el mapa se puede calcular, pero no se ve hasta pulsar *Comprobar resultados*.
- **Descargas:** KMZ para Google Earth (un KML no puede llevar la imagen dentro), imagen PNG
  con leyenda y datos, y CSV con una fila por píxel.
- **Con el diagrama de la antena A** (desde la 1.5.5; tarjeta *Antenas* de *Datos*): cada píxel usa la ganancia
  de A **hacia su centro**, según el diagrama y hacia dónde apunte A, así que el mapa dibuja el haz. A mantiene en
  todo el mapa el apuntamiento que tiene (hacia B o a mano); el receptor se supone orientado hacia A en cada píxel
  («la de B», con su diagrama y su polarización, o la propia, sin diagrama). *Poner B aquí* deja A apuntada a mano
  como en el mapa y B orientada hacia A: el enlace A–B da exactamente el mismo resultado que el píxel. La ficha del
  píxel, el CSV (columna «ganancia de A hacia el píxel»), el KMZ y el PNG indican las antenas. Si el mapa usa
  diagramas, no se puede crear con él un ejercicio de cobertura (en modo ejercicio no se usan diagramas).

---

## 10. Altura mínima de las antenas

Bajo el perfil, despliega **Altura mínima de las antenas**. Con el criterio por defecto (**60 % de r₁**), la tabla da la altura
de mástil que hace falta para que la línea de visión deje libre al menos el 60 % del radio de
la 1.ª zona de Fresnel en todo el trayecto (criterio de la UIT-R P.530, § 2.2.2), con el factor k
de *Datos*:

- **B**, con A a su altura actual; **A**, con B a su altura actual; o **la misma** en los dos.
- Como la flecha y r₁ no dependen de las alturas, la condición es lineal y el resultado es
  exacto (no se tantea). Se redondea hacia arriba al decímetro y se indica el punto que la limita.
- La variante elegida se dibuja en el perfil (línea discontinua) y **Aplicar esta altura** la pone
  en los datos. También aparece en *Cálculos* (paso explicado) y en el informe CSV.
- Desde la 1.4.2, el **Criterio de despeje** puede ser el completo de la **UIT-R P.530-19, § 2.2.2.1**:
  la mayor de dos alturas, la que da 1,0·r₁ con k = 4/3 y la que da 0,0·r₁ (obstáculo aislado) o
  0,3·r₁ (obstáculo extendido) con el kₑ superado el 99,9 % del peor mes, kₑ = 157/(144 + 2 670/d)
  (en clima tropical, 0,6·r₁ si d > 30 km). La nota indica qué paso limita cada altura.

---

## 11. Ejercicios para clase

**Entrega en PDF (desde la 1.8.6).** En «Tus resultados», el alumno pulsa **«Descargar la entrega (PDF)»**: una hoja A4
(`js/entrega.js`) con su identificador, el código y el nivel, la fecha, su enunciado, los valores que ha escrito (o «sin
contestar») y un recuadro para el profesor; nunca la solución ni la corrección de la app, aunque el ejercicio permita verla
(decisión del autor). Lleva un **código de comprobación** (SHA-256 del ejercicio, el alumno y sus valores, 12 cifras): si
alguien cambia una cifra del PDF deja de coincidir; para comprobarlo se abre el ejercicio con el mismo identificador, se
escriben los mismos valores y se descarga otra vez. Se corrige con el solucionario CSV.
Desde la 1.8.7 la hoja lleva el **logotipo** de la app en color (dibujado con trazos, dentro del cuadrado oscuro del icono),
**todo el texto y las líneas en negro** (sin fondos de color) y **cabe en una hoja**: el recuadro del profesor y su nota se
reservan juntos y, si no cabe, se reducen la letra y los espacios por pasos (el cuerpo, hasta 8 pt) antes de pasar de hoja.
El **ejercicio de cobertura** tiene su propia entrega (mismo botón, en la tarjeta del ejercicio): datos del mapa, cada punto
con sus coordenadas y su distancia a A, y la respuesta elegida; código de comprobación propio (con las coordenadas de cada
punto). Si los puntos son fijos y el alumno no escribió su identificador, la app se lo pide sin borrar sus respuestas.

**Ejercicio aleatorio** (*Descargas → Ejercicio aleatorio…* o *Datos → Cargar ejemplo*):

| Nivel | Se pregunta |
|---|---|
| 1 · Presupuesto | Pérdidas en espacio libre, potencia recibida y margen (terreno plano) |
| 2 · Fresnel y curvatura | Además, r₁ en el punto medio y en el obstáculo, y la flecha en el obstáculo |
| 3 · Obstáculo y difracción | Además, altura del obstáculo sobre la línea de visión, ν, J(ν) y margen con difracción (UIT-R P.526) |
| 4 · Altura mínima | Además, altura mínima de la antena B (con A fija) para despejar el 60 % de r₁ |
| 5 · Línea coaxial | Atenuación del cable (fórmula k₁·√f + k₂·f de Times Microwave), pérdidas de cada lado con sus conectores, L, Prx y margen |
| 6 · Coaxial o guía | Bajada larga en A: fc y atenuación del modo TE10 de una guía WR de cobre (Pozar) frente a un coaxial, pérdidas de cada solución y margen con la guía |
| 7 · Despeje P.530 | kₑ del 99,9 %, r₁ y flechas con k = 4/3 y con kₑ en el obstáculo, y altura mínima de B con el criterio completo de la UIT-R P.530-19 |
| 8 · Disponibilidad | Margen F, despeje medio hc, multitrayecto del peor mes y del año (P.841-7), γR, A₀,₀₁, porcentaje de lluvia, indisponibilidad y minutos al año |
| 9 · Capacidad | Rb, margen e indisponibilidad de tres modulaciones (umbrales de la ETSI EN 302 217-2), capacidad garantizada y media con modulación adaptativa |
| 10 · Orientación de antenas | Elevación de A hacia B con k = 4/3, ángulo fuera del eje ψ de la antena B mal orientada, D/λ, ganancia de B hacia A con la UIT-R F.1245-3, pérdida por desorientación, Prx y margen (solo en la vista completa) |
| 11 · Orientar una antena | Enlace de 5,8 GHz: pérdidas en espacio libre, rumbo de B hacia A, grados de desorientación de B, pérdida leída en una tabla, ganancia de B hacia A, Prx, margen y si el enlace funciona (también en la vista básica) |
| 12 · Enlace con repetidor | La curvatura de la Tierra tapa el enlace directo: flecha y línea de visión en el punto medio, ¿hay visión directa?, y L, Prx y margen de cada salto de un repetidor activo, margen del enlace y si funciona (también en la vista básica; desde la 1.7.9) |
| 13 · Cinco nueves con repetidor | Repetidor activo: margen F e indisponibilidad (UIT-R P.530) de cada salto, U = U₁ + U₂, minutos al año, si se cumple el 99,999 % y los minutos que sobran o faltan (solo en la vista completa; desde la 1.7.9) |

Los niveles 1 a 4 son acumulativos; del 5 al 13 cada nivel pregunta solo lo suyo. El enunciado
de los niveles 5 a 9 incluye las fórmulas y los datos de las fuentes (fichas del fabricante,
Recomendaciones UIT-R y norma ETSI), y los datos se eligen para que el ejercicio quede dentro
de la zona de validez de esas fórmulas (por ejemplo, en el nivel 8 el margen supera At y la
lluvia cae entre el 0,001 y el 1 % del año). Al pulsar **Comprobar resultados** se despliega la
tarjeta de la app que lo resuelve (líneas, altura mínima, disponibilidad, capacidad o antenas).

**Niveles 10 y 11 (desde la 1.5.7): orientación de las antenas.** Las dos antenas son parábolas con el
diagrama medio de la UIT-R F.1245-3 (D/λ deducido de la ganancia: 20·log(D/λ) ≈ Gmáx − 7,7); A apunta a B
y B está mal orientada (acimut y elevación escritos a mano en la tarjeta *Antenas*). En estos dos niveles la
tarjeta se usa también en modo ejercicio, pero no se ve hasta pulsar **Comprobar resultados**, que la abre con
la orientación de B. En algunos alumnos la antena B está además **girada 90°** (polarización cruzada).
- **Nivel 10** (vista completa): relieve «pendiente uniforme» entre las cotas de A y B; el enunciado da los
  rumbos de A hacia B y de B hacia A (no son exactamente opuestos por la convergencia de los meridianos), el
  acimut y la elevación del eje de B, y las fórmulas: θ ≈ Δh/d − d/(2kR), ψ = arccos(sen θ₁·sen θ₂ +
  cos θ₁·cos θ₂·cos(φ₁ − φ₂)), G(ψ) = Gmáx − 2,5·10⁻³·(D·ψ/λ)² y, con B girada, L_pol = XPD − 10·log 2 = 23,99 dB.
  B queda siempre dentro del lóbulo principal (ψ entre el 30 % y el 80 % de su límite).
- **Nivel 11** (vista básica; sin trigonometría): 5,8 GHz, terreno plano y antenas a la misma
  altura; el alumno calcula L = 32,45 + 20·log f(MHz) + 20·log d(km), el rumbo inverso (± 180°), los grados de
  desorientación de B (de 1° a 5°, enteros) y lee la pérdida en una **tabla de la antena B de 0° a 6°**, sacada
  del diagrama F.1245-3 de la app y redondeada a 0,1 dB; con B girada, el enunciado da «unos 24 dB». La última
  pregunta, «¿Funciona el enlace?», se contesta con un desplegable Sí/No.
- La app calcula con el ángulo exacto (rotación 3D en la Tierra de radio k·R) y el alumno con las fórmulas o
  la tabla: cada enunciado se resuelve también «a mano» y solo se acepta si esa resolución cae dentro de la
  mitad de cada tolerancia (nivel 10: 0,01° en θ, 0,02° en ψ, 1 % en D/λ, 0,2 dB en G y L_des, 0,3 dB en Prx y
  M; nivel 11: 0,2 dB en L, 0,5° en el rumbo, 0,3° en los grados, 0,25 dB en la pérdida y la ganancia y 0,3 dB
  en Prx y M). Los rumbos se aceptan con ± 360° y los grados de desorientación, también con signo.

**Niveles 12 y 13 (desde la 1.7.9): enlace con repetidor activo.** Terreno plano y R en la recta A–B, a d₁ km de A y d₂
de B, con un mástil para sus dos antenas; R transmite con la potencia de A, a la misma frecuencia, y recibe con la
sensibilidad de B (como el repetidor de la vista básica). Las soluciones salen por el camino de la app con el repetidor
(`saltosDesdeEstado`, `calcularSalto` y `combinarActivo`). En estos ejercicios se ve la casilla «Con repetidor R»: el
alumno puede desmarcarla para ver el enlace directo, y eso no cuenta como datos cambiados.
- **Nivel 12** (también en la vista básica): enlace de 35 a 70 km a 5,8, 7, 11 o 13 GHz. En 3 de cada 4 alumnos la Tierra
  tapa la línea de visión en el punto medio (al menos 3 m); en el resto hay visión directa en todo el trayecto (al menos
  3 m) pero el 60 % de r₁ está invadido. El mástil de R despeja el 60 % de r₁ en los dos saltos. Margen del peor salto
  entre −12 y 18 dB (nunca a menos de 1 dB de 0). Tolerancias de los niveles 1 a 3.
- **Nivel 13** (vista completa): saltos de 7,5 a 30 km a 11, 13 o 18 GHz (con 23 GHz y saltos de hasta 10 km no se
  puede cumplir el 99,999 % sin salir de la rama central de la P.841), clima propio y coeficientes de la P.838-3 de cada
  salto en el enunciado, como el nivel 8. Mitad de los alumnos cumplen el objetivo y mitad no, siempre lejos del límite
  (los minutos que sobran o faltan, al menos el 15 % del tiempo de corte). Con el 99,999 % la lluvia suele quedar por debajo
  del 0,001 % del año: el enunciado dice que se use la misma ec. (34), como extrapolación (la app lo avisa); se exige que la
  ecuación de 2.º grado tenga raíz. Tolerancias: 0,3 dB en F, el 5 % en U y en los minutos, y los minutos que sobran o
  faltan, con el 5 % del tiempo de corte (mínimo 0,02 min).

1. Elige el nivel y si se permite ver la solución, y pulsa **Crear ejercicio**: se obtiene un
   código de 6 letras y un enlace corto (`?g=…`) con su **código QR**.
2. Cada alumno abre el enlace y escribe **su número de lista**: recibe sus propios datos (los
   mismos en cualquier dispositivo), calcula a mano y escribe sus resultados en *Cálculos*.
   **Comprobar mis resultados** marca cada uno como correcto o no, sin decir la solución.
   Se aceptan pequeñas diferencias (0,2 dB en el presupuesto, 1 % en r₁ y flecha, 0,1 m en h,
   0,02 en ν, 0,3 dB en J; en los niveles 8 y 9, el 2 % en γR y A₀,₀₁ y el 5 % en los
   porcentajes de tiempo; en los niveles 10 y 11, las de arriba), así que vale usar c = 3·10⁸ m/s,
   32,44 dB o R = 6370 km.
3. **Solucionario CSV**: datos y soluciones de cada alumno (del 1 al N o con tu lista).

Los datos y soluciones no viajan en el enlace: se generan en el dispositivo. Es una
herramienta para practicar, no un examen seguro.

**Ejercicio con el mapa de cobertura**: calcula un mapa y pulsa **Crear ejercicio con este
mapa…**. Elige *Predicción* (el mapa se ve al final; el alumno pulsa **Estudiar** para ver el
perfil desde A hasta cada punto) o *Lectura* (el mapa se ve desde el principio), y puntos
aleatorios por alumno (mitad con señal y mitad sin señal, lejos de los límites de las bandas)
o marcados por ti en el mapa. Para cada punto P1…Pn el alumno elige si la señal llega y con
qué margen. El alumno calcula el mismo mapa en su dispositivo con los mismos datos.

Para crear ejercicios a mano están también los relieves **Plano con un obstáculo agudo** (distancia y cota
del obstáculo) y, desde la 1.5.7, **Pendiente uniforme entre las cotas de A y B** (cota del terreno en cada
extremo; el perfil son 241 cotas en línea recta, más la curvatura). Con estos dos relieves no se calcula el mapa
de cobertura.

---

## 12. Pérdidas de línea y accesorios

En **Datos**, bajo la tabla de A y B, despliega **Pérdidas de cada lado: línea de transmisión y
accesorios**. Cada lado puede tener sus pérdidas **A mano** (como siempre) o **Calculadas**: la app
suma la atenuación de cada tramo de línea a la frecuencia del enlace y la de cada accesorio, y
rellena sola la casilla «Pérdidas (dB)».

| Elemento | Cómo se calcula | Datos |
|---|---|---|
| Cable coaxial | Fórmula del fabricante α = k₁·√f + k₂·f o su tabla, interpolada (log–log) | Times Microwave LMR, ANDREW HELIAX (LDF, FSJ, AVA), Belden RG-58, RG-213 y RG-174 |
| Guía elíptica | Tabla del fabricante, interpolada | ANDREW EW37 a EW220 (3,6 a 23,6 GHz) |
| Guía rectangular WR | Atenuación del modo TE₁₀ por las paredes (Pozar), con su corte | WR-284 a WR-28; cobre, aluminio o latón |
| Línea con datos propios | k₁ y k₂ o una tabla de la ficha que tengas | — |
| Accesorios | Valor típico de catálogo (editable) por unidad | Conectores, transiciones, flexibles, codos, ventanas, protectores, circuladores, filtros y acopladores 1+1 |

- Por defecto, cada elemento usa un **valor estándar de catálogo con su fuente**; si conoces el modelo,
  elígelo; si tienes la ficha de tu equipo, escribe su valor. Las fuentes (fabricante, ficha, enlace y
  fecha de consulta) están en *Fuentes de los datos*.
- La app **solo interpola dentro de la banda de uso** de cada ficha: fuera de ella (un cable por encima
  de su frecuencia máxima, una guía fuera de su banda o por debajo de su corte) avisa en rojo y mantiene
  el último valor válido. Dentro de la banda, si la tabla no llega al borde, se prolonga y se avisa.
- **Partir de** tres configuraciones típicas: radio junto a la antena (0 dB, como en la UIT-R F.758),
  radio en interior con bajada larga (50 m de guía elíptica por encima de 3 GHz o de coaxial grueso por
  debajo) y frecuencias bajas (coaxial con conectores y protector de descargas).
- **Copiar al lado B** (o A) copia la lista. El desglose aparece en *Cálculos* (pasos L<sub>A</sub> y
  L<sub>B</sub>) y en el informe CSV. En modo ejercicio el panel no se muestra.
- Los datos guardados y los enlaces de versiones anteriores se abren con sus pérdidas como valor manual.

---

## 13. Disponibilidad del enlace (UIT-R P.530-19)

En **Cálculos**, despliega **Disponibilidad del enlace**. La app calcula qué porcentaje del año el
desvanecimiento supera el margen del presupuesto y el enlace se corta:

| Efecto | Método | Datos de la UIT para el punto medio del trayecto |
|---|---|---|
| Multitrayecto (aire claro) | P.530-19, §§ 2.3.1–2.3.2 (peor mes) y § 2.3.4 con la P.841-7 (año) | K y dN₇₅ (ficheros LogK y dN75 de la P.530-19) |
| Lluvia | P.530-19, § 2.4.1, con γ<sub>R</sub> de la P.838-3 | R₀,₀₁ de la P.837-8 |
| Lluvia y nieve húmeda | P.530-19, § 2.4.2 (capa de fusión) | h₀ de la P.839-4 y P₀ de la P.837-8 (con T de la P.1510-1) |
| Gases (opcional) | P.676-13, sumada al presupuesto | T de la P.1510-1, ρ de la P.836-6 y presión de la P.835-7 |

- El **margen F** es el del presupuesto (con la difracción, si la hay). Con Longley–Rice se recalcula
  al **50 % del tiempo**, porque la variabilidad la añade la P.530.
- La **polarización** es la misma que la de Longley–Rice (cambiarla en un sitio la cambia en el otro).
- Los mapas oficiales están incluidos para **España peninsular, Baleares, Canarias, Ceuta y Melilla**
  (26–45° N, 19° O–5° E) y funcionan sin conexión. En *Datos climáticos del punto medio* se ven los
  valores del mapa; si tienes datos locales, escríbelos (tienen prioridad y se guardan).
- Resultados: p<sub>w</sub> del peor mes (corte no selectivo P<sub>ns</sub>), porcentaje del año por
  multitrayecto y por lluvia, **indisponibilidad** total, tiempo fuera de servicio y **disponibilidad**.
  La P.530 asigna el multitrayecto sobre todo a la calidad y la lluvia a la disponibilidad; la app los
  suma para dar una cifra única y lo explica. No incluye el desvanecimiento selectivo (depende del equipo).
- Todo aparece en *Cálculos paso a paso* y en el informe CSV. En modo ejercicio la tarjeta no se muestra.
- **Sumar la atenuación por gases** añade A<sub>a</sub> = γ·d al presupuesto de todo el enlace (está
  desactivada por defecto; la P.530 la recomienda por encima de unos 10 GHz).

**Objetivo de disponibilidad** (desde la 1.7.2). En *Datos*, junto a la sensibilidad, se elige el objetivo:

| Opción | Corte admitido al año |
|---|---|
| 99,9 % («tres nueves») | 0,1 % ≈ 8,8 h |
| 99,99 % («cuatro nueves») | 0,01 % ≈ 52,6 min |
| 99,995 % | 0,005 % ≈ 26,3 min |
| **99,999 % («cinco nueves», por defecto)** | 0,001 % ≈ 5,3 min |
| Según UIT-R F.1703 (solo en la vista completa) | El de la Recomendación para el tramo de red y la longitud del enlace, por la parte que se deja a la propagación |
| Otro valor | De 99 a 99,9999 % |

- La app compara ese objetivo con la indisponibilidad por propagación de la P.530 (multitrayecto + lluvia) y da el
  veredicto **«Cumple / No cumple»**, el **margen necesario** F<sub>nec</sub> (el que deja justo el tiempo de corte
  admitido) y los **dB que faltan o sobran** (F − F<sub>nec</sub>). Se ve en el *Resumen* de la pestaña *Enlace* y, con
  el detalle, en la tarjeta *Disponibilidad del enlace* (paso «Objetivo de disponibilidad» en *Cálculos paso a paso* y
  apartado propio en el informe CSV).
- El 99,999 % es un **criterio de diseño habitual del sector, no un valor de la UIT**. El método de lluvia de la P.530
  (§ 2.4.1, ec. 34) se ha validado del 0,001 % al 1 % del tiempo: con los cinco nueves se está justo en el límite, y la
  app lo avisa (también en el informe).
- **Según UIT-R F.1703** (F.1703-0, 01/2005, en vigor): tramo de **acceso** (99,95 %), **corta distancia** (99,96 %) o
  **larga distancia o internacional** (AR = 1 − (B·L/2 500 + C), con L ≥ 50 km). Esos objetivos son para **todas las
  causas**; la Recomendación no los reparte, así que se indica qué parte se deja a la propagación (100 % por defecto:
  cumplirlo es una **condición necesaria**, porque los cortes por equipos van aparte).
- Solo cuenta el tiempo de corte por propagación: los cortes de los equipos, la alimentación o el mantenimiento van aparte.
- En la **vista básica** solo se ve, como dato informativo, si se cumple y los minutos de corte al año (sin fórmulas). Si en
  la vista completa está elegida la F.1703, en la básica se usa el 99,999 %.
- La tarjeta *Capacidad según la modulación* mantiene su propio objetivo (99,99 % por defecto) para la capacidad garantizada.
  Desde la 1.7.3, si no coincide con el de *Datos* lo dice y ofrece **«Usar el objetivo de Datos»** (en modo ejercicio no se avisa).

---

## 14. Capacidad según la modulación (ETSI EN 302 217-2)

En **Cálculos**, despliega **Capacidad según la modulación** (desde la 1.4.4):

- **Velocidad binaria** de cada modulación: R<sub>b</sub> = CS/(1 + α)·log₂M·r, con la separación de canal
  CS, el factor de caída α (0,25 por defecto) y la tasa del código r (0,9). Esos valores por defecto dan
  cifras parecidas a las de las fichas comerciales (por ejemplo, unos 160 Mbit/s con 256QAM en 28 MHz).
- **Capacidad mínima (RIC)** y **umbral de recepción** para BER ≤ 10⁻⁶ de la norma europea ETSI EN 302 217-2
  V3.4.1 en la banda del enlace (anexos C a F: de 3,4 a 43,5 GHz). Si el canal no está en la norma, se
  deriva del más próximo (RIC × CS/CS<sub>k</sub> y umbral + 10·log(CS/CS<sub>k</sub>)) y se marca con *.
  Fuera de esas bandas (por ejemplo, 5,8 GHz) hay que escribir los umbrales de la ficha.
- Los umbrales de la norma son **límites que el equipo debe garantizar**: las fichas reales suelen ser
  varios dB mejores. Escribe los de tu equipo si los tienes (se guardan). **Usar** pone ese umbral como
  sensibilidad del receptor en *Datos*.
- **Marca las modulaciones** que admite tu equipo: con una sola es un enlace de modulación fija; con varias,
  de **modulación adaptativa**. Con el perfil y los datos climáticos, la app calcula con la P.530 el margen
  y la disponibilidad de cada modulación, la **capacidad garantizada** para el objetivo (99,99 % por
  defecto) y la **capacidad media del año**.
- 4096QAM no tiene clase en la norma: solo se usa con un umbral propio.

---

## 15. Estadísticas de uso (GoatCounter)

La app cuenta, de forma anónima y sin cookies, las visitas, las instalaciones, las
aperturas de la app ya instalada, los mapas de cobertura calculados, las descargas por tipo y,
desde la 1.4, los ejercicios, las alturas aplicadas y los códigos QR (eventos `instalacion`,
`apertura-instalada`, `cobertura-calculada`, `descarga-pdf`, `descarga-dxf-perfil`,
`descarga-dxf-planta`, `descarga-kml`, `descarga-csv-informe`, `descarga-csv-perfil`,
`descarga-cobertura-kmz`, `descarga-cobertura-png`, `descarga-cobertura-csv`,
`alturas-aplicadas`, `ejercicio-creado`, `ejercicio-iniciado`, `ejercicio-comprobado`,
`descarga-solucionario-csv`, `ejercicio-cobertura-creado`, `ejercicio-cobertura-iniciado`,
`ejercicio-cobertura-comprobado`, desde la 1.8.6 `ejercicio-entrega-pdf` y desde la 1.8.7 `ejercicio-cobertura-entrega-pdf`, `qr-generado`, `descarga-qr-png`, `descarga-qr-svg` y, desde la 1.5,
`perdidas-linea-aplicadas`, `disponibilidad-calculada`, `gases-incluidos`, `altura-p530-aplicada`, desde la 1.4.3 `contacto-correo`, desde la 1.4.4 `capacidad-calculada` y `sensibilidad-etsi-aplicada`, desde la 1.5.1 `descarga-manual` y `manual-abierto`, desde la 1.5.3 `diagrama-cargado`, `diagrama-generico`, `apuntamiento-manual`, `diagrama-ampliado` y `antena-girada` y desde la 1.5.4 `vista-basica` (vista básica activada con el botón) y `vista-basica-enlace` (app abierta en la vista básica desde un enlace o un QR) desde la 1.5.5 `cobertura-diagrama` (mapa de cobertura con diagrama de radiación), desde la 1.5.6 `haz-en-mapa` y desde la 1.7.0 `radiolin-abierto` (una vez por sesión), `radiolin-sin-respuesta` y `radiolin-llevame`, **sin el texto de la pregunta**, desde la 1.7.2 `objetivo-disponibilidad` (al cambiar el objetivo de disponibilidad o su tramo de la F.1703) desde la 1.7.3 `capacidad-objetivo-datos` (botón «Usar el objetivo de Datos» de la capacidad) desde la 1.7.4 `repetidor-activado` (casilla «Con repetidor R») y desde la 1.7.5 `proyecto-guardado` y `proyecto-abierto` (sin ningún dato del proyecto).
Los niveles 10 y 11 de ejercicios (1.5.7), y el 12 y el 13 (1.7.9), usan los eventos de siempre: `ejercicio-creado`, `-iniciado` y `-comprobado`.
Nunca se envían los datos de los enlaces compartidos ni los identificadores de los alumnos. No hay ningún contador
visible: los datos se consultan en el panel <https://radioenlace.goatcounter.com>.
Las pruebas en `localhost` no se cuentan.
Desde la 1.8.2 la app no carga ningún código de GoatCounter (antes, `count.js` de gc.zgo.at): `js/contador.js` envía ella
misma la petición «píxel» de GoatCounter (una imagen de 1×1 con la ruta o el nombre del evento), sin cookies y sin la consulta
de la dirección.

### Seguridad (1.8.2)
- **Política de seguridad de contenidos (CSP)** en `index.html`: solo se ejecuta el código de la propia app; nada de scripts en
  línea, `eval` ni scripts de otros sitios. Las imágenes solo de la app, del IGN, de OpenStreetMap y del contador, y los datos
  solo de la app, del IGN (IDEE, y desde la 1.8.3 el servidor de árboles y edificios wcs-mds.idee.es) y de Open-Meteo.
- Todo texto que llega de fuera (nombres de los puntos, diagramas de antena, proyectos, enlaces compartidos, preguntas a
  Radiolín) se muestra siempre como texto. La revisión, punto por punto, está en `pruebas/html-revisado.json` y la comprueba
  `pruebas/prueba-seguridad.mjs`.
- La app es estática y funciona dentro del navegador: no tiene servidor ni base de datos y no puede leer ni cambiar archivos
  del equipo, salvo el que el usuario elige abrir o guardar. Lo más importante para su seguridad es proteger la cuenta de
  GitHub que la publica (verificación en dos pasos).
- **Datos dañados (1.8.5)**: un proyecto, un enlace o unos datos guardados dañados (números en texto o infinitos, nombres
  como `__proto__`, diagramas de archivo incompletos) se corrigen al leerlos con los mismos límites que los campos o no se
  usan, en lugar de romper la app. Lo comprueban `pruebas/prueba-importacion.mjs` y `herramientas/prueba_v26.py`.

### Borrar los datos de este dispositivo (1.8.5)
Al final de la pestaña Datos, **«Borrar los datos de este dispositivo»** (con confirmación y «Guardar antes el proyecto»)
borra las claves de localStorage que empiezan por `radioenlace-` (el dominio `github.io` lo comparten otras apps) y las
cachés de datos (`radioenlace-relieve`, las de teselas y la de novedades). Conserva los archivos
de la app (caché `radioenlace-v…`), así que sigue funcionando sin conexión, y arranca con el ejemplo de Talavera. No se ve en
modo ejercicio.

---

## 16. Comprobar los cálculos (opcional, para quien tenga Node.js)

```
node pruebas/prueba-calculos.mjs
node pruebas/prueba-planos.mjs
node pruebas/prueba-cobertura.mjs
node pruebas/prueba-ejercicios.mjs
node pruebas/prueba-qr.mjs
node pruebas/prueba-lineas.mjs
node pruebas/prueba-disponibilidad.mjs
node pruebas/prueba-capacidad.mjs
node pruebas/prueba-diagramas.mjs
node pruebas/prueba-radiolin.mjs
node pruebas/prueba-objetivo.mjs
node pruebas/prueba-repetidor.mjs
node pruebas/prueba-proyecto.mjs
node pruebas/prueba-pasivo.mjs
node pruebas/prueba-difraccion.mjs
node pruebas/prueba-busqueda.mjs
```

Comprueban el ejercicio de 5 GHz, la curvatura, la detección de obstáculos, la lectura
de datos del IGN, Longley–Rice frente a los casos oficiales del NTIA, los planos y que
cada píxel de la cobertura coincide exactamente con el cálculo punto a punto (con una red
simulada, sin conexión), que las soluciones de los ejercicios son las que calcula la app, las
tolerancias, la altura mínima, el código QR con los valores de la norma y que las pérdidas
de línea reproducen cada valor publicado en las fichas de los fabricantes. La de disponibilidad
contrasta la P.838-3 y la P.837 con los ejemplos de validación oficiales de la UIT y comprueba la
P.841-7, el multitrayecto, la lluvia, la nieve húmeda y el criterio de despeje de la P.530-19. La de
capacidad comprueba los valores de la norma ETSI, su coherencia interna y la modulación adaptativa.
La de ejercicios resuelve también los niveles 5 a 13 a mano, con las fórmulas del enunciado y
constantes redondeadas, y comprueba que todas esas respuestas se aceptan (en los niveles 10 y 11,
también la tabla de pérdida, el relieve «pendiente uniforme» y que las soluciones son las que da
la app por su camino de cálculo). La de diagramas
comprueba la lectura de los cuatro formatos de archivo (con el ejemplo de la propia norma NSMA),
los diagramas de norma, las clases ETSI, la geometría de apuntamiento y la suma de ganancias con
polarización cruzada. La del objetivo de disponibilidad (1.7.2) comprueba el tiempo de corte admitido, el margen
necesario (U(F<sub>nec</sub>) = U<sub>obj</sub>), el veredicto, los avisos del límite del 0,001 % y la UIT-R F.1703 con los
ejemplos de su anexo 1. La del repetidor (1.7.3) comprueba que cada salto da exactamente lo mismo que el enlace A–B por el
camino de la app, el peor margen, la suma de indisponibilidades y los dB que faltan o sobran en los dos saltos; desde la
1.7.4, también con diagramas y apuntamiento en las antenas de A, R y B, la antena B girada en el 2.º salto, la altura mínima
con el criterio de la P.530 y la capacidad del salto más lento. La de difracción (1.7.7) comprueba que con un obstáculo el
resultado es idéntico al de la 1.7.6, reproduce el ejemplo resuelto de cuatro filos del informe NTIA TR-26-580, compara la
ec. (41)–(43) de la P.526-16 con una reescritura, la simetría A ↔ B, Epstein–Peterson, Bullington y los criterios de la app, y
las exportaciones con el repetidor (CSV, PDF de dos láminas, DXF con capas por salto y KML con R). La de la búsqueda de R
(1.7.8) comprueba la malla de la elipse, que cada posición da exactamente lo mismo que la app con R en ese punto, las alturas
mínimas (60 % y criterio completo de la P.530), el mástil máximo, el orden por cada criterio, el pasivo (desvío y Nota 1) y que
el relieve pasa al Web Worker sin cambiar nada.

---

## 17. Diagramas de radiación y apuntamiento de las antenas (desde la 1.5.3)

En *Datos*, tarjeta **«Antenas: diagramas de radiación y apuntamiento»**. Para cada antena:

- **Sin diagrama** (por defecto): la ganancia es la de la tabla en cualquier dirección, como hasta ahora.
- **De norma**: UIT-R F.1245-3 (por defecto), F.699-9, F.1336-5 o una clase de la ETSI EN 302 217-4,
  con la ganancia de la tabla y, si se quiere, el ancho de haz o el diámetro de la ficha.
- **De archivo**: el diagrama del fabricante (formatos abajo). Si el archivo trae la ganancia, la casilla
  de ganancia de la tabla la toma (a la frecuencia del enlace) y no se puede escribir en ella.
- **Apuntamiento**: «Al otro extremo» (por defecto) o acimut y elevación escritos a mano (inclinación
  mecánica). La tarjeta muestra el rumbo y la elevación hacia el otro extremo, hacia dónde apunta la
  antena, el ángulo fuera del eje, la ganancia hacia el otro extremo y la **pérdida por desapuntamiento**
  (ganancia máxima − ganancia hacia el otro extremo), con los cortes horizontal y vertical dibujados
  (botón **Ampliar**).
- **Antena B girada 90°**: polarización cruzada (pérdida de unos 24 dB con XPD de 27 dB en las dos).
- **Ver el haz en el mapa** (desde la 1.5.6): dibuja en el mapa de *Enlace* el sector del haz a −3 dB de cada antena
  con diagrama, con el ancho de su corte horizontal (calculado del diagrama), centrado en su acimut de apuntamiento y
  de la longitud del enlace. Sin diagrama, o con uno omnidireccional en el plano horizontal, no hay haz.
- **Planos** (desde la 1.5.6): los resultados del plano PDF y del perfil DXF indican el diagrama y el apuntamiento
  de cada antena, la ganancia hacia el otro extremo, la pérdida por desapuntamiento y el ancho del haz; el croquis de
  planta del PDF, la planta DXF (capa **HAZ**) y el KML dibujan el haz.
- **Candado del mapa** (1.8.3): el mapa arranca siempre bloqueado (sin memoria). Bloqueado, la rueda y un dedo hacen
  bajar la página (con un aviso); se amplía con Ctrl/⌘ + rueda y, en táctil, se mueve y amplía con dos dedos; con el
  ratón se puede arrastrar. A, B y R se colocan y arrastran igual. Vale para el mapa de cobertura y la búsqueda de R.
- **Árboles y edificios** (1.8.3, opción en Datos junto al relieve, desactivada por defecto): alturas sobre el suelo de
  la vegetación y la edificación de los MDS normalizados del IGN (PNOA-LiDAR, 1.ª cobertura, 2008–2015, malla de
  2,5 m; WCS `https://wcs-mds.idee.es/mds`, coberturas `mdsn_v025` y `mdsn_e025`), máximo cada 2 m del trazado.
  Criterio de la app: los edificios son obstáculo sólido (despeje, difracción y Longley–Rice); los árboles cuentan en
  el despeje, el punto crítico, la invasión del 60 % y la altura mínima, sin sumar pérdida (no son opacos); margen de
  crecimiento de la vegetación de 0 a 30 m. No en los ejercicios, la cobertura ni la búsqueda de R. En el perfil,
  verde y gris; en el plano PDF, el DXF (capas VEGETACION y EDIFICIOS) y el informe CSV. Módulo `js/obstaculos.js`.
- **Exageración vertical del perfil** (1.8.1): fija (×1, ×5, ×10, ×20, ×50 o ×100; ×10 de partida) o **Automática**.
  Con una fija, la escala horizontal es la mayor normalizada con la que caben el salto y su desnivel exagerado, y la
  vertical, la horizontal entre la exageración. La automática (criterio de la app) elige la mayor escala vertical
  normalizada (1:100 a 1:2.000.000) con la que el perfil ocupa como mucho el 80 % de la altura del dibujo y escribe la
  exageración que resulta; el perfil DXF usa la del PDF del papel elegido (con R, la menor de los dos saltos). Si con una
  fija el perfil va a ocupar menos de la cuarta parte de la altura, la app lo avisa y sugiere la automática.

El presupuesto usa la ganancia de cada antena hacia el otro extremo (y la pérdida por polarización),
y *Cálculos* explica el paso. En modo ejercicio la tarjeta se oculta y no se usa, salvo en los niveles 10 y 11
(apartado 11), en los que se usa y se ve al pulsar *Comprobar resultados*. Al **compartir**, un
diagrama de norma viaja con sus parámetros; uno de archivo no (el código QR sería muy denso): viaja la
ganancia ya calculada hacia el otro extremo, de modo que el enlace A–B da el mismo resultado, y quien lo
abre ve un aviso. Desde la 1.5.5 los mapas de cobertura usan el diagrama de A (apartado 9).

**Archivos que se pueden cargar**
- **MSI/Planet** (`.msi`, `.pln`): la ganancia (`GAIN`) se toma en dBd si no indica la unidad, como
  establece el formato (+2,15 dB para pasar a dBi). Los valores son atenuaciones positivas. Plano
  horizontal: 0° = eje, sentido horario. Plano vertical: 0° = eje hacia el horizonte, 90° = hacia el
  suelo, 270° = hacia el cielo.
- **Radio Mobile** (`.ant`): 720 valores relativos; 360 del plano horizontal y 360 del vertical
  (la línea 361 es el cénit y la 451, el eje). No guarda la ganancia: se usa la de *Datos*.
- **NSMA WG16.99.050 / TIA-804-B** (`.adf`): los de las antenas de microondas de los fabricantes
  (cortes H/AZ y V/EL, copolares y contrapolares, una o varias frecuencias). Se usa la frecuencia
  más próxima a la del enlace y la ganancia de la ficha a esa frecuencia.
- **CSV o TXT propio**, para escribir un diagrama a mano o desde una hoja de cálculo:

```
NOMBRE;Parábola 0,6 m
GANANCIA;30,5
FRECUENCIA;5800
CORTE;H
-180;-40
0;0
10;-3,5
180;-40
CORTE;V
0;0
5;-3
POLARIZACION;X
0;-28
```

  Cada línea de datos es «ángulo;dB» (coma decimal; también vale el tabulador, o «,» con punto
  decimal). Los dB son relativos al máximo (0 dB en el eje, negativos fuera); con `UNIDADES;dBi`
  son ganancias absolutas. Corte H: acimut (positivo a la derecha). Corte V: elevación (positiva
  hacia arriba; ±180° es detrás). `POLARIZACION;X` empieza el corte contrapolar. Si solo hay un
  corte, se usa también como el otro (antena de simetría circular).

**Diagramas de norma** (sin archivo, con la ganancia y, si se quiere, el ancho de haz de la ficha):
UIT-R F.1245-3 (diagrama medio, por defecto), F.699-9 (envolvente de referencia), F.1336-5
(omnidireccional, sectorial y de baja ganancia) y las clases de antena de la ETSI EN 302 217-4
V2.2.1. La norma ETSI no define la envolvente por debajo de 5°: allí se usa el lóbulo principal y el
primer lóbulo lateral de la F.699-9.

**Cómo se calcula la ganancia hacia el otro extremo**
- Elevación con la que se ve el otro extremo, en la Tierra de radio k·R de *Datos* (exacta en la
  esfera; para ángulos pequeños, θ ≈ Δh/d − d/(2kR)).
- Antena «apuntada al otro extremo» (por defecto) o con acimut y elevación escritos a mano.
- Con dos cortes de archivo, la ganancia en una dirección cualquiera se obtiene con la
  interpolación ponderada de Gil et al. (2001); con los diagramas de norma, con el ángulo real
  fuera del eje.
- Antena B girada 90° (polarización cruzada): UIT-R F.699-9, recomienda 7.1, con los cortes
  contrapolares del archivo o, si no los hay, con una XPD de 27 dB (editable).

---

## 18. Vista básica (desde la 1.5.4)

Pensada para el **nivel de Grado Medio de Formación Profesional** (desde la 1.7.7 el rótulo es genérico; antes decía
«1.º IT»). Es la misma app: se activa y desactiva con el botón **«Vista básica»** de la cabecera (en el móvil,
«Básica»), junto a *Modo ejercicio*, y el dispositivo la recuerda.

| Se ve | Queda oculto (no se borra) |
|---|---|
| Mapa A–B, distancia y rumbo | Longley–Rice y sus parámetros |
| Perfil con la línea de visión, la 1.ª zona de Fresnel y el 60 % | Disponibilidad (UIT-R P.530) y gases |
| Presupuesto sencillo: potencia, ganancias, pérdidas de cada lado, nivel recibido y margen | Capacidad según la modulación |
| Difracción del relieve (UIT-R P.526-16, uno o dos obstáculos; solo el número de obstáculos y la pérdida total) | Detalle de la línea y de cada accesorio (se usa su total); detalle y comparación de métodos de la difracción |
| Altura mínima con el 60 % de r₁ | Criterio de despeje de la P.530 |
| Antenas: orientación (rumbo y elevación), pérdida por desorientación, «antena B girada 90°» y el haz en el mapa | Diagramas de archivo y de otras normas, XPD |
| Mapa de cobertura (con espacio libre + difracción; con la directiva típica de A, si la tiene) | «Usar Longley–Rice» de la cobertura |
| Ejercicios de los niveles 1 a 4, 11 (orientar una antena) y 12 (enlace con repetidor), y ejercicios con el mapa de cobertura | Niveles 5 a 10 y 13 |

- **Cálculo:** en la vista básica se calcula siempre en **espacio libre con la difracción** del relieve (apartado 22),
  sin gases y con el criterio del 60 %. Lo que esté elegido en la vista completa (Longley–Rice, gases, criterio de la
  P.530, tarjetas de disponibilidad y capacidad) se conserva y vuelve al desactivarla. Una nota en *Datos* dice qué
  hay elegido allí.
- **Antenas:** cada antena es «la misma ganancia en todas las direcciones» (sin diagrama) o **«directiva típica»**
  (diagrama de la UIT-R F.1245-3 con la ganancia de la tabla). Al orientar a mano una antena sin diagrama, pasa sola a
  directiva típica, porque si no la pérdida por desorientación sería siempre 0. Un diagrama elegido en la vista
  completa se mantiene y se usa. Los cambios que se hagan aquí (tipo de antena, orientación) se ven también en la
  vista completa.
- **Enlaces y QR:** lo que se cree en la vista básica (*Compartir*, *Código QR*, ejercicios aleatorios y de cobertura,
  y el QR de «La app») lleva `vista=basica` y abre la app directamente en la vista básica, también en un móvil que no
  la haya usado nunca. Los enlaces creados en la vista completa no cambian la vista del que los abre.
- Si un alumno abre en la vista básica un ejercicio de los niveles 5 a 10 o 13, la app pasa a la vista completa y lo avisa.
- El nivel 11 (desde la 1.5.7) está pensado para el apuntamiento de antenas: al comprobar se abre la tarjeta «Antenas: orientación y
  polarización» con la antena B orientada a mano, y se sigue en la vista básica.


---

## 19. Radiolín, el asistente (desde la 1.7.0)

El botón **«Ayuda»** (la torreta con ese rótulo desde la 1.8.5), al final de la barra de pestañas, abre **Radiolín**:
responde preguntas sobre el uso de la app y sobre radioenlaces con la base de conocimiento revisada por el autor y con
los apartados del manual (anexo E).

- **Presentación (1.8.5)**: la primera vez que se abre la app en un dispositivo, Radiolín se abre solo con un saludo
  («estoy aquí para ayudarte en tus comienzos»). Se guarda la marca `radioenlace-radiolin-presentado` en localStorage
  para no repetirlo. No se presenta en un ejercicio compartido (`?g=`), en modo ejercicio ni con otra ventana abierta (se
  presentará la próxima vez); tras una actualización tampoco: lo ofrece el aviso de novedades («Abrir Radiolín»).

- **Sin conexión y sin IA externa**: busca en `datos/radiolin.json`, que el service worker guarda al instalar.
- **Privacidad**: la pregunta no sale del dispositivo ni se guarda. GoatCounter solo cuenta, sin texto, que se abre,
  que una pregunta no encuentra respuesta, que se usa «Llévame ahí» y que se ha presentado solo (1.8.5).
- **Nunca inventa**: si no está seguro pregunta «¿Te refieres a…?»; si no sabe, lo dice y propone apartados del manual.
- **Vista básica y modo ejercicio**: respeta la vista (también desde un enlace o un QR) y en modo ejercicio no da los
  resultados del enlace.
- **Para cambiar lo que sabe**: se edita la hoja «Radiolín · Base de conocimiento», se descarga en .xlsx o .csv y se
  ejecuta en el kit `python3 herramientas/asistente/generar_kb.py app hoja.xlsx` (valida todo antes de escribir).
  `generar_manual.py` la regenera también al reimprimir el manual. Textos, sugerencias y sinónimos: `js/radiolin.config.js`.


---

## 20. Enlace con repetidor A–R–B: activo (desde la 1.7.4) y pasivo (desde la 1.7.6)

Un **repetidor activo** recibe la señal de A, la regenera y la vuelve a transmitir hacia B. Para usarlo, marca
**«Con repetidor R»** (pestaña *Enlace*, bajo el mapa, o *Datos*): R aparece a mitad de camino; elige **R** en «Mover» y
toca el mapa (o escribe sus coordenadas en *Datos*). En *Datos* se elige el tipo: **activo** (por defecto) o **pasivo**
(§ 20.1). Desde la 1.7.6 el activo también se calcula en la **vista básica**, con la potencia de A, la frecuencia del
enlace y la sensibilidad de *Datos* (el umbral, la potencia y la frecuencia propios de R, los gases, Longley–Rice y la
disponibilidad detallada quedan en la vista completa); un repetidor pasivo guardado no se aplica en la básica (se calcula
el enlace directo A–B y la nota de *Datos* lo dice).

| Dato de R (pestaña *Datos*) | Para qué sirve |
|---|---|
| Altura, ganancia y pérdidas de la **antena hacia A** | Receptor del 1.er salto (A → R) |
| Altura, ganancia y pérdidas de la **antena hacia B** | Transmisor del 2.º salto (R → B) |
| Umbral del receptor de R | Sensibilidad del 1.er salto (vacío: la de *Datos*) |
| Potencia de R | Potencia del 2.º salto (vacío: la de A) |
| Frecuencia del 2.º salto | Vacío: la del enlace |

- **Cada salto es un enlace completo** y se calcula exactamente igual que el enlace A–B (perfil propio, Fresnel,
  difracción o Longley–Rice, gases, antenas, P.530 con el clima de su punto medio y altura mínima): las pruebas lo
  comprueban número a número.
- **Perfiles**: el selector **«Salto 1 · A–R | Salto 2 · R–B»** cambia el perfil, los deslizadores, la altura mínima
  («Aplicar» pone la altura de la antena de ese salto) y las tarjetas de *Cálculos*. Con los relieves teóricos, el
  obstáculo está a d km de A a lo largo de A–R–B y la pendiente uniforme va de la cota de A a la de B pasando por R.
- **Resultado del enlace**: el margen es el del **peor salto**; la indisponibilidad, la **suma** de las de los dos saltos
  (U = U₁ + U₂), frente al objetivo de *Datos* (con la UIT-R F.1703, con la longitud A–R–B completa); los dB que faltan
  o sobran son los mismos **en cada salto**; la capacidad es la del **salto más lento** (para cada modulación,
  U = U₁ + U₂). Todo en el *Resumen*, en la tarjeta «Enlace con repetidor activo A–R–B» y en *Cálculos paso a paso*.
- **Antenas**: la tarjeta *Antenas* muestra también las dos de R, con diagrama y apuntamiento; A y B apuntan a R. La
  antena B girada 90° es la del 2.º salto.
- **Compartir**: el enlace y el QR llevan R (solo si está activo) y el objetivo de disponibilidad (si no es el de por
  defecto). Los ejercicios aleatorios y de cobertura no llevan repetidor, salvo los niveles 12 y 13 (desde la 1.7.9), que
  lo ponen en la recta A–B.
- **Exportaciones con R (desde la 1.7.7, R8)**, con el criterio de cada exportación sin repetidor:
  - **Informe CSV**: la cabecera del enlace (A → R → B, tipo, longitud A–R–B y posición de R); cada salto (o tramo) con sus
    apartados de siempre y su nombre delante («Salto 1 (A → R) · …»; en ese bloque, «A» y «B» son los extremos del salto);
    después, el enlace: los pasos de la combinación, el objetivo, la capacidad y la evaluación, y las fuentes una sola vez.
    En el pasivo, los tramos no dan potencia emitida (el 2.º), PIRE, potencia recibida, margen ni evaluación propios: están
    en el presupuesto único del enlace.
  - **Perfil CSV**: los dos saltos seguidos, con dos columnas más (salto y distancia desde A por el recorrido A–R–B).
  - **Plano PDF**: dos láminas, una por salto (o tramo), con la planta A–R–B (el salto de la lámina resaltado) y los
    resultados del salto y del enlace.
  - **Perfil DXF**: los dos perfiles uno detrás de otro (eje X desde A por A–R–B), cada salto en sus capas (TERRENO_S1,
    TERRENO_S2…). **Planta DXF** y **KML**: A, R y B, el trazado A–R–B y el punto crítico de cada salto.

### 20.1 Repetidor pasivo de dos antenas espalda con espalda (desde la 1.7.6)

Dos antenas en R unidas por un latiguillo (cable corto y conectores), sin equipos: la que mira a A capta la señal y la
que mira a B la vuelve a radiar, **sin amplificarla ni regenerarla**. Es **un solo enlace** de A a B, con la frecuencia y
la potencia de *Datos* y un solo receptor (B). En *Datos*, con el pasivo: alturas y ganancias de las dos antenas de R y
las **pérdidas del latiguillo y los conectores** entre ellas (l_c, 0 dB por defecto); las pérdidas de cada lado, el
umbral, la potencia y la frecuencia propios de R no se usan. Los perfiles se llaman **tramos** («Tramo 1 · A–R | Tramo 2
· R–B»). Criterios (cada uno se explica en *Cálculos paso a paso*):

| Qué | Cómo se calcula | Fuente o criterio |
|---|---|---|
| Presupuesto | P_R = P_A − l_A + G_A − L₁ − J₁ + G_R,A (bornes de la antena de R hacia A); P_B = P_R − l_c + G_R,B − L₂ − J₂ + G_B − l_B. L₁ y L₂ con el modelo, los gases y L_pol de cada tramo; J₁ y J₂, la difracción de cada perfil (en espacio libre) | Un solo presupuesto, como lo calculan las instaladoras y los programas de planificación (Pathloss) |
| Margen y veredicto | **Uno solo, en B**: M = P_B − umbral de B; el veredicto con ese margen y el peor despeje de los dos tramos. En el presupuesto del tramo 1 no hay margen (no hay receptor en R) | — |
| Margen F de la P.530 | El mismo presupuesto con la pérdida de cada tramo al 50 % del tiempo | Como en el enlace directo |
| Multitrayecto | P.530-19 § 2.3.1 en **cada tramo** (su longitud, sus alturas, su inclinación, K y dN75 de su punto medio) con el **F de todo el enlace**; p_mp = p_mp1 + p_mp2. Un tramo de 5 km o menos no se calcula (como el enlace directo) | La P.530 no trata el multitrayecto de los pasivos: criterio de Pathloss (suma de la probabilidad de cada tramo), coherente con el § 2.3.7 (varios vanos: la suma es una cota superior) |
| Lluvia | Un solo trayecto de **d = d₁ + d₂** (ec. 98) con R0,01, h0 y P0 del punto medio del recorrido A–R–B, la inclinación de A a B y la misma polarización en los dos tramos. Si el **desvío en R** (180° menos el ángulo A–R–B) supera **5°**, Nota 1 del § 2.4.6.4.1: media de A0,01 con r(d₁ + d₂) y con r(d_AB), la recta A–B | P.530-19 § 2.4.6.4.2 (antenas espalda con espalda con la misma polarización) → § 2.4.6.4.1. El umbral de 5° es de la app; el manual de la UIT sobre radioenlaces fijos dice que la corrección de la Nota 1 no está comprobada |
| Indisponibilidad | U = p_mp1 + p_mp2 + p_lluvia frente al objetivo de *Datos* (con la F.1703, longitud d₁ + d₂); **un solo** margen necesario (no «en cada salto») | P.530 § 7, como el enlace directo |
| Capacidad | La tabla del único receptor (umbral de B, frecuencia del enlace) con la U del pasivo para cada modulación | — |
| Comparación | Ganancia neta del pasivo frente a un trayecto directo A–B despejado en espacio libre: G_R,A + G_R,B − l_c − [L(d₁) + L(d₂) − L(d_AB)] | Cifra clásica de los pasivos: solo compensan con antenas grandes en R y un tramo corto |

La tarjeta *Disponibilidad* muestra el tramo elegido con el F del enlace (su multitrayecto); su lluvia es solo de
referencia. Con Longley–Rice a un porcentaje de tiempo distinto del 50 %, sumar las pérdidas de los dos tramos a ese
porcentaje es una aproximación conservadora (lo dice el paso del margen). El enlace compartido, el QR, los datos
guardados y el proyecto en archivo llevan el tipo y el latiguillo.


---

## 21. Proyecto en archivo (desde la 1.7.5)

En *Descargas*, tarjeta **Proyecto**:

- **Guardar proyecto** descarga un archivo `NombreA-NombreB_aaaa-mm-dd.radioenlace.json` con **todo** lo que tienes en la app:
  puntos y nombres, datos, pérdidas de línea y accesorios, diagramas de las antenas (también los de archivo, completos),
  apuntamiento, repetidor, objetivo, datos climáticos propios, capacidad, opciones del mapa de cobertura y la vista (básica o
  completa). No lleva el relieve (se vuelve a descargar, o se toma de lo guardado sin conexión) ni el mapa de cobertura
  calculado (basta pulsar «Calcular»).
- **Abrir proyecto…** lo carga, en este o en otro dispositivo, también sin conexión. Antes pregunta si quieres guardar lo que
  tienes ahora. Un archivo de una versión anterior se abre completando lo que falte; uno dañado, de otra app o de una versión
  más nueva no se abre y no borra nada.
- **Ejercicios**: un alumno puede guardar un ejercicio a medias (su identificador y sus respuestas; nunca la solución, que se
  genera en el dispositivo) y continuarlo otro día con «Abrir proyecto…».
- La app sigue guardando sola el último trabajo en el dispositivo: el archivo sirve para tener varios proyectos, copias o
  pasarlos a otro equipo. Es texto JSON legible; no se envía a ningún sitio.

**Nombres de los puntos de los ejemplos.** Si mueves A o B más de 500 m del sitio que tiene en el ejemplo (Talavera → Cerro
Cruces o el teórico), deja de llamarse como en el ejemplo y pasa a «A» o «B»; ponle tu nombre en *Datos* (fila «Nombre»). Un
nombre que hayas escrito tú no se cambia. Con los puntos movidos, el informe CSV ya no dice que es el ejemplo (muestra el enlace
con tus nombres) y *Cálculos* deja de mostrar su enunciado.

---

## 22. Difracción de varios obstáculos (desde la 1.7.7)

Sin Longley–Rice (con él, el relieve ya está en su pérdida y manda el ITM), la app busca en el perfil todos los obstáculos y
combina los dos que manda la norma. Se calcula igual en el enlace A–B y en cada salto o tramo del repetidor; la cobertura y
los ejercicios siguen con el obstáculo principal (sus resultados no cambian).

| Qué | Cómo | Norma o criterio |
|---|---|---|
| Obstáculos | Cada grupo de puntos seguidos del perfil con ν > −0,78 respecto a la línea A–B (relieve + curvatura con la k de *Datos*) es un obstáculo, con la cima en su punto de mayor ν | Criterio de la app (la misma idea que la § 4.4 de la P.526-16 para los puntos consecutivos de una obstrucción) |
| Un obstáculo | J = J(ν), ec. (26) y (31): **idéntico** a las versiones anteriores | UIT-R P.526-16 § 4.1 |
| Dos o más | Principal M: el de mayor h/r; secundario: de los demás, el de mayor ν' sobre su subtrayecto (A–M o M–B). J = L₁ + L₂ − T_c, con T_c = [12 − 20·log(2/(1 − α/π))]·(q/p)^(2p) | **Norma**: UIT-R P.526-16 § 4.3, fig. 12, ec. (41)–(43), **limitada a dos filos** (aprobado el 09-12-2026). Elegir el secundario como Deygout: criterio de la app |
| Más de dos | No entran en el cálculo: se marcan en gris en el perfil y el veredicto lo dice | La norma combina como máximo dos filos |
| Casos límite | Si el secundario no corta la línea A–B (q ≤ 0), no se resta T_c; la pérdida de los dos filos no baja de la del principal solo | Criterios de la app (la ec. 41 está pensada para dos filos que obstruyen) |
| Comparación (didáctica, no entra en el margen) | Epstein–Peterson con L_c (ec. 39–40, válida si L₁ y L₂ > 15 dB), Deygout sin corrección (L₁ + L₂) y Bullington (§ 4.5.1, ec. 49–57) con su corrección 10 + 0,02·d y sin ella | Tendencias: NTIA TR-26-580 (DeMinco, McKenna y Johnk, 2025): Deygout sobrestima, Epstein–Peterson subestima y Bullington es el más optimista |

La corrección «10 + 0,04·D» de un Deygout de tres filos era de la P.526-11 (2009, § 4.4.2, ec. 51) y la UIT la retiró en la
P.526-12; la P.526-16 vigente usa, para el método general, Bullington con 10 + 0,02·d. En *Cálculos* se ven cada obstáculo
(distancias a A y a B, h, ν y J), el secundario, T_c y el total, y la tabla de métodos; en la vista básica, solo el número de
obstáculos y la pérdida total. El perfil, el PDF y el DXF marcan el obstáculo secundario y la recta de su subtrayecto.

## 23. Búsqueda automática de la posición de R (desde la 1.7.8)

En *Datos › Repetidor R*, «Buscar la mejor posición de R» estudia unas 600 posiciones y propone las 5 mejores, numeradas en
el mapa y en una tabla. «Aplicar» pone R en una de ellas con las alturas de la tabla (el enlace da exactamente el margen y la
indisponibilidad de la fila) y «Deshacer» la devuelve a donde estaba. Si se cambia un dato, la tabla avisa de que está
desactualizada. No aparece en el modo ejercicio (daría la solución) ni con los relieves teóricos del obstáculo y la pendiente.

| Qué | Cómo | Norma o criterio |
|---|---|---|
| Zona | Elipse con focos en A y B: d₁ + d₂ ≤ 1,3·d; ningún salto por debajo del 10 % de d; malla regular orientada según A–B de unas 600 posiciones (paso ≥ 100 m), coordenadas con 6 decimales | Criterio aprobado por el autor (09-12-2026), habitual en los programas de planificación |
| Relieve | Las teselas fijas del MDT25 del IGN de toda la zona (y Copernicus donde falte), descargadas una vez con confirmación (zonas y MB estimados) y guardadas para usar sin conexión; cada salto con el mismo perfil que la app | Criterio de la app (el mismo relieve que el perfil y la cobertura) |
| Altura mínima en R | La de cada antena de R para el despeje de *Datos*, con la fórmula cerrada de la app (salto 1: R es el extremo B con A fija; salto 2: R es el extremo A con B fija), redondeada hacia arriba al decímetro; 3 m como mínimo | **Norma**: UIT-R P.530-19 § 2.2.2 (60 % de r₁) o el criterio completo del § 2.2.2.1. Redondeo y 3 m: criterio de la app |
| Descartes | Mástil de más del máximo (30 m por defecto, editable); saltos de más de 80 km (límite del MDT25 en la app); posiciones sin relieve | Criterio de la app |
| Enlace en cada posición | Con esas alturas, el cálculo completo de la app (saltos, combinación del activo o presupuesto único del pasivo, P.530 y objetivo) | El de *Cálculos* (norma de cada paso) |
| Orden | Primero visión directa con mástil ≤ máximo; después, menor indisponibilidad total (por defecto; sin los mapas de la UIT pasa al margen), mayor margen o menor mástil; a igualdad, mástil más bajo y recorrido más corto | Criterio de la app |
| Pasivo | Columna del desvío en R; por encima de 5° la lluvia usa la Nota 1 | UIT-R P.530-19 § 2.4.6.4.1, Nota 1 (5°: criterio de la app) |
| Vista básica | Solo visión directa (60 %) y mástil más bajo; tabla con el veredicto | Criterio de la app |

El cálculo va en Web Workers (uno en el móvil), se puede cancelar y no bloquea la pantalla; sin workers de módulo se hace en la
página por tandas. **El modelo del terreno no ve los accesos, los permisos, la propiedad, los edificios ni la vegetación**: cada
posición se comprueba sobre el terreno. La búsqueda cuenta el evento `repetidor-buscado` (sin datos del enlace).

---

Datos: © Instituto Geográfico Nacional (IGN) · CNIG; © colaboradores de OpenStreetMap;
Copernicus DEM GLO-90 (ESA) vía Open-Meteo. Mapas climáticos: © UIT (Recomendaciones
UIT-R P.530-19, P.836-6, P.837-8, P.839-4 y P.1510-1). Modelo Longley–Rice traducido de la
implementación de referencia del NTIA/ITS (dominio público). Herramienta didáctica
inspirada en el flujo de trabajo de Radio Mobile; no comparte código con él.
