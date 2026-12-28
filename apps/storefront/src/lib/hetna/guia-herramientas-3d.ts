// Guías (qué hace, 3 pasos e ideas para empezar) de las herramientas del 3D Studio,
// con el mismo formato que las del 2D (guia-herramientas.ts). Pedido de Vlado
// (16 dic 2026): "no enseña qué hace, no da ejemplo". Cada ejemplo abre la
// herramienta con ese diseño ya armado (las herramientas leen su URL al cargar).
import type { GuiaHerramienta } from "@/lib/hetna/guia-herramientas"


const LLAVEROS = "/disenar/llaveros"
const CORTADORES = "/disenar/cortadores-galletas"
const TEXTURIZADOR = "/disenar/texturizador"
const NAVIDAD = "/disenar/navidad-3d"
const MODELOS = "/disenar/modelos-3d"
const FUNDAS = "/disenar/fundas-celular"
const DRON = "/disenar/piezas-dron"
const LENTES = "/disenar/armazones-lentes"
const COCINA = "/disenar/utensilios-cocina"
const MASCOTAS = "/disenar/mascotas-3d"
const TROFEOS = "/disenar/trofeos-3d"
const ESCRITORIO = "/disenar/escritorio-3d"
const RELIGIOSOS = "/disenar/religiosos-3d"
const RECUERDOS = "/disenar/llaveros-3d"
const JUEGOS = "/disenar/juegos-3d"
const AUTO = "/disenar/auto-3d"
const HOGAR = "/disenar/hogar-3d"
const DETALLES = "/disenar/regalos-nombre-3d"
const PATRONES = "/disenar/patrones-3d"

