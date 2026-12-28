// Páginas para buscadores de las herramientas de diseño y CAM (/mx/programas/...).
// Las herramientas son aplicaciones (no tienen texto que Google pueda leer):
// estas páginas explican qué hace cada una con las palabras que la gente busca,
// con pasos, lo que incluye, precio y preguntas frecuentes, y llevan a la
// herramienta. Todo lo que dicen existe hoy en el sitio.

export type Programa = {
  slug: string
  titulo: string // <title> y H1
  meta: string
  intro: string
  herramienta: { nombre: string; href: string; boton: string }
  pasos: { t: string; d: string }[]
  incluye: string[]
  precio: string
  preguntas: { p: string; r: string }[]
  palabras: string[]
}

const CREDITOS =
  "Diseñar, editar en 3D, ver medidas, costo y presupuesto y mandar a maquilar es gratis. Pagas al bajar los archivos para fabricar: cada diseño (mueble suelto, proyecto o cocina), 10 créditos ($50 MXN); con plan Taller, Pro o Industrial va incluido. Al abrir tu cuenta recibes 10 créditos de regalo y un diseño que ya pagaste no se vuelve a cobrar."

export const PROGRAMAS: Programa[] = [
  {
    slug: "diseno-de-cocinas-integrales",
    titulo: "Programa para diseñar cocinas integrales gratis en línea",
    meta: "Diseña tu cocina integral recta, en L o en U con isla, ventanas y electrodomésticos. Despiece, planos de taller y archivos para router CNC.",
    intro:
      "Arma la cocina en el cuarto: pared recta, en L o en U, con isla, ventanas, puertas, refrigerador, estufa o parrilla y lavavajillas. El programa pone esquineros, deja libre donde hay puertas, el fregadero bajo la ventana y saca el despiece de cada gabinete listo para cortar en melamina o MDF.",
    herramienta: { nombre: "Cocina integral", href: "/cam/muebles", boton: "Diseñar mi cocina gratis" },
    pasos: [
      { t: "Mide el cuarto", d: "Escribe el largo de las paredes, dónde están la ventana y la puerta, y si quieres isla, refri y estufa." },
      { t: "Ajusta en 3D", d: "Ves la cocina en el cuarto y la editas pared por pared: medidas, frentes, tiradores, herrajes y material." },
      { t: "Baja todo para fabricar", d: "Lista de corte, acomodo en hojas, planos de taller, etiquetas con QR y DXF para tu router o para mandarlo a un taller." },
    ],
    incluye: [
      "Cocina recta, en L o en U, con isla y pasillo",
      "Esquineros ciegos, alacena y gabinetes altos que respetan las ventanas",
      "Parrilla con su recorte en la cubierta, refrigerador, estufa, lavavajillas y campana",
      "Minifix, confirmat, taquete o tu propio herraje con sus barrenos",
      "Frentes lisos, shaker, estriados o con vidrio; jaladera, Gola, uñero o push",
      "Costo del material, cotización para tu cliente en tu Cotizador y planos de taller",
    ],
    precio: CREDITOS,
    preguntas: [
      { p: "¿Es gratis diseñar la cocina?", r: "Sí. Diseñar, verla en 3D, sacar el costo y el presupuesto para tu cliente no cuesta. Sólo pagas créditos al bajar los archivos para fabricar." },
      { p: "¿Sirve para melamina?", r: "Sí: melamina blanca, gris, roble o nogal, MDF y triplay, con canto de PVC en las orillas del frente y la lista de corte con el canto marcado." },
      { p: "¿Qué necesito para cortarla?", r: "Un router CNC, o mandas los archivos a un taller de HETNA. También puedes usar la lista de corte en una seccionadora y barrenar a mano con los planos." },
      { p: "¿Puedo guardar el diseño y cambiarlo después?", r: "Sí. Con tu cuenta guardas hasta 50 diseños gratis y los vuelves a abrir para cambiar medidas o fabricarlos otra vez." },
    ],
    palabras: ["cocina integral", "diseño de cocinas", "cocina en L", "cocina en U", "despiece"],
  },
  {
    slug: "despiece-de-muebles-de-melamina",
    titulo: "Despiece de muebles de melamina con lista de corte y canto",
    meta: "Gabinetes, roperos, libreros, cómodas y burós a tu medida: despiece, lista de corte con canto, acomodo en hojas y DXF para CNC.",
    intro:
      "Elige un mueble del catálogo o de la biblioteca de cocina, cambia ancho, alto y fondo, y sale el despiece completo: cada pieza con su medida, canto, barrenos de herrajes y ranura de fondo, acomodadas en hojas de 2440 × 1220 para gastar menos material.",
    herramienta: { nombre: "Muebles de melamina", href: "/cam/muebles?modo=avanzado", boton: "Hacer mi despiece gratis" },
    pasos: [
      { t: "Elige el mueble", d: "Gabinete bajo o alto, alacena, ropero, librero, cómoda, buró, zapatera o mueble de TV." },
      { t: "Ponle tus medidas", d: "Ancho, alto, fondo, grosor del tablero, repisas, cajones, puertas y herrajes." },
      { t: "Baja el despiece", d: "Lista de corte con canto, acomodo en hojas, planos con barrenos y etiquetas para cada pieza." },
    ],
    incluye: [
      "Lista de corte con medidas finales y canto por orilla",
      "Acomodo en hojas con veta y separación de la fresa",
      "Barrenos de minifix, confirmat, taquete, bisagras y correderas",
      "Repisas movibles con barrenos del sistema 32",
      "Planos de taller y etiquetas con QR por pieza",
      "Costo de material con tus precios por hoja y por metro de canto",
    ],
    precio: CREDITOS,
    preguntas: [
      { p: "¿La lista de corte trae el canto?", r: "Sí: cada pieza dice cuántas orillas largas y cortas llevan canto, y el plano lo marca." },
      { p: "¿Cuántas hojas voy a usar?", r: "El acomodo en hojas lo calcula por material y grosor, con la veta y la separación de tu fresa." },
      { p: "¿Puedo usar mis propios herrajes?", r: "Sí. En la biblioteca de herrajes ajustas diámetros, profundidades, separaciones y precio, o creas uno nuevo." },
    ],
    palabras: ["despiece de muebles", "lista de corte melamina", "planos de muebles"],
  },
  {
    slug: "mueble-desde-una-foto",
    titulo: "Convierte la foto de un mueble en piezas listas para CNC",
    meta: "Sube la foto, boceto o plano de un mueble y la IA lo convierte en piezas a tu medida, con uniones, vistas en 3D y archivos para router.",
    intro:
      "Sube la foto o el boceto de un mueble de tablero y la IA lo convierte en piezas a escala. Lo ves armado en 3D, cambias medidas, uniones (caja y espiga, dedos o herrajes) y bajas los archivos para cortarlo.",
    herramienta: { nombre: "Mueble desde imagen", href: "/cam/muebles?modo=foto", boton: "Abrir el estudio para subir mi foto" },
    pasos: [
      { t: "Sube la imagen", d: "Foto, boceto a mano o plano. Si la imagen no sirve, se regresan los créditos." },
      { t: "Ajusta en 3D", d: "Medidas totales, grosor, uniones, puertas, cajones, repisas y huecos, con vistas de frente, lado y arriba." },
      { t: "Baja las piezas", d: "DXF, planos de taller, etiquetas o mándalo directo al CAM de HETNA." },
    ],
    incluye: [
      "Caja y espiga, uniones de dedos para láser o herrajes",
      "Alivios de cabeza de fémur o en T para que embone",
      "Vistas estándar y rayos X para revisar barrenos",
      "Envío al CAM 2D para sacar el G-code de tu máquina",
    ],
    precio: "Leer la imagen con IA cuesta 2 créditos (se regresan si no sirve). Diseñar y editar es gratis; bajar los archivos, $50 MXN cada diseño (incluido con plan de taller).",
    preguntas: [
      { p: "¿Qué tipo de muebles reconoce?", r: "Muebles de tablero plano a escuadra: libreros, repisas, mesas, bancos, exhibidores y gabinetes. Las curvas se aproximan con rectángulos." },
      { p: "¿Necesito saber dibujar en CAD?", r: "No. La foto se convierte en piezas y todo lo demás se cambia con números y botones." },
    ],
    palabras: ["foto a mueble", "mueble con IA", "piezas para CNC"],
  },
  {
    slug: "molduras-y-tallados-cnc",
    titulo: "Molduras y paneles tallados para router CNC",
    meta: "Diseña molduras con perfil de fresa y paneles con marco y centro tallado. STL para desbaste y acabado, DXF para tallar en V y envío al Laboratorio CAM.",
    intro:
      "Elige el perfil de la moldura (media caña, bocel, gola, romana, clásica) o un panel con marco moldurado y centro tallado (rosetón, estrella, rombos o tu imagen). Lo ves en 3D y lo mandas al Laboratorio CAM para sacar el desbaste y el acabado.",
    herramienta: { nombre: "Molduras y tallados", href: "/cam/accesorios?modo=molduras", boton: "Diseñar una moldura" },
    pasos: [
      { t: "Elige el perfil o el tallado", d: "Medidas de la moldura o del panel, ancho del marco y profundidad del tallado." },
      { t: "Revísalo en 3D", d: "El programa te dice la curva más cerrada para que elijas la fresa de bola correcta." },
      { t: "Mándalo a maquinar", d: "STL al Laboratorio CAM 3-5 ejes o DXF al CAM 2D." },
    ],
    incluye: ["Perfiles de moldura de fresa", "Paneles tallados para puertas", "Tallado a partir de tu imagen", "STL, DXF, SVG y PDF"],
    precio: "Ver y diseñar es gratis. Bajar los archivos o mandarlos al Laboratorio: moldura 1 crédito, panel tallado 2 créditos.",
    preguntas: [{ p: "¿Qué fresas necesito?", r: "Una recta para desbastar y una de bola para el acabado; el programa te dice el radio más cerrado del perfil." }],
    palabras: ["molduras cnc", "tallado cnc", "panel tallado"],
  },
  {
    slug: "generador-de-gcode-ncstudio-richauto-syntec",
    titulo: "Generador de G-code para NcStudio, Richauto DSP y Syntec",
    meta: "Sube tu DXF y saca el G-code para tu router CNC: NcStudio (Weihong), Richauto DSP, Syntec, Mach3, GRBL y LinuxCNC. Gratis y en el navegador.",
    intro:
      "El CAM Studio 2D convierte tu DXF en G-code para los controladores más comunes en los routers que se venden en México. Elige el material y la fresa, mira la trayectoria simulada y descarga el programa.",
    herramienta: { nombre: "CAM Studio 2D", href: "/cam/subir", boton: "Subir mi DXF" },
    pasos: [
      { t: "Sube tu DXF o SVG", d: "Elige material, espesor y tu máquina (o el controlador)." },
      { t: "Elige las operaciones", d: "Corte con pestañas, perfilado, cajeado, grabado en V, barrenado, roscado, incrustaciones o láser." },
      { t: "Simula y descarga", d: "Ves la trayectoria y el material quitado, el tiempo y el costo, e imprimes la hoja de trabajo para el operador." },
    ],
    incluye: [
      "NcStudio (Weihong), Richauto DSP (A11/A18), Syntec, Mach3, GRBL, LinuxCNC y láser GRBL",
      "Alivios de hueso o en T en esquinas interiores",
      "Cambiador automático de herramientas (M6)",
      "Copias y acomodo en la hoja, rampa de entrada y pestañas",
      "Plantillas por material y hoja de trabajo imprimible",
      "Cotizar el trabajo con tus tarifas",
    ],
    precio: "Calcular y simular es gratis y sin cuenta. La descarga del programa entra en el cupo de tu plan.",
    preguntas: [
      { p: "¿Funciona con el Richauto DSP?", r: "Sí. El archivo sale sin comentarios, como lo pide el DSP. Como el DSP no pausa a mitad del programa, se hace un programa por fresa." },
      { p: "¿Y con NcStudio?", r: "Sí, con el formato y fin de línea que lee NcStudio, y pausa para cambiar la fresa." },
      { p: "¿Tengo que instalar algo?", r: "No. Todo corre en el navegador, desde la computadora del taller o el celular." },
    ],
    palabras: ["gcode ncstudio", "richauto dsp", "syntec", "dxf a gcode"],
  },
  {
    slug: "planos-de-taller-y-presupuesto-de-muebles",
    titulo: "Planos de taller, etiquetas y presupuesto para muebles",
    meta: "Saca los planos de taller con vistas acotadas, la lista de corte, etiquetas con QR y la cotización para tu cliente, que queda en tu Cotizador.",
    intro:
      "Del mismo diseño salen los planos de taller (vistas de frente, lado y planta acotadas, lista de corte y un plano por pieza con sus barrenos), etiquetas con QR para cada pieza y la cotización para tu cliente con tu margen, que queda en tu Cotizador con su folio.",
    herramienta: { nombre: "Muebles y cocinas", href: "/cam/muebles?modo=avanzado", boton: "Hacer mi presupuesto" },
    pasos: [
      { t: "Diseña el mueble o la cocina", d: "Con tus medidas, material y herrajes." },
      { t: "Pon tus precios", d: "Precio por hoja, por metro de canto, herrajes, mano de obra y utilidad." },
      { t: "Manda la cotización e imprime los planos", d: "La cotización queda en tu Cotizador con folio y liga para tu cliente; los planos son para tu taller y las etiquetas para las piezas." },
    ],
    incluye: ["Vistas acotadas y lista de corte", "Plano de cada pieza con barrenos", "Etiquetas A4 de 70 × 37 mm con QR", "Cotización con IVA, anticipo y entrega, en tu Cotizador", "Envío al cotizador con tus tarifas"],
    precio: "La cotización se hace en tu Cotizador: el plan Gratis trae 5 al mes. Los planos y las etiquetas se activan al bajar el diseño ($50 MXN cada diseño; incluido con plan de taller).",
    preguntas: [{ p: "¿La cotización lleva mi marca?", r: "Sale de tu Cotizador, con los datos de tu taller que ya tienes ahí." }],
    palabras: ["planos de taller", "presupuesto de muebles", "etiquetas de piezas"],
  },
]