export const GUIAS_3D: Record<string, GuiaHerramienta> = {
  "letras-3d": {
    que: "Letras 3D en caja para fachadas, recepciones y logotipos: escribe tu texto, elige tipografía y medidas, y descarga el corte para router o láser o las piezas para impresión 3D. Con espacio para tira LED.",
    pasos: ["Escribe el texto y elige la tipografía", "Ajusta alto, fondo y materiales", "Descarga el corte o el STL"],
    ejemplos: [
      { titulo: "Letras en MDF con frente de acrílico", texto: "Para router o láser: caja de MDF y frente de acrílico, con barreno para el cable.", href: "/disenar/letras-3d" },
      { titulo: "Letras para impresión 3D", texto: "Las mismas letras en piezas para tu impresora, con hueco para LED.", href: "/disenar/letras-3d?modo=impresion" },
    ],
  },
  llaveros: {
    que: "Llaveros, placas y adornos con nombre listos para imprimir en 3D: escribe el texto, elige la forma y la tipografía, y descarga el STL. Puedes hacer muchos nombres de una vez.",
    pasos: ["Elige un modelo o una forma", "Escribe el nombre y la tipografía", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Llavero con nombre", texto: "Rectángulo con letra cursiva en relieve.", href: `${LLAVEROS}?texto=Sof%C3%ADa&forma=rect&fuente=pacifico` },
      { titulo: "Placa para mascota", texto: "Círculo con el nombre; atrás cabe el teléfono.", href: `${LLAVEROS}?texto=Max&forma=circulo&fuente=montserrat` },
      { titulo: "Llavero de corazón", texto: "Para regalar: corazón con nombre en letra Lobster.", href: `${LLAVEROS}?texto=Mam%C3%A1&forma=corazon&fuente=lobster` },
    ],
  },
  "cortadores-galletas": {
    que: "Cortadores de galletas a tu medida para imprimir en 3D: elige una forma, escribe un nombre o sube tu dibujo, ajusta tamaño y altura, agrega un sello si quieres y descarga el STL.",
    pasos: ["Elige forma, nombre o tu dibujo", "Ajusta tamaño, pared y sello", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Corazón", texto: "Cortador de 7 cm con ceja para apoyar la mano.", href: `${CORTADORES}?icono=corazon` },
      { titulo: "Estrella", texto: "Clásico para fiestas y galletas decoradas.", href: `${CORTADORES}?icono=estrella` },
      { titulo: "Copo de nieve", texto: "Para la temporada de Navidad.", href: `${CORTADORES}?icono=copo` },
    ],
  },
  texturizador: {
    que: "Placa o rodillo texturizador para barro, fondant, galletas o plastilina: escribe palabras y elige íconos que se repiten, en espejo para que se lean al presionar, y descarga el STL.",
    pasos: ["Elige placa o rodillo", "Escribe palabras y elige íconos", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Placa con estrellas", texto: "Patrón intercalado de estrellas para fondant o galletas.", href: `${TEXTURIZADOR}?forma=placa&iconos=estrella` },
      { titulo: "Rodillo con nombre", texto: "El nombre se repite sin costura al rodar.", href: `${TEXTURIZADOR}?forma=rodillo&palabras=Sof%C3%ADa&iconos=corazon` },
      { titulo: "Huellitas", texto: "Para barro o plastilina, con huellitas repetidas.", href: `${TEXTURIZADOR}?forma=placa&iconos=huella` },
    ],
  },
  "fundas-celular": {
    que: "Fundas de celular a la medida de tu modelo, con tu nombre, un ícono, tu imagen o un patrón en la espalda. Se imprimen en TPU flexible, sin soportes, y traen una prueba de ajuste rápida.",
    pasos: ["Elige tu celular", "Ponle nombre, dibujo o patrón", "Imprime la prueba de ajuste y luego la funda"],
    ejemplos: [
      { titulo: "POCO F6 Pro con nombre", texto: "Nombre en cursiva y corazón, hundidos en la espalda.", href: `${FUNDAS}?celular=poco-f6-pro&texto=Sof%C3%ADa&icono=corazon` },
      { titulo: "POCO F6 con panal", texto: "Espalda calada en panal: ligera y ventilada.", href: `${FUNDAS}?celular=poco-f6&texto=&icono=&patron=panal` },
      { titulo: "Funda con huellita", texto: "El nombre de tu mascota en un Galaxy A15.", href: `${FUNDAS}?celular=galaxy-a15&texto=Firulais&icono=huella` },
    ],
  },
  "piezas-dron": {
    que: "Veinte piezas para armar o reparar tu dron: chasis, protecciones, monturas, adaptadores y organizador de baterías. Cada una se ajusta a tus motores, brazos y tornillos.",
    pasos: ["Mide tu dron y elige la pieza", "Ajusta sus medidas", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Guarda-hélice", texto: "Medio aro que se atornilla debajo del motor.", href: `${DRON}?modelo=guarda-helice` },
      { titulo: "Montura para cámara de acción", texto: "Con la inclinación que tú elijas.", href: `${DRON}?modelo=cuna-camara-dron` },
      { titulo: "Pata de aterrizaje", texto: "Abraza el brazo y se amarra con un cincho.", href: `${DRON}?modelo=tren-aterrizaje-dron` },
    ],
  },
  "armazones-lentes": {
    que: "Armazones de lentes a tu medida, con varillas que se doblan. Pones las medidas que traen grabadas tus lentes y salen el frente y las dos varillas para imprimir sin soportes.",
    pasos: ["Copia las medidas de tus lentes (por ejemplo 50-18-140)", "Elige la forma y ajusta", "Imprime, pon los tornillos M2 y lleva el armazón a tu óptica"],
    ejemplos: [
      { titulo: "Clásico para sol", texto: "Aro grueso, para micas UV400.", href: `${LENTES}?modelo=armazon-clasico` },
      { titulo: "Redondo", texto: "Con lente de muestra para la óptica.", href: `${LENTES}?modelo=armazon-redondo&muestra=1` },
      { titulo: "Ovalado para cara pequeña", texto: "Lente de 42 mm y varilla de 120.", href: `${LENTES}?modelo=armazon-ovalado&lente=42&alto=30&puente=16&varilla=120` },
    ],
  },
  "utensilios-cocina": {
    que: "Catorce utensilios de cocina a tu medida: medidores, embudo, abridor, porta tacos y organizadores. Son para alimentos secos o contacto breve, y se lavan a mano.",
    pasos: ["Elige el utensilio", "Mide tu frasco, tapa o cajón y ajusta", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Cucharada exacta", texto: "Cuchara medidora de 15 ml.", href: `${COCINA}?modelo=taza-medidora&ml=15` },
      { titulo: "Porta tacos", texto: "Para tres tacos parados.", href: `${COCINA}?modelo=porta-tacos` },
      { titulo: "Escalera para especias", texto: "Tres escalones para ver todos los frascos.", href: `${COCINA}?modelo=escalera-especias` },
    ],
  },
  "mascotas-3d": {
    que: "Diez piezas para tu perro, gato o hámster, a tu medida. A la base del plato, la pala, el porta bolsas, el perchero, el marco de la huella y la casita les pones su nombre y un dibujo en relieve.",
    pasos: ["Elige la pieza y escribe su nombre", "Mide su plato, su correa o su puerta y ajusta", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Base con su nombre", texto: "Para un plato de acero de 13 cm.", href: `${MASCOTAS}?modelo=base-plato-mascota&nombre=Luna` },
      { titulo: "Perchero con orejas de perro", texto: "Tres ganchos para correa, pechera y llaves.", href: `${MASCOTAS}?modelo=perchero-correas&orejas=2&nombre=Max` },
      { titulo: "Placa con nombre y teléfono", texto: "Para el collar, en láser o impresión 3D.", href: "/disenar/llaveros?texto=Luna%0A55%201234%205678&forma=circulo&fuente=montserrat&alto=10" },
    ],
  },
  "trofeos-3d": {
    que: "Ocho modelos para premiar y para guardar lo ganado: copas, trofeos, medalla que gira, medallero, caja y soporte. Escribe el nombre y sale en relieve.",
    pasos: ["Elige el modelo y escribe el nombre", "Ajusta el tamaño a tu medalla o a tu impresora", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Copa con nombre", texto: "Hueca, con dos asas, en una sola pieza.", href: `${TROFEOS}?modelo=trofeo-copa&nombre=Campeones` },
      { titulo: "Medallero con cinco ganchos", texto: "Placa de 22 cm con el nombre al frente.", href: `${TROFEOS}?modelo=medallero-ganchos&nombre=Diego` },
      { titulo: "Medallero de madera o acrílico", texto: "Para láser o router, con su deporte y sus barras.", href: "/disenar/disenos-2d/medallero-nombre" },
    ],
  },
  "escritorio-3d": {
    que: "Nueve piezas para tu escritorio, a tu medida: porta celular, lapicero, organizador, placa, soporte para audífonos, base para control, ordenador de cables y base vertical para laptop. Tu nombre o un dibujo salen en relieve.",
    pasos: ["Elige la pieza y escribe tu nombre", "Mide tu celular con funda, tu control o tus cables y ajusta", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Porta celular con tu nombre", texto: "Con paso para el cable de carga.", href: `${ESCRITORIO}?modelo=porta-celular-nombre&nombre=Taller` },
      { titulo: "Placa con nombre y puesto", texto: "Dos renglones, para la recepción o la oficina.", href: `${ESCRITORIO}?modelo=placa-escritorio&nombre=Ana%20Rivera%20%2F%20Gerente` },
      { titulo: "Organizador de madera", texto: "Para láser o router, se arma a presión.", href: "/disenar/disenos-2d/organizador-armable" },
    ],
  },
  "religiosos-3d": {
    que: "Cinco modelos para bautizos, primeras comuniones y para la casa: cruz para rosario en seis estilos, denario, cruz de mesa, caja para rosario y medalla con figura. Escribe el nombre y elige cuántas quieres.",
    pasos: ["Elige el modelo, el estilo y escribe el nombre", "Pon cuántas piezas iguales caben en tu cama", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Cruces para rosario", texto: "Seis iguales, con su ojo para la argolla.", href: `${RELIGIOSOS}?modelo=cruz-rosario&nombre=Mateo` },
      { titulo: "Medalla con la virgen", texto: "En óvalo, con el nombre abajo.", href: `${RELIGIOSOS}?modelo=medalla-religiosa&nombre=Valentina` },
      { titulo: "Cruces de madera en lote", texto: "Para láser o router, un nombre distinto en cada una.", href: "/disenar/disenos-2d/cruces-lote" },
    ],
  },
  "llaveros-3d": {
    que: "Siete modelos para vender o regalar: con la forma de tu nombre, con figura, con moneda para el carrito, de pareja, un imán de recuerdo, etiqueta de mochila y tirador de cierre. Escribe el nombre y sale en relieve.",
    pasos: ["Elige el modelo y escribe el nombre", "Escoge la figura, el tamaño y cuántas piezas", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Llavero con tu nombre", texto: "Toma la forma de las letras.", href: `${RECUERDOS}?modelo=llavero-nombre&nombre=Sof%C3%ADa` },
      { titulo: "Imán de tu ciudad", texto: "Con montaña, pirámide, agave y más.", href: `${RECUERDOS}?modelo=iman-recuerdo&nombre=Oaxaca` },
      { titulo: "Llaveros de madera o acrílico", texto: "Para láser o router: uno por cada nombre de tu lista.", href: "/disenar/disenos-2d/llavero-figura-nombre" },
    ],
  },
  "juegos-3d": {
    que: "Doce modelos para la mesa de juego y el rincón de videojuegos: torre y bandeja de dados, porta barajas, atril de cartas, caja para mazo con contador, bases para miniaturas, losetas de terreno, spinner, llavero giratorio, soporte para consola portátil, repisa y gancho. Casi todos llevan tu nombre en relieve.",
    pasos: ["Elige el modelo y escribe el nombre", "Pon la medida de tus dados, cartas o consola", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Torre de dados", texto: "Una sola pieza, con rampas y tu nombre al frente.", href: `${JUEGOS}?modelo=torre-dados&nombre=Leo` },
      { titulo: "Soporte para consola portátil", texto: "Inclinado, con paso para el cable de carga.", href: `${JUEGOS}?modelo=soporte-consola&nombre=Sof%C3%ADa` },
      { titulo: "Caja para mazo con contador", texto: "Dos ruedas del 0 al 9 en la tapa llevan la cuenta.", href: `${JUEGOS}?modelo=caja-mazo-contador&nombre=Max` },
    ],
  },
  "auto-3d": {
    que: "Cuatro accesorios a la medida de tu coche: adaptador de portavasos, gancho para la cabecera, soporte de celular para la rejilla del aire y clip de lentes para la visera. Mide antes e imprímelos en PETG, que aguanta el calor.",
    pasos: ["Elige el accesorio", "Mide tu coche y pon las medidas", "Descarga el STL para imprimir en PETG"],
    ejemplos: [
      { titulo: "Adaptador de portavasos", texto: "Para el termo que no cabe en el hueco.", href: `${AUTO}?modelo=adaptador-portavasos` },
      { titulo: "Gancho para la cabecera", texto: "Cuelga la bolsa atrás del asiento.", href: `${AUTO}?modelo=gancho-cabecera` },
      { titulo: "Soporte de celular", texto: "Se prende de la rejilla del aire.", href: `${AUTO}?modelo=soporte-celular-rejilla` },
    ],
  },
  "hogar-3d": {
    que: "Doce piezas para la casa: jabonera y porta cepillos, macetas con autorriego o de pared, pastillero semanal, abridor de frascos, engrosador de mango, asa para bolsas, engrane, perilla, tapón o regatón y nivelador de mueble. Mide con vernier y pon tus medidas.",
    pasos: ["Elige la pieza", "Mide lo que vas a reponer y pon las medidas", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Jabonera con drenaje", texto: "El agua escurre por el pico hacia el lavabo.", href: `${HOGAR}?modelo=jabonera-drenaje&nombre=Casa` },
      { titulo: "Regatones para tubo", texto: "Redondos o cuadrados, cuatro a la vez.", href: `${HOGAR}?modelo=tapon-regaton` },
      { titulo: "Maceta con autorriego", texto: "Riegas por la boca y ahí mismo ves cuánta agua queda.", href: `${HOGAR}?modelo=maceta-autorriego&nombre=Menta` },
    ],
  },
  "regalos-nombre-3d": {
    que: "Siete regalos que llevan nombre: dos nombres en una sola pieza, base de exhibición con placa, luz de noche para vela LED, anillo, dije con inicial, serpiente articulada y silbato.",
    pasos: ["Elige el regalo y escribe el nombre", "Ajusta el tamaño y la letra", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Dos nombres en uno", texto: "De un lado se lee uno y del otro, el otro.", href: `${DETALLES}?modelo=dos-nombres&nombre=Ana%20%2F%20Luis` },
      { titulo: "Luz de noche con nombre", texto: "Para vela LED de pilas.", href: `${DETALLES}?modelo=luz-noche-nombre&nombre=Emma` },
      { titulo: "Dije con inicial", texto: "Redondo, de corazón o de hexágono.", href: `${DETALLES}?modelo=dije-inicial&nombre=A` },
    ],
  },
  "navidad-3d": {
    que: "Adornos navideños para imprimir en 3D a tu medida: esferas, árboles, estrella para la punta y casitas para vela LED. Ajusta el tamaño y descarga el STL, sin soportes.",
    pasos: ["Elige el adorno", "Ajusta medidas y detalles", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Esfera en espiral", texto: "Esfera con tapa para colgar en el árbol.", href: `${NAVIDAD}?modelo=esfera-espiral` },
      { titulo: "Árbol en espiral", texto: "Árbol de mesa que se imprime en una sola pieza.", href: `${NAVIDAD}?modelo=arbol-espiral` },
      { titulo: "Casita para vela LED", texto: "Con ventanas caladas para que salga la luz.", href: `${NAVIDAD}?modelo=casita-vela` },
    ],
  },
  "modelos-3d": {
    que: "Más de 100 modelos para imprimir en 3D que ajustas con deslizadores: cajas para electrónica, soportes de motor, organizadores, macetas y más. Ves el modelo en 3D y descargas el STL, sin saber CAD.",
    pasos: ["Elige un modelo del catálogo", "Ajusta sus medidas", "Descarga el STL para imprimir"],
    ejemplos: [
      { titulo: "Caja para Arduino o ESP32", texto: "Con postes para atornillar la tarjeta y ventilación.", href: `${MODELOS}?modelo=caja-electronica` },
      { titulo: "Organizador de fresas", texto: "Agujeros a la medida de los zancos de tus fresas.", href: `${MODELOS}?modelo=organizador-fresas` },
      { titulo: "Cajas Gridfinity", texto: "Cajitas del sistema modular de 42 mm.", href: `${MODELOS}?modelo=gridfinity-caja` },
    ],
  },
  "ferulas-3d": {
    que: "Férulas ventiladas a la medida para persona, perro o gato: eliges la parte del cuerpo, pones las medidas del paciente y descargas el STL en 2 o 3 piezas que cierran con velcro.",
    pasos: ["Elige la parte del cuerpo", "Pon las medidas del paciente", "Descarga el STL o pide que la impriman"],
    ejemplos: [],
  },
  "patrones-3d": {
    que: "Dale un patrón paramétrico a la superficie de una maceta, florero o pantalla de lámpara: Voronoi, panal, ondas, espiral y más. Usa uno de nuestros modelos o sube tu STL.",
    pasos: ["Elige un modelo o sube tu STL", "Elige el patrón y ajústalo", "Descarga el STL o el relieve"],
    ejemplos: [
      { titulo: "Florero Voronoi", texto: "Celdas orgánicas, como espuma.", href: `${PATRONES}?patron=voronoi&modelo=florero` },
      { titulo: "Pantalla de lámpara en panal", texto: "Celdas hexagonales que dejan pasar la luz.", href: `${PATRONES}?patron=panal&modelo=pantalla` },
      { titulo: "Maceta con espiral", texto: "Ondas que suben girando.", href: `${PATRONES}?patron=espiral&modelo=maceta-recta` },
    ],
  },
  "partir-3d": {
    que: "Si tu modelo no cabe en tu impresora, sube el STL y lo parte en piezas que caben en tu cama, con pernos o imanes para unirlas. Descargas todas las piezas en un ZIP.",
    pasos: ["Sube tu STL, OBJ o STEP", "Elige tu cama y dónde cortar", "Descarga las piezas con pernos"],
    ejemplos: [],
  },
  "stl-a-bloques": {
    que: "Convierte un modelo 3D o una foto en bloques para armar. Eliges el tamaño del bloque, cómo se unen y los colores; descargas las camas acomodadas por color y el instructivo capa por capa.",
    pasos: ["Sube tu STL o tu foto", "Elige bloque, unión y colores", "Descarga las camas y el instructivo"],
    ejemplos: [
      { titulo: "Corazón en bloques", texto: "Un regalo que se arma, en el color que quieras.", href: "/disenar/stl-a-bloques?ejemplo=corazon" },
      { titulo: "Cuadro de bloques", texto: "Una imagen hecha cuadro, con los colores de filamento que tengas.", href: "/disenar/stl-a-bloques?ejemplo=osito" },
      { titulo: "Peón de ajedrez", texto: "Hueco por dentro, para gastar menos.", href: "/disenar/stl-a-bloques?ejemplo=peon" },
    ],
  },
  "moldes-3d": {
    que: "Convierte tu pieza en un molde de 2 partes, un molde abierto o una caja para silicona. Sube el STL y descarga el molde listo para imprimir y colar resina, yeso, jabón o chocolate.",
    pasos: ["Sube el STL de tu pieza", "Elige el tipo de molde", "Descarga las partes del molde"],
    ejemplos: [],
  },
}