// Agregados el 29 nov 2026 con el CAM Studio: diseñador de vectores, relieve 3D y estudio de muebles
PROGRAMAS.push(
  {
    slug: "disenador-de-vectores-para-cnc",
    titulo: "Diseñador de vectores para router CNC y láser gratis en línea",
    meta: "Dibuja y edita vectores para CNC: soldar, recortar, offset, filete, nodos, texto, imanes, coordenadas escritas y anidado. Sale a DXF o directo al CAM.",
    intro:
      "Un programa de dibujo para maquinar, en el navegador: figuras, líneas, curvas y texto con capas de corte, cajeado, grabado y barrenos. Editas nodos, sueldas, restas, recortas y redondeas esquinas como en los programas de escritorio, con imanes a fin, medio, centro, intersección, perpendicular y tangente, modo orto y coordenadas escritas. Lo mandas al CAM 2D por capas, lo descargas en DXF o lo mandas a un taller.",
    herramienta: { nombre: "Diseñar vectores", href: "/cam/disenar", boton: "Abrir el diseñador gratis" },
    pasos: [
      { t: "Dibuja o importa", d: "Figuras, texto con varias fuentes, la biblioteca de formas y gadgets (cajas, engranes, rompecabezas, celosías), o abre tu DXF, SVG o una imagen para pasarla a vectores." },
      { t: "Edita para maquinar", d: "Une, cierra, suelda, resta, recorta, offset y filete; pon cada forma en su capa (corte, cajeado, grabado o barrenos) y anídalas en la hoja." },
      { t: "Mándalo a cortar", d: "Al CAM 2D con una operación por capa, en DXF para tu programa, o a un taller de HETNA para que te lo maquile." },
    ],
    incluye: [
      "Línea, curva Bézier, rectángulo, círculo, elipse, polígono, estrella, arco y texto",
      "Soldar, restar, intersectar, offset, redondear esquinas, recortar, tijeras y filete",
      "Imanes: fin, medio, centro, cuadrante, intersección, perpendicular, tangente y cerca",
      "Modo orto (F8) y coordenadas escritas: 100,50 · @50,0 · @80<30",
      "Línea de comandos, deshacer, grupos, capas y anidado en la hoja",
      "Guardar en el navegador, en archivo .hetna o en tu cuenta",
    ],
    precio: "Diseñar, guardar y mandar a cotizar con talleres es gratis. Las operaciones de maquinado se configuran en el CAM.",
    preguntas: [
      { p: "¿Necesito instalar algo?", r: "No. Funciona en el navegador de tu computadora; tu diseño se guarda en el navegador, en un archivo .hetna o en tu cuenta." },
      { p: "¿Puedo abrir mis archivos DXF o SVG?", r: "Sí. Importas DXF y SVG, los editas y los vuelves a sacar en DXF o los pasas directo al CAM 2D." },
      { p: "¿Sirve para láser?", r: "Sí. El DXF sirve para router CNC y para corte láser; las capas te ayudan a separar corte de grabado." },
    ],
    palabras: ["diseñador de vectores", "programa para cnc", "dxf para router", "vectores para láser", "diseño cnc gratis"],
  },
  {
    slug: "relieve-3d-desde-vectores-cnc",
    titulo: "Relieve 3D desde vectores para tallar en CNC (domo, redondo y bisel)",
    meta: "Convierte tu logo o dibujo en relieve 3D: perfil de domo, redondo, ángulo o plano por cada forma, en 4 vistas. Descarga el STL o mándalo al CAM 3D.",
    intro:
      "Toma las formas cerradas de tu diseño y levanta cada una con su perfil: domo, redondo (bordes de cuarto de círculo), ángulo (bisel o letra en V) o plano. Las letras agrupadas suben con sus huecos. Combinas formas sumando, quedándote con lo más alto o restando para grabar, y lo ves en 4 vistas antes de tallarlo.",
    herramienta: { nombre: "Relieve 3D", href: "/cam/disenar", boton: "Hacer mi relieve gratis" },
    pasos: [
      { t: "Trae tu diseño", d: "Desde el diseñador de vectores o abriendo un DXF, SVG o .hetna con formas cerradas." },
      { t: "Dale perfil a cada forma", d: "Domo, redondo, ángulo o plano; altura, base y cómo se combina con lo demás. Espesor del bloque, suavizado y calidad." },
      { t: "Tállalo", d: "Descarga el STL o mándalo al CAM 3D para el desbaste y el acabado con fresa de bola." },
    ],
    incluye: [
      "Perfiles domo, redondo, ángulo (bisel) y plano por componente",
      "Sumar, quedarse con lo más alto o restar (grabado)",
      "Vista superior, frontal, derecha y perspectiva",
      "Espesor del bloque, suavizado y tres calidades",
      "STL listo para el CAM 3D",
      "Guardar el proyecto en tu cuenta",
    ],
    precio: "Hacer el relieve y verlo en 4 vistas es gratis.",
    preguntas: [
      { p: "¿Qué archivo necesito?", r: "Formas cerradas: las que dibujas en el diseñador de vectores, o un DXF o SVG. Las líneas abiertas no levantan relieve." },
      { p: "¿Cómo se talla?", r: "En el CAM 3D eliges desbaste y acabado con fresa de bola; si no tienes máquina, puedes pedir que un taller de HETNA te cotice la pieza." },
      { p: "¿Puedo grabar en vez de levantar?", r: "Sí: con «Restar (grabar)» la forma baja desde la cara de arriba del bloque." },
    ],
    palabras: ["relieve 3d cnc", "logo en relieve", "tallado cnc", "stl para router", "artcam alternativa"],
  },
  {
    slug: "disenar-cama-y-muebles-de-recamara",
    titulo: "Diseña tu cama, cama con cajones, ropero y litera para cortar en CNC",
    meta: "Cama, cama con cajones al pie, litera, ropero, clóset, cómoda y buró a tu medida: despiece, acomodo en hojas y archivos para CNC o mandar a maquilar.",
    intro:
      "Elige el mueble de recámara, ponle la medida de tu colchón o de tu pared y sale completo en 3D con su despiece: cama con cabecera, cama con 1 a 3 cajones grandes al pie, litera, ropero, clóset, cómoda, buró, tocador y zapatera, con el estilo y el frente que quieras.",
    herramienta: { nombre: "Muebles de recámara", href: "/cam/muebles?modo=guiado", boton: "Diseñar mi mueble gratis" },
    pasos: [
      { t: "Elige el mueble", d: "Recámara: cama, cama con cajones, litera, ropero, clóset, cómoda, buró, tocador o zapatera." },
      { t: "Pon tus medidas y estilo", d: "Ancho y largo del colchón, alto de la cabecera, número de cajones; estilo, material, jaladera y diseño del frente." },
      { t: "Fabrícalo", d: "Ve el despiece y el acomodo en hojas gratis; baja los archivos con créditos o mándalo a maquilar con un taller." },
    ],
    incluye: [
      "Cama individual, matrimonial, queen y king",
      "Cama con 1, 2 o 3 cajones al pie, con su caja completa",
      "Litera, ropero, clóset, cómoda, buró, tocador y zapatera",
      "Frentes lisos, shaker, estriados o con vidrio",
      "Despiece y acomodo en hojas de 2440 × 1220",
      "Mandar a maquilar sin costo",
    ],
    precio: CREDITOS,
    preguntas: [
      { p: "¿La cama con cajones lleva correderas?", r: "Sí, cada cajón se arma para correderas laterales; usa de extensión total de 50 cm o más porque el cajón pesa con ropa de cama." },
      { p: "¿Qué medida de colchón pongo?", r: "La de tu colchón: el programa le suma la holgura y el grosor de los tableros. Individual 99 × 190, matrimonial 135 × 190, queen 153 × 203 y king 193 × 203 cm." },
      { p: "¿Puedo mandarlo a hacer?", r: "Sí. «Mandar a maquilar» no cuesta y los talleres de HETNA te mandan su cotización." },
    ],
    palabras: ["cama con cajones", "diseñar cama", "planos de cama de melamina", "litera de madera", "ropero a la medida"],
  },
)

export const programaDe = (slug: string) => PROGRAMAS.find((p) => p.slug === slug) || null