// Imagen de ejemplo de cada herramienta del 3D Studio (pedido de Vlado, 16 dic 2026:
// "en cada pestaña una imagen de lo que puede hacer"). Son dibujos sacados de los
// STL reales que descarga cada herramienta (sombreado plano, en /public/img/estudio/3d).
export const MUESTRAS_3D: Record<string, { imagen: string; alt: string }> = {
  "letras-3d": { imagen: "/img/estudio/3d/letras-3d.svg", alt: "Letras 3D con la palabra HOLA sobre una base" },
  llaveros: { imagen: "/img/estudio/3d/llaveros.svg", alt: "Llavero rectangular con el nombre Sofía en relieve" },
  "cortadores-galletas": { imagen: "/img/estudio/3d/cortadores-galletas.svg", alt: "Cortador de galletas en forma de corazón" },
  texturizador: { imagen: "/img/estudio/3d/texturizador.svg", alt: "Placa texturizadora con patrón repetido" },
  "fundas-celular": { imagen: "/img/estudio/3d/fundas-celular.svg", alt: "Funda de celular vista por atrás, con un nombre y un corazón" },
  "piezas-dron": { imagen: "/img/estudio/3d/piezas-dron.svg", alt: "Chasis de dron en X con barrenos para los motores" },
  "armazones-lentes": { imagen: "/img/estudio/3d/armazones-lentes.svg", alt: "Armazón de lentes armado, con las varillas abiertas" },
  "utensilios-cocina": { imagen: "/img/estudio/3d/utensilios-cocina.svg", alt: "Cuchara medidora con mango" },
  "mascotas-3d": { imagen: "/img/estudio/3d/mascotas-3d.svg", alt: "Base para plato de mascota con el nombre Luna en relieve" },
  "trofeos-3d": { imagen: "/img/estudio/3d/trofeos-3d.webp", alt: "Copa con dos asas y el nombre Campeones en la base" },
  "escritorio-3d": { imagen: "/img/estudio/3d/escritorio-3d.webp", alt: "Porta celular inclinado con el nombre Taller al frente" },
  "religiosos-3d": { imagen: "/img/estudio/3d/religiosos-3d.webp", alt: "Cruz de mesa sobre su base con el nombre Mateo" },
  "llaveros-3d": { imagen: "/img/estudio/3d/llaveros-3d.webp", alt: "Llavero con figura de gato y el nombre Luna" },
  "juegos-3d": { imagen: "/img/estudio/3d/juegos-3d.webp", alt: "Torre de dados con su puerta de salida y el nombre Leo al frente" },
  "auto-3d": { imagen: "/img/estudio/3d/auto-3d.webp", alt: "Adaptador de portavasos para un termo grande" },
  "hogar-3d": { imagen: "/img/estudio/3d/hogar-3d.webp", alt: "Jabonera con barras y pico de drenaje" },
  "regalos-nombre-3d": { imagen: "/img/estudio/3d/regalos-nombre-3d.webp", alt: "Pieza de dos nombres: Ana de un lado y Luis del otro" },
  "navidad-3d": { imagen: "/img/estudio/3d/navidad-3d.svg", alt: "Esfera navideña en espiral con su tapa" },
  "modelos-3d": { imagen: "/img/estudio/3d/modelos-3d.svg", alt: "Caja para tarjeta electrónica con ventilación" },
  "ferulas-3d": { imagen: "/img/estudio/3d/ferulas-3d.svg", alt: "Férula de antebrazo con ventilación en panal" },
  "patrones-3d": { imagen: "/img/estudio/3d/patrones-3d.svg", alt: "Florero con patrón Voronoi" },
  "partir-3d": { imagen: "/img/estudio/3d/partir-3d.svg", alt: "Florero partido en dos piezas" },
  "stl-a-bloques": { imagen: "/img/estudio/3d/stl-a-bloques.svg", alt: "Corazón armado con bloques impresos en 3D" },
  "moldes-3d": { imagen: "/img/estudio/3d/moldes-3d.svg", alt: "Molde de dos partes con la cavidad de la pieza" },
}
