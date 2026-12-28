// "Diseñar y escanear": los generadores y el escaneo 3D en un solo espacio de
// trabajo (/disenar). Entras una vez y cambias de herramienta desde el menú de
// la izquierda (o la fila de arriba en el celular) sin salir de la página.
//
// Antes cada generador era una página suelta bajo /servicios/generador-2d-3d/…
// y el escaneo vivía en /taller/escaneos/nuevo; las direcciones viejas
// redirigen aquí (next.config).
//
// Las usan: el espacio /disenar (menú, inicio y metadatos de cada herramienta),
// la página /herramientas-cnc, el menú del encabezado y el mapa del sitio.

export type HerramientaDiseno = {
  slug: string
  nombre: string
  texto: string
  icono: string
  acceso: "gratis" | "creditos"
  // Título y descripción para el buscador
  titulo: string
  descripcion: string
  // Descripción corta para Google y redes (≤155, frase completa). Si falta, se recorta "descripcion".
  meta?: string
  // Imagen para compartir en redes (si falta, la de HETNA)
  imagen?: string
}

// Antes "escanear-pieza": la dirección vieja redirige aquí (next.config).
export const ESCANEAR = "imagen-a-3d"

export const HERRAMIENTAS_DISENO: HerramientaDiseno[] = [
  {
    slug: "caja-con-juntas",
    nombre: "Caja con juntas de dedo",
    texto: "Medidas y espesor, y descargas la caja en DXF, SVG o PDF.",
    icono: "caja",
    acceso: "gratis",
    titulo: "Generador de cajas con juntas de dedo gratis",
    descripcion:
      "Crea gratis una caja con juntas de dedo para corte láser o router CNC: escribe medidas y espesor de MDF o acrílico y descarga en DXF, SVG o PDF.",
  },
  {
    slug: "letras-3d",
    nombre: "Letras 3D en caja",
    texto: "Letras huecas para anuncios luminosos: MDF y acrílico, por capas, con hojas de corte listas.",
    icono: "letrero",
    acceso: "gratis",
    titulo: "Letras 3D en caja para corte láser gratis",
    descripcion:
      "Escribe tu texto, elige la tipografía, el alto y el fondo, y descarga gratis las hojas de corte en DXF o SVG: frente de acrílico, paredes y fondo de MDF con barreno para el LED. Vista 3D del armado.",
    meta: "Haz letras 3D en caja con frente de acrílico y paredes de MDF: elige texto, letra y alto, y descarga gratis el DXF o SVG para corte láser.",
  },
  {
    slug: "letreros",
    nombre: "Letreros y nombres",
    texto: "Escribe el texto, elige la letra y descarga el DXF con las letras unidas.",
    icono: "letrero",
    acceso: "gratis",
    // Search Console (27 nov 2026): «generador de letras para corte láser» en posición 6.5
    titulo: "Generador de letras y letreros para corte láser y CNC",
    descripcion:
      "Generador de letras gratis: escribe un nombre o un letrero, elige entre 19 tipografías y descarga el DXF con las letras unidas para corte láser o router CNC, con barra o en placa con barrenos. Revisa si tu fresa alcanza todos los detalles.",
  },
  {
    slug: "llaveros",
    nombre: "Llaveros y placas con nombre",
    texto: "Nombre, letra y forma; DXF para láser o STL con relieve para imprimir.",
    icono: "llavero",
    acceso: "gratis",
    titulo: "Llaveros con nombre gratis: DXF y STL",
    descripcion:
      "Haz llaveros, etiquetas, placas de mascota, corazones y adornos con nombre: elige la letra y la forma, y descarga el DXF/SVG con capas de corte y grabado o el STL con las letras en relieve. Con el agujero de la argolla.",
    meta: "Llaveros, placas de mascota y adornos con nombre: elige letra y forma y descarga gratis el DXF para láser o el STL para impresión 3D.",
  },
  {
    slug: "texturizador",
    nombre: "Texturizador para impresión 3D",
    texto: "Placa o rodillo con un patrón de palabras e íconos para texturizar barro, fondant o plastilina.",
    icono: "relieve",
    acceso: "gratis",
    titulo: "Texturizador 3D gratis: placa y rodillo con patrón en STL",
    descripcion:
      "Haz una placa o un rodillo texturizador con nombres, palabras e íconos repetidos (estrellas, corazones, huellitas, copos…), en espejo para que se lea al presionar. El rodillo cierra el patrón sin costura y trae sus mangos y guías de grosor. Descarga gratis los STL para imprimir en 3D y úsalos en barro, fondant, galletas o plastilina.",
    meta: "Texturizador gratis para impresión 3D: placa o rodillo con palabras e íconos repetidos, sin costura, con mangos y guías de grosor. Descarga los STL al instante.",
  },
  {
    slug: "patrones-3d",
    nombre: "Patrones paramétricos 3D",
    texto: "Sube tu maceta, florero o lámpara (STL u OBJ) y dale un patrón: Voronoi, panal, ondas, espiral, torsión.",
    icono: "relieve",
    acceso: "gratis",
    titulo: "Patrones paramétricos 3D gratis: Voronoi, panal y ondas en tu STL",
    descripcion:
      "Sube tu modelo en STL u OBJ (una maceta, un florero, una pantalla de lámpara) o empieza con uno de los nuestros y dale un patrón paramétrico en la superficie: ondas, espiral, estrías, rombos, panal, Voronoi, burbujas u orgánico, con torsión. Mueves un número y todo se recalcula. Descarga el STL para imprimir en 3D o el relieve plano para tallar en router CNC.",
    meta: "Diseño paramétrico gratis: aplica patrones Voronoi, panal, ondas o espiral a tu maceta o florero en STL. Descarga para impresión 3D o relieve para router CNC.",
  },
  {
    slug: "cortadores-galletas",
    nombre: "Cortadores de galletas",
    texto: "Corazón, estrella, nube, un nombre o tu dibujo: cortador con filo y sello para imprimir en 3D.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Cortadores de galletas para imprimir en 3D gratis (STL)",
    descripcion:
      "Haz tu propio cortador de galletas para impresión 3D: elige una figura (corazón, estrella, nube, pino, casita…), escribe un nombre o sube tu dibujo en SVG, ponle la medida y, si quieres, un sello con texto o ícono. Descarga gratis el STL del cortador (con filo y ceja) y el del sello.",
    meta: "Generador gratis de cortadores de galletas para impresión 3D: figuras, nombres o tu propio dibujo, con sello de texto o ícono. Descarga el STL al instante.",
  },
  {
    slug: "ferulas-3d",
    nombre: "Férulas a la medida",
    texto: "Férulas ventiladas a la medida para brazo, codo, mano, pierna, rodilla, tobillo o pata de perro y gato: salen con la forma del cuerpo, en 2 o 3 piezas.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Férulas impresas en 3D a la medida: generador para persona, perro y gato (STL)",
    descripcion:
      "Para fisioterapeutas, terapeutas de mano, ortopedistas y veterinarios: mete las medidas del paciente y descarga la férula ventilada en STL. Nueve tipos: antebrazo y muñeca, dedo, brazo, brazo con codo, pierna, rodilla, tobillo y pie, pata recta y pata trasera con corvejón. Sale con la forma del cuerpo en 2 o 3 piezas que cierran con velcro (los tipos rectos también planos, para moldear con calor), con ventilación en panal, óvalos o círculos. Si no tienes impresora, un taller de HETNA la imprime.",
    meta: "Generador de férulas ventiladas para impresión 3D a la medida: brazo, codo, muñeca, dedo, pierna, rodilla, tobillo y pata de perro o gato, con la forma del cuerpo.",
  },
  {
    slug: "rompecabezas",
    nombre: "Rompecabezas",
    texto: "Mide la placa, elige cuántas piezas y descarga las líneas de corte.",
    icono: "rompecabezas",
    acceso: "gratis",
    titulo: "Generador de rompecabezas para láser gratis",
    descripcion:
      "Crea gratis un rompecabezas a tu medida para corte láser en MDF, triplay o acrílico: elige columnas, filas y tamaño del nudo, con marco y base opcionales. Ninguna pieza se repite. Descarga en DXF o SVG.",
  },
  {
    slug: "vectorizador",
    nombre: "Vectorizador de imágenes",
    texto: "Un logotipo o dibujo convertido en contornos DXF o SVG.",
    icono: "vector",
    acceso: "gratis",
    titulo: "Vectorizar imagen a DXF y SVG gratis",
    descripcion:
      "Convierte gratis un logotipo, dibujo o foto en vector: contornos cerrados en DXF o SVG listos para corte láser, router CNC o plasma. Tu imagen no se sube a ningún servidor.",
  },
  {
    slug: "plantillas-empaque",
    nombre: "Plantillas de empaque",
    texto: "35 modelos: cajas con tapa, pizza, pastel, bolsas con asas, sobres, tubos y más.",
    icono: "empaque",
    acceso: "gratis",
    titulo: "Plantillas de cajas y empaques gratis (DXF)",
    descripcion:
      "49 plantillas gratis a tu medida: caja de envío autoarmable, cajas redonda, de corazón, de estrella, ataúd y de N lados con tapa, caja con tapa, para pizza, pastel, cupcakes, almohada, cajón, caja de leche, exhibidor de mostrador, hexagonal, tubos, bolsas con asas, sobres, pirámides, conos y macetas. Descarga en DXF, SVG o PDF para imprimir, plotter o láser.",
    meta: "49 plantillas de cajas y empaques a tu medida: envío, pizza, regalo, redonda y más. Descarga gratis el DXF, SVG o PDF para cortar.",
  },
  {
    slug: "grabado-foto",
    nombre: "Foto para grabado láser",
    texto: "Tu foto tramada al tamaño y la resolución de tu láser.",
    icono: "grabado",
    acceso: "gratis",
    titulo: "Foto para grabado láser gratis (Jarvis y DPI)",
    descripcion:
      "Prepara gratis tu foto para grabar con láser en madera, MDF, piel, pizarra o acrílico: brillo, contraste, tramado Jarvis, Stucki o Floyd, semitono y PNG con la resolución exacta para LightBurn.",
    meta: "Prepara gratis tu foto para grabado láser en madera, piel o acrílico: tramado Jarvis, Stucki o semitono y PNG al DPI exacto de tu láser.",
  },
  {
    slug: "litofania-relieve",
    nombre: "Litofanías y relieves 3D",
    texto: "Tu foto convertida en STL: litofanía o relieve para tallar.",
    icono: "relieve",
    acceso: "gratis",
    titulo: "Litofanías y relieves 3D de foto a STL gratis",
    descripcion:
      "Convierte gratis una foto en STL: litofanía plana, curva o en cilindro para lámpara lista para imprimir, o relieve 3D con mapa de alturas para tallar en router CNC con VCarve o Aspire.",
    meta: "Convierte una foto en STL gratis: litofanía plana, curva o para lámpara, o relieve 3D con profundidad por IA para tallar o imprimir.",
    imagen: "/img/relieve-ia/laser-relieve-ia.webp",
  },
  {
    slug: "imagen-multicapa",
    nombre: "Imagen multicapa",
    texto: "Tu foto o dibujo separado en 2 a 5 capas para cortar y apilar, también en forma de mandala.",
    icono: "vector",
    acceso: "gratis",
    titulo: "Arte multicapa desde una imagen: de 2 a 5 capas para láser (DXF y SVG gratis)",
    descripcion:
      "Sube una foto, un logo o un dibujo y sale separado en 2, 3, 4 o 5 capas vectorizadas para cortar y pegar una sobre otra. Con el efecto mandala, la imagen se repite en espejo alrededor del centro. Trae barrenos para alinear las capas y, grabado, el lugar de cada pieza suelta. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. Descarga cada capa por separado en DXF y SVG. La imagen no sale de tu equipo.",
    meta: "Convierte una imagen en arte multicapa de 2 a 5 capas para láser, router, plasma o 3D. Efecto mandala, barrenos para alinear. DXF y SVG gratis.",
  },
  {
    slug: "patrones-radiales",
    nombre: "Patrones radiales",
    texto: "Mandalas y arte de pared en capas, listos para cortar.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Mandalas y patrones radiales para láser gratis",
    descripcion:
      "Crea gratis mandalas y patrones decorativos para corte láser: capas escaladas y rotadas con una fórmula matemática. Descarga en DXF o SVG.",
  },
  {
    slug: "convertidor",
    nombre: "Convertidor y reescalador",
    texto: "DXF a SVG y al revés, STEP a STL y STL a STEP, STL a OBJ, cambio de tamaño y de espesor.",
    icono: "convertir",
    acceso: "gratis",
    titulo: "Convertir STEP a STL y DXF a SVG gratis",
    descripcion:
      "Convierte gratis archivos STEP, DXF, SVG, STL y OBJ, cambia su tamaño o ajústalos a otro espesor de material para corte láser, router o plasma. Sin subir tu archivo.",
  },
  {
    slug: "partir-3d",
    nombre: "Partir modelo 3D",
    texto: "Imprime en grande: divide tu modelo en piezas que caben en la cama, con pernos o imanes.",
    icono: "partir",
    acceso: "gratis",
    titulo: "Partir modelo 3D en piezas con pernos gratis",
    descripcion:
      "Divide gratis tu STL, OBJ o STEP en piezas que caben en tu impresora (Ender 3, Bambu, Prusa…): tú eliges dónde cortar y cuántos pernos o imanes por unión. Cascos, macetas, letreros y piezas largas. Descarga el ZIP, cotiza o pide que un taller lo imprima. Sin marca de agua.",
    imagen: "/img/partir-3d/esfera-piezas.webp",
  },
  {
    slug: "stl-a-bloques",
    nombre: "De STL a bloques para armar",
    texto: "Tu modelo o tu foto convertidos en bloques que se imprimen y se arman, con instructivo.",
    icono: "partir",
    acceso: "gratis",
    titulo: "Convertir STL en bloques para armar e imprimir en 3D, gratis",
    descripcion:
      "Sube un STL, OBJ o STEP, o una foto, y sale convertido en bloques para armar. Eliges el tamaño del bloque (8 mm estándar, 12, 16, 20 o el que quieras), la unión (botones a presión, espiga, pernos, imanes o para pegar) y los colores. Descargas las camas acomodadas por color, un STL por tipo de bloque, la prueba de ajuste y el instructivo capa por capa.",
    meta: "Convierte gratis tu STL o tu foto en bloques para armar que se imprimen en 3D: elige tamaño, unión y colores. Camas listas e instructivo.",
  },
  {
    slug: "moldes-3d",
    nombre: "Generador de moldes 3D",
    texto: "Tu pieza en un molde para resina, yeso, concreto, jabón o silicona, listo para imprimir.",
    icono: "partir",
    acceso: "gratis",
    titulo: "Generador de moldes 3D gratis: de STL a molde para resina, yeso o silicona",
    descripcion:
      "Sube tu STL, OBJ o STEP y descarga gratis el molde listo para imprimir: de dos partes con llaves de registro, bebedero y respiraderos, molde abierto para jabones y velas, o la caja para colar silicona. Calcula los mililitros que vas a vaciar. Sin subir tu archivo.",
  },
  {
    slug: "disenos-2d",
    nombre: "Diseños 2D a tu medida",
    texto: "Letreros, exhibidores, señales, herrería, juegos, recuerdos y más: pon tu texto y tus medidas y descarga el DXF.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Diseños para láser, router y plasma a tu medida (DXF gratis)",
    descripcion:
      "Un catálogo de diseños que se arman solos con tus datos: elige uno, escribe tu texto, pon tus medidas y el grueso de tu material, y sale con sus uniones a la medida. Descarga gratis el DXF, SVG o PDF para láser, router o plasma.",
    meta: "Diseños para láser, router y plasma que se ajustan a tu texto, medidas y material: letreros, exhibidores, herrería, juegos y recuerdos. DXF gratis.",
  },
  {
    slug: "modelos-3d",
    nombre: "Modelos 3D a tu medida",
    texto: "Más de 100 modelos: soportes NEMA y de spindle, clamps para mesa CNC, cajas para Arduino, tapones para PTR, bisagras, poleas y más. Ajusta y descarga el STL.",
    icono: "partir",
    acceso: "gratis",
    titulo: "Modelos 3D paramétricos para imprimir gratis",
    descripcion:
      "Elige uno de más de 100 modelos para impresión 3D (caja para Arduino, ESP32 o Raspberry, bisagra, buje con brida, eje para carrete de filamento, organizador de llaves Allen, pasacables, sujetador de mesa CNC, guía para espigas, polea en V, rueda, prueba de holguras, contenedor apilable, organizador de fresas, soporte de motor NEMA 17/23, soporte de spindle, chumacera para rodamiento, tapones para PTR y tubo redondo, perilla con tuerca, abrazadera, espaciador, brida, escuadra, charola con divisiones, caja con tapa, canaleta, porta puntas, maceta, ménsula para repisa y más), ajusta sus medidas con deslizadores, míralo en 3D y descarga el STL cerrado, listo para tu impresora. O pide que un taller de HETNA te lo imprima. Sin saber CAD.",
    meta: "Modelos 3D paramétricos gratis: ajusta las medidas de organizadores, soportes NEMA, abrazaderas, cajas y macetas y descarga el STL listo para imprimir.",
  },
  {
    slug: "svg-a-stl",
    nombre: "SVG o DXF a STL",
    texto: "Archivos de corte láser a 3D: corte, grabado y líneas marcadas por color; placa base para llaveros.",
    icono: "extruir",
    acceso: "gratis",
    titulo: "Convertir SVG o DXF a STL gratis",
    descripcion:
      "Sube un SVG o DXF de corte láser, elige qué hace cada color (corte, grabado hundido o línea marcada), dale altura y descarga el STL para imprimir en 3D o tallar en relieve. Placa base opcional para llaveros, placas y letreros; modo espejo para sellos. Sin subir tu archivo.",
    meta: "Convierte gratis tu SVG o DXF en STL: elige qué color se corta, se graba o se marca, dale altura e imprime en 3D o talla en relieve.",
  },
  {
    slug: "anidado-piezas",
    nombre: "Anidado de piezas",
    texto: "Acomoda muchas piezas en tus hojas de material para desperdiciar menos.",
    icono: "anidado",
    acceso: "gratis",
    titulo: "Anidado de piezas DXF en hojas gratis",
    descripcion:
      "Sube tus piezas en DXF o SVG, di cuántas de cada una y el tamaño de la hoja: te las acomodamos con giro de 90° y separación de kerf, y descargas el DXF con todas las hojas listo para cortar.",
    meta: "Acomoda tus piezas DXF o SVG en hojas de material para desperdiciar menos: con giro y separación de kerf. Descarga el DXF gratis.",
  },
  {
    slug: "celosias",
    nombre: "Celosías y paneles decorativos",
    texto: "Paneles calados para divisores, puertas, plafones y fachadas: 10 patrones.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Celosías y paneles decorativos CNC gratis",
    descripcion:
      "Diseña gratis celosías y paneles calados para divisores, puertas de closet, plafones y fachadas: 10 patrones, medidas, marco y puente entre huecos. Descarga DXF, SVG o PDF para router, láser o plasma.",
  },
  {
    slug: "celosia-desde-imagen",
    nombre: "Celosía desde imagen",
    texto: "Sube la foto de la celosía que te gustó y sale el panel listo para plasma, láser o router.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Celosía desde imagen: de foto a DXF para plasma y láser",
    descripcion:
      "Sube la foto o captura de una celosía, enderézala con 4 puntos y elige plasma, láser o router y el espesor: la app quita huecos que no se cortan, engruesa puentes delgados y une las piezas sueltas. Descarga gratis el panel con marco en DXF, SVG o PDF.",
    meta: "Convierte la foto de una celosía en un panel listo para plasma, láser o router: revisa puentes, huecos e islas y descarga gratis el DXF.",
  },
  {
    slug: "patron-voronoi",
    nombre: "Patrón Voronoi",
    texto: "Celdas irregulares para celosías, lámparas, mesas y mosaicos: cada clic, un diseño nuevo.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Generador de patrón Voronoi para láser y CNC",
    descripcion:
      "Crea gratis paneles y mosaicos con patrón Voronoi: rectángulo o círculo, cuántas celdas, puente, redondeo y dónde van más celdas. Cada clic da un diseño nuevo. Descarga DXF, SVG o PDF para láser, router o plasma.",
    meta: "Genera gratis patrones Voronoi para celosías, lámparas y mosaicos: elige forma, celdas y puente y descarga el DXF o SVG para cortar.",
  },
  {
    slug: "bisagra-viva",
    nombre: "Bisagra viva (madera flexible)",
    texto: "Cortes que dejan doblar el MDF: cajas redondeadas, lámparas y libretas.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Bisagra viva para corte láser gratis (DXF)",
    descripcion:
      "Haz que el MDF o el triplay doble: elige el radio y el ángulo y el generador calcula la zona de cortes. Para cajas con esquinas curvas, lámparas y portadas de libreta. Descarga DXF, SVG o PDF.",
  },
  {
    slug: "codigo-qr",
    nombre: "Código QR para grabar",
    texto: "QR vectorial con texto y placa para grabar en láser o router.",
    icono: "grabado",
    acceso: "gratis",
    titulo: "Código QR en DXF y SVG para láser gratis",
    descripcion:
      "Convierte una liga en un código QR vectorial listo para grabar: placa con esquinas redondas, texto abajo como \"Escanea el menú\" y barreno para colgar. Descarga DXF, SVG o PDF.",
  },
  {
    slug: "rebanado-capas",
    nombre: "Rebanado en capas (3D a 2D)",
    texto: "Tu modelo 3D en capas numeradas para cortar y pegar, acomodadas en hojas.",
    icono: "anidado",
    acceso: "gratis",
    titulo: "Rebanar STL en capas para láser gratis",
    descripcion:
      "Sube un STL u OBJ, elige la altura y el espesor del material, y descarga las capas en DXF con número grabado, barrenos de alineación y acomodadas en tus hojas. Para esculturas, maquetas y topografía.",
  },
  {
    slug: "engranes",
    nombre: "Engranes",
    texto: "Engranes rectos que sí engranan, con su par y la distancia entre centros.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Generador de engranes en DXF gratis",
    descripcion:
      "Dibuja engranes rectos de evolvente que sí engranan: dientes, módulo, ángulo de presión, barreno con cuñero, rayos y el par con la distancia entre centros calculada. Descarga DXF, SVG o PDF.",
    meta: "Engranes rectos de evolvente que sí engranan: dientes, módulo, barreno con cuñero y rayos. Descarga gratis el DXF o SVG para cortar.",
  },
  {
    slug: "relojes",
    nombre: "Relojes de pared",
    texto: "Carátulas con números romanos o arábigos y el hueco del mecanismo.",
    icono: "grabado",
    acceso: "gratis",
    titulo: "Carátulas de reloj para láser y CNC gratis",
    descripcion:
      "Diseña la carátula de tu reloj: redonda, cuadrada o hexagonal, números romanos o arábigos grabados o calados, marcas de minutos, nombre al centro y el barreno del mecanismo. Descarga DXF, SVG o PDF.",
    meta: "Diseña la carátula de tu reloj de pared: forma, números romanos o arábigos, marcas y nombre. Descarga gratis el DXF para láser o CNC.",
  },
  {
    slug: "organizador-cajon",
    nombre: "Organizadores de cajón",
    texto: "Separadores a la medida del cajón que se encastran, para cubiertos, herramienta o fresas.",
    icono: "caja",
    acceso: "gratis",
    titulo: "Organizador de cajón a la medida (DXF gratis)",
    descripcion:
      "Pon las medidas de tu cajón y cuántos compartimentos quieres: el generador dibuja las tiras con ranuras de media madera, paredes y muescas para los dedos, acomodadas en tu hoja. Descarga DXF, SVG o PDF.",
    meta: "Pon las medidas de tu cajón y los compartimentos: te damos las tiras con ranuras de media madera listas para cortar. DXF gratis.",
  },
  {
    slug: "lamparas-capas",
    nombre: "Lámparas por capas",
    texto: "Costillas y anillos que se encastran, con el hueco del socket E27.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Lámparas de madera por capas para láser gratis",
    descripcion:
      "Elige la forma (esfera, gota, jarrón o cilindro), el alto, las costillas y los anillos: te damos todas las piezas encastrables con el hueco del socket, acomodadas en tus hojas. Descarga DXF, SVG o PDF.",
    meta: "Lámparas de madera por capas (esfera, gota, jarrón o cilindro) con piezas encastrables y hueco para el socket. DXF gratis.",
  },
  {
    slug: "estencil-letras",
    nombre: "Esténcil de letras",
    texto: "Plantillas de texto con puentes para pintar cajas, bultos y señalética.",
    icono: "letrero",
    acceso: "gratis",
    titulo: "Esténcil de letras en DXF gratis",
    descripcion:
      "Escribe el texto, elige la letra y descarga la plantilla con puentes en las islas (O, A, B, D) para pintar con aerosol cajas, costales y señalamientos. DXF, SVG o PDF.",
  },
  {
    slug: "marcos-portarretratos",
    nombre: "Marcos y portarretratos",
    texto: "Marco por capas con ranura para vidrio y foto, nombre grabado y pata.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Portarretratos y marcos para láser gratis",
    descripcion:
      "Elige el tamaño de la foto, el estilo del borde y un nombre o fecha: te damos el frente, la capa con ranura para vidrio y foto, la espalda y la pata para mesa o el colgador. Descarga DXF, SVG o PDF.",
    meta: "Marcos y portarretratos para corte láser: tamaño de foto, borde y nombre o fecha, con ranura para vidrio y pata. DXF y SVG gratis.",
  },
  {
    slug: "esferas-navidad",
    nombre: "Esferas navideñas con nombre",
    texto: "Adornos de Navidad personalizados: escribe los nombres y descarga una esfera por cada uno.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Esferas navideñas con nombre para láser gratis",
    descripcion:
      "Generador de esferas de Navidad personalizadas: elige el diseño (copos, estrellas, pinos, regalos…), escribe uno o varios nombres y descarga las esferas de una sola pieza, con las letras unidas, en DXF, SVG o PDF para corte láser, plotter o cartulina.",
    meta: "Esferas navideñas personalizadas con nombre: elige el diseño, escribe uno o varios nombres y descarga gratis el DXF o SVG para láser.",
  },
  {
    slug: "letreros-fiesta",
    nombre: "Letreros y toppers para fiestas",
    texto: "Feliz Año Nuevo, Felices Reyes, nombres de pareja o de cumpleaños: calados, de una pieza y con palitos.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Toppers y letreros calados para fiestas: Año Nuevo, Reyes, San Valentín (DXF gratis)",
    descripcion:
      "Escribe el texto (uno o dos renglones) y descarga un letrero calado para láser: las letras engrosadas y apoyadas en rieles, de una sola pieza, con uno o dos palitos para clavarlo en el pastel o en una maceta, y adornos de estrellas, corazones, coronas, flores, huevos de Pascua, birretes, calaveritas, calabazas o engranes. Trae los textos de cada fiesta: Año Nuevo, Día de Reyes, San Valentín, Semana Santa, Día del Niño, Día de las Madres, Día del Maestro, Día del Padre, Día del Ingeniero, graduación, regreso a clases, Fiestas Patrias, Halloween, Día de Muertos, Virgen de Guadalupe, cumpleaños y boda.",
    meta: "Toppers y letreros calados para láser: Feliz Año Nuevo, Felices Reyes, nombres y fechas. De una pieza, con palitos. DXF y SVG gratis.",
  },
  {
    slug: "corona-reyes",
    nombre: "Corona de Reyes para niños",
    texto: "Corona a la medida de la cabeza, con el nombre grabado y cierre ajustable, en cartulina o foami.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Corona de Reyes para niños con nombre, para corte láser (DXF gratis)",
    descripcion:
      "Pon el contorno de la cabeza y el nombre: sale la corona de Reyes con picos, picos con perla o almenas, el nombre en la capa de grabado y un cierre de pestaña con tres ranuras para ajustarla. Si no cabe en tu hoja, sale en dos partes. Para cartulina, papel kraft grueso o foami. DXF, SVG o PDF.",
    meta: "Corona de Reyes para niños a la medida de la cabeza, con su nombre y cierre ajustable. Para cartulina o foami. DXF y SVG gratis.",
  },
  {
    slug: "lampara-led",
    nombre: "Lámpara LED con nombres",
    texto: "Dos nombres y la fecha en una placa de acrílico que se ilumina: corazón, rectángulo o arco.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Lámpara LED de acrílico con nombres para San Valentín (DXF gratis para láser)",
    descripcion:
      "Escribe los dos nombres y la fecha, elige la silueta (corazón, rectángulo o arco) y pon las medidas de la ranura de tu base de luz: sale la placa de acrílico con su pestaña a la medida y los nombres en la capa de grabado, que es lo que se ilumina. Con opción de grabado al revés para grabar por detrás. DXF, SVG o PDF.",
    meta: "Lámpara LED de acrílico con nombres y fecha para San Valentín o aniversario: corazón, rectángulo o arco, con la pestaña a la medida de tu base. DXF y SVG gratis.",
  },
  {
    slug: "separador-libro",
    nombre: "Separadores de libro con nombre",
    texto: "Uno por alumno con su nombre grabado: el regalo del salón para el Día del Maestro.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Separadores de libro con nombre para corte láser: regalo del Día del Maestro (DXF gratis)",
    descripcion:
      "Escribe los nombres, uno por renglón, y descarga un separador por cada uno en el mismo archivo: el nombre grabado a lo largo, una frase chica (\"Gracias, maestra\"), un adorno abajo y el barreno para el listón. Formas recta, cola de listón o arco. En MDF de 3 mm o acrílico. DXF, SVG o PDF.",
    meta: "Separadores de libro con nombre para láser: uno por alumno, con frase y barreno para el listón. Regalo del Día del Maestro. DXF y SVG gratis.",
  },
  {
    slug: "papel-picado",
    nombre: "Papel picado en MDF",
    texto: "Calaveras, flores o estrellas caladas y tu texto al centro: Día de Muertos y Fiestas Patrias.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Papel picado para corte láser: Día de Muertos y Fiestas Patrias (DXF gratis)",
    descripcion:
      "Elige las figuras (calaveras, flores, estrellas, corazones o rombos), la orilla de abajo (ondas, picos o recta) y escribe el texto del centro: sale el papel picado calado de una sola pieza, con barrenos arriba para el cordón. Tú pones el tamaño y el puente mínimo entre calados. En MDF de 3 mm, cartulina o vinil. DXF, SVG o PDF.",
    meta: "Papel picado para láser con calaveras, flores o estrellas y tu texto: Día de Muertos, Fiestas Patrias. De una pieza, con barrenos para el cordón. DXF y SVG gratis.",
  },
  {
    slug: "regla-nombre",
    nombre: "Reglas escolares con nombre",
    texto: "Regla de 10 a 40 cm con milímetros y el nombre grabados: una por alumno para el regreso a clases.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Reglas escolares con nombre para corte láser: regreso a clases (DXF gratis)",
    descripcion:
      "Escribe los nombres, uno por renglón, y elige el largo: sale una regla por cada alumno, con las marcas de milímetros, medios y centímetros a la medida exacta, los números y el nombre grabados, y un barreno para colgarla. Todas en el mismo archivo, acomodadas para la cama del láser. En MDF de 3 mm o acrílico. DXF, SVG o PDF.",
    meta: "Reglas escolares con nombre para láser: milímetros y centímetros exactos, una por alumno, con barreno. Regreso a clases. DXF y SVG gratis.",
  },
  {
    slug: "posavasos-nombre",
    nombre: "Posavasos con nombre",
    texto: "Un posavasos por invitado, con su nombre grabado: redondo, cuadrado, hexagonal o corazón.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Posavasos con nombre para corte láser, router o plasma (DXF gratis)",
    descripcion:
      "Escribe los nombres, uno por renglón, y elige la forma y el tamaño: sale un posavasos por cada invitado, con un aro y el nombre grabados, todos en el mismo archivo. Elige tu máquina: láser CO₂ en MDF o acrílico, láser de fibra en lámina, router, plasma con el calibre de la lámina (el plasma no graba, así que sale el contorno limpio) o impresión 3D. DXF, SVG o PDF.",
    meta: "Posavasos con nombre para láser, router o plasma por calibre: bodas, XV años, bautizos y recuerdos. DXF y SVG gratis.",
  },
  {
    slug: "marcalugares",
    nombre: "Marcalugares y números de mesa",
    texto: "Pega tu lista de invitados y sale uno por persona: placa de pie, nombre calado, servilletero o marcacopas.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Marcalugares y números de mesa para corte láser, router o plasma (DXF gratis)",
    descripcion:
      "Pega la lista de invitados, uno por renglón, y salen todos los marcalugares en el mismo archivo. Elige placa de pie con su base, el nombre calado, servilletero con hueco para la servilleta o marcacopas que entra en el tallo. También hace números de mesa del 1 al que quieras. Con adorno de boda, XV años, bautizo, graduación o Navidad. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Marcalugares con nombre, servilleteros, marcacopas y números de mesa para láser, router, plasma o 3D. Pega tu lista. DXF y SVG gratis.",
  },
  {
    slug: "servilleteros",
    nombre: "Servilleteros con imagen y nombre",
    texto: "Sube la imagen de tu temática, ponle el nombre y sale el servilletero con sus ranuras al grueso del MDF.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Servilleteros personalizados en MDF con imagen y nombre (DXF gratis)",
    descripcion:
      "Sube el dibujo de la temática de la fiesta y la herramienta le quita el fondo, saca el contorno para cortar y los detalles para grabar. Escribe el nombre de la niña o el niño, o la temática, y elige cuántos necesitas. La argolla entra en ranuras hechas al grueso de tu material, o sale todo en una sola pieza. También sin imagen, con placa y nombre. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Haz servilleteros de MDF para fiestas infantiles, baby shower o bautizo: sube tu imagen, pon el nombre y descarga el DXF o SVG gratis.",
  },
  {
    slug: "numero-centro-mesa",
    nombre: "Número para centro de mesa",
    texto: "15, XV, 18, 50… de pie, en aro o con palitos para las flores, con nombre y adorno.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Número 15 para centro de mesa en láser, router o plasma (DXF gratis)",
    descripcion:
      "Haz el número para el centro de mesa de XV años, bautizo, boda de oro, primer año o graduación. Escribe 15, XV, 18, 50 o el que quieras, con el nombre y un adorno: corona, corazón, estrella, cruz, birrete o flor. De pie con su base, adentro de un aro o con dos palitos para clavarlo en las flores o en el pastel. Elige cuántos necesitas y salen todos en el mismo archivo. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Número 15, XV, 18 o 50 para centro de mesa, con nombre y corona. De pie, en aro o para flores. Láser, router, plasma o 3D. DXF y SVG gratis.",
  },
  {
    slug: "numero-casa",
    nombre: "Número de casa",
    texto: "Placa, silueta o dos capas, con calle o apellido y barrenos. Por calibre, listo para plasma.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Número de casa en lámina o madera: placa para plasma y láser (DXF gratis)",
    descripcion:
      "Escribe el número y la calle o el apellido, y elige el modelo: placa recta, de arco, clásica u ovalada; las cifras en silueta sobre un riel; o dos capas para que el número haga sombra. En plasma y 3D el número sale calado, con puentes para que no se caiga el centro del 0 o del 8. Lleva barrenos para colgarla. Eliges el calibre de la lámina o el grueso de la madera. Para plasma, láser de fibra, láser CO₂, router o impresión 3D. DXF, SVG o PDF.",
    meta: "Diseña el número de tu casa con calle o apellido: placa, silueta o dos capas, por calibre. Para plasma, láser o router. DXF y SVG gratis.",
  },
  {
    slug: "maceta-lamina",
    nombre: "Maceta de lámina",
    texto: "Jardinera a tu medida: una pieza para doblar o cinco para soldar, por calibre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Maceta o jardinera de lámina a tu medida: plantilla para plasma (DXF gratis)",
    descripcion:
      "Pon ancho, fondo, alto y cuánto se abre arriba, y sale la plantilla de la maceta. Doblada: una sola pieza con sus líneas de doblez, alivios en las esquinas y el descuento del doblez según el calibre. Soldada: cinco placas listas para puntear, para calibres gruesos. Con barrenos para el agua, cuántos litros de tierra le caben y el número de la casa o un nombre calado al frente. Para plasma o láser de fibra. DXF, SVG o PDF.",
    meta: "Plantilla de maceta o jardinera de lámina a tu medida, para doblar o soldar, con el calibre que uses. Para plasma o láser. DXF gratis.",
  },
  {
    slug: "tabla-quesos",
    nombre: "Tabla de quesos con nombre",
    texto: "Con mango, rectangular o redonda, con el nombre grabado, ranura y hoyo.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Tabla de quesos o para picar con nombre, para router y láser (DXF gratis)",
    descripcion:
      "Elige la forma (con mango, rectangular o redonda), las medidas, y escribe el nombre o apellido y la fecha. Sale el contorno para cortar, el nombre para grabar y la ranura alrededor para que no escurra, como una sola línea para fresa de bola. Con hoyo para agarrarla o colgarla. Un regalo de boda o de casa nueva que se vende bien. Para router, o para grabar en láser CO₂. DXF, SVG o PDF.",
    meta: "Haz tablas de quesos o para picar con nombre, ranura y mango, a tu medida. Para router CNC y láser. Descarga el DXF o SVG gratis.",
  },
  {
    slug: "corazon-nombres",
    nombre: "Corazón con dos nombres",
    texto: "Partido en dos mitades que embonan, de pie en su base o dos corazones cruzados.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Corazón con nombres de pareja para corte láser, plasma o router (DXF gratis)",
    descripcion:
      "Escribe los dos nombres y elige el modelo: un corazón partido en dos mitades que embonan como rompecabezas o se juntan por la línea de un latido, un corazón de pie en su base con la fecha, o dos corazones que se cruzan a media madera. Las mitades salen también en chico, con barreno para llavero. Las ranuras quedan al grueso de tu material y los nombres salen grabados o calados. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Corazón con los nombres de la pareja: en dos mitades que embonan, de pie o cruzado. Para láser, plasma o router. DXF y SVG gratis.",
  },
  {
    slug: "caja-rosas",
    nombre: "Caja para rosas o chocolates",
    texto: "Rectangular o de corazón, con charola a la medida de tus rosas y tapa con ventana.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Caja para rosas o chocolates para corte láser, con tapa de corazón (DXF gratis)",
    descripcion:
      "Pon cuántas rosas o chocolates lleva y cuánto miden, y la caja sale a la medida: paredes que se unen con dedos, charola con un hoyo por pieza y tapa con ventana de corazón y los nombres. También en forma de corazón, armada por capas que se pegan. La charola descansa en soportes, a la altura justa para que la rosa quede abajo de la tapa. Todo al grueso de tu material. Para láser CO₂ o router. DXF, SVG o PDF.",
    meta: "Caja para rosas eternas o chocolates, rectangular o de corazón, con charola, tapa con ventana y nombres. Para láser o router. DXF gratis.",
  },
  {
    slug: "portarretrato-pareja",
    nombre: "Portarretrato de pareja",
    texto: "Una foto, dos o una tira de tres, con ventana de corazón, nombres y fecha.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Portarretrato de pareja con corazón y nombres para corte láser (DXF gratis)",
    descripcion:
      "Pon el tamaño de tu foto, los nombres y la fecha, y sale el portarretrato en tres capas con su base: el frente con ventana de corazón o recta, el centro con el hueco donde entra la foto por arriba, y la espalda. Para una foto de los dos, dos fotos lado a lado o una tira de tres como las de cabina. Con corazones arriba o en la orilla. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Portarretrato de pareja a la medida de tu foto, con ventana de corazón, nombres y fecha. Para láser, router o plasma. DXF y SVG gratis.",
  },
  {
    slug: "calavera-catrina",
    nombre: "Calavera o catrina de encastre",
    texto: "De pie en su base o cruzada, con flores o sombrero de catrina.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Calavera y catrina de encastre para Día de Muertos (DXF gratis)",
    descripcion:
      "Calavera mexicana con flores, sombrero de catrina o sencilla. De pie, con dos patas que entran en su base y el nombre al frente; o dos que se cruzan a media madera y se paran solas. Los detalles que tu máquina no puede cortar a ese tamaño se quitan solos. Sale calada o grabada, con las ranuras al grueso de tu material. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Calavera o catrina de encastre para Día de Muertos, con nombre y base. Para láser, router, plasma por calibre o 3D. DXF y SVG gratis.",
  },
  {
    slug: "altar-muertos",
    nombre: "Altar de Muertos en miniatura",
    texto: "Con escalones de encastre de 2, 3 o 7 niveles, arco con el nombre y papel picado.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Altar de Muertos en miniatura para corte láser: 2, 3 o 7 niveles (DXF gratis)",
    descripcion:
      "Un altar de Día de Muertos que se arma sin clavos: dos costados en escalera, una repisa y un frente por nivel, y el arco de flores con el nombre de quien se recuerda. Elige 2, 3 o 7 niveles, el adorno (calaveras, flores o rombos) y las medidas de cada escalón. Todas las ranuras salen al grueso de tu material. Para láser CO₂ o router. DXF, SVG o PDF.",
    meta: "Altar de Día de Muertos en miniatura con escalones de encastre, de 2, 3 o 7 niveles y con nombre. Para láser o router. DXF y SVG gratis.",
  },
  {
    slug: "nacimiento",
    nombre: "Nacimiento de encastre",
    texto: "Portal de una pieza con el apellido, o figuras sueltas con su base.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Nacimiento navideño para corte láser, plasma o router (DXF gratis)",
    descripcion:
      "Dos modelos. Portal: San José, María, el Niño Jesús y la estrella en una sola pieza, con el apellido de la familia y su base. Figuras sueltas: cada una con su base, con Reyes Magos, ángel y oveja si los quieres. Los detalles salen grabados o calados según tu máquina, y las ranuras al grueso de tu material. Para láser CO₂, láser de fibra, router, plasma por calibre o impresión 3D. DXF, SVG o PDF.",
    meta: "Nacimiento navideño de encastre: portal con apellido o figuras con base. Para láser, router, plasma por calibre o 3D. DXF y SVG gratis.",
  },
  {
    slug: "calendario-adviento",
    nombre: "Calendario de adviento",
    texto: "24 cajoncitos numerados en su cajonera, o un árbol con 24 fichas.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Calendario de adviento para corte láser: 24 cajoncitos o árbol (DXF gratis)",
    descripcion:
      "Dos modelos. Cajonera: 24 cajoncitos con dedos y su número, en una rejilla que se cruza a media madera, en 3, 4, 6 u 8 columnas. Árbol: un pino de pie con 24 fichas numeradas que se cuelgan, una por día. Los números van en orden o revueltos. Tú pones el tamaño y el grueso del material. La cajonera es para láser CO₂; el árbol, para cualquier máquina. DXF, SVG o PDF.",
    meta: "Calendario de adviento con 24 cajoncitos numerados o árbol con fichas, a tu medida. Para láser, router, plasma o 3D. DXF y SVG gratis.",
  },
  {
    slug: "cruz-nombre",
    nombre: "Cruz con nombre y base",
    texto: "Una cruz con el nombre grabado a lo largo del palo y una base de encastre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Cruz con nombre y base para corte láser o plasma (DXF gratis)",
    descripcion:
      "Elige el alto y el ancho del palo, escribe el nombre y sale la cruz con esquinas redondeadas, el nombre grabado y una base con ranura donde se encastra. Para recuerdos de bautizo, primera comunión o en memoria de alguien. En láser CO₂ (MDF, acrílico), láser de fibra, router o plasma por calibre: la holgura de la ranura se ajusta al ancho del corte de cada máquina. DXF, SVG o PDF.",
    meta: "Cruz con nombre y base de encastre para láser, router o plasma por calibre. Bautizo, comunión, recuerdo. DXF y SVG gratis.",
  },
  {
    slug: "laberinto",
    nombre: "Laberinto para cortar",
    texto: "Un laberinto distinto cada vez, con entrada y salida, para regalo o para jugar.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Laberinto para corte láser o router: generador gratis (DXF y SVG)",
    descripcion:
      "Elige el lado y las celdas y sale un laberinto de camino único, con entrada arriba a la izquierda y salida abajo a la derecha, con las paredes grabadas y el marco cortado. Con el botón «Otro laberinto» sale uno distinto. Para láser CO₂, láser de fibra o router. DXF, SVG o PDF.",
    meta: "Generador de laberintos para láser o router: camino único, entrada y salida, distinto cada vez. DXF y SVG gratis.",
  },
  {
    slug: "soporte-celular",
    nombre: "Soporte de celular por capas",
    texto: "Escribe el grueso de tu celular con funda y el ángulo: sale el perfil para cortar y pegar por capas.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Soporte de celular para corte láser o router (DXF gratis)",
    descripcion:
      "Pon el grueso de tu celular con funda, el ancho del soporte y el ángulo: sale el perfil del soporte con la ranura inclinada y un labio al frente, y cuántas piezas iguales cortar para pegarlas una sobre otra. En MDF o acrílico de 3 a 6 mm, o impresión 3D. DXF, SVG o PDF.",
    meta: "Soporte de celular por capas para láser o router: a la medida de tu funda y tu ángulo. DXF y SVG gratis.",
  },
  {
    slug: "calendario-perpetuo",
    nombre: "Calendario perpetuo",
    texto: "Se corta una vez y sirve todos los años: cubos de escritorio, ventana con el mes completo o fichas que cuelgan.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Calendario perpetuo para corte láser, router o plasma (DXF gratis)",
    descripcion:
      "Elige entre tres modelos: cubos de escritorio con sus barras de meses, el mes completo con una regla que corre detrás de una ventana, o fichas grandes que cuelgan de tornillos. Pon el nombre, el tamaño y el grueso de tu material y salen todas las piezas listas para cortar, con la vista del calendario armado en la fecha que quieras. Las fichas también salen con los números calados para plasma, por calibre, y para impresión 3D. DXF, SVG o PDF.",
    meta: "Calendario perpetuo de cubos, ventana o fichas para láser, router, plasma por calibre o 3D. Con tu nombre. DXF y SVG gratis.",
  },
  {
    slug: "adornos-apellido",
    nombre: "Adornos navideños con apellido",
    texto: "Escribe \"Rivera\" o \"Sánchez\" y elige la forma: una pieza por familia, lista para cortar.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Esferas y adornos navideños con nombre o apellido para láser (DXF gratis)",
    descripcion:
      "Para quien no sabe diseñar: escribe uno o varios nombres o apellidos y descarga una pieza por cada uno. Calado: el nombre en cursiva cortado de lado a lado y apoyado en el marco (aro, gota, copo, corona de hojas, corazón o huella de mascota) con copos, moño, hojas o estrellas. Grabado: 12 formas (esfera, estrella, pino, campana, bota, corona, copo, casita, regalo, letrero, nochebuena o piñata) con el texto para grabar. DXF, SVG, PDF o STL.",
    meta: "Esferas y adornos navideños con nombre o apellido: calados o grabados, más de 40 combinaciones. Escribe el nombre y descarga gratis el DXF o SVG.",
  },
  {
    slug: "copos-nieve",
    nombre: "Copos de nieve para láser",
    texto: "Copos de nieve de una pieza: cada número de diseño da un copo distinto.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Copos de nieve para corte láser: generador gratis (DXF y SVG)",
    descripcion:
      "Generador de copos de nieve de seis brazos para corte láser o router: cada número de diseño da un copo distinto y de una sola pieza, con el grueso del trazo que aguante tu material y argolla para colgar. Descarga DXF, SVG o PDF gratis.",
    meta: "Copos de nieve para corte láser: cada número da un copo distinto, de una pieza y con argolla. DXF y SVG gratis para MDF o acrílico.",
  },
  {
    slug: "esfera-discos",
    nombre: "Esfera de discos encastrados",
    texto: "Dos discos con ranura que se cruzan y forman una esfera navideña, sin pegamento.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Esfera navideña 3D de discos encastrados para láser (DXF gratis)",
    descripcion:
      "Esfera navideña de dos discos que se encastran en cruz y forman volumen: elige el diámetro y el calado (copos, estrellas o círculos), pon el espesor, el kerf y la holgura de tu material, y descarga el DXF o SVG. Para láser o router, con hueso en las esquinas si usas fresa.",
    meta: "Esfera navideña de discos encastrados: diámetro, calado, espesor, kerf y holgura de tu material. DXF y SVG gratis para láser o router.",
  },
  {
    slug: "arbol-encastre",
    nombre: "Árbol de Navidad de encastre",
    texto: "Dos pinos que se cruzan y se paran solos: de adorno de mesa a árbol de jardín.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Árbol de Navidad de encastre para láser y router (DXF gratis)",
    descripcion:
      "Pino de dos piezas que se encastran en cruz y se para solo, sin pegamento: elige el alto, el ancho, los niveles y si lleva esferas caladas; pon el espesor, el kerf y la holgura de tu material. De 8 cm en MDF a 1.8 m en triplay con router. Descarga DXF o SVG gratis.",
    meta: "Árbol de Navidad de encastre: alto, niveles, esferas caladas, espesor y kerf. Se para solo. DXF y SVG gratis para láser o router.",
  },
  {
    slug: "fundas-celular",
    nombre: "Fundas de celular personalizadas",
    texto: "Elige tu celular, ponle tu nombre, un dibujo o tu logo y descarga la funda para imprimirla en 3D.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Funda de celular personalizada para imprimir en 3D: STL gratis",
    descripcion:
      "Elige tu modelo (POCO, Redmi, Samsung Galaxy, Motorola, Google Pixel, Honor, OPPO o compatible con iPhone) y la funda sale a su medida. Ponle nombre, ícono, tu imagen o un patrón, hundido, de dos colores o calado, y muévelo con el dedo. Si tu celular no está en la lista, escribe sus medidas o calca la cámara con una foto. Trae una prueba de ajuste rápida para confirmar cámara y botones antes de imprimir la funda completa en TPU flexible.",
    meta: "Funda de celular a tu medida para impresión 3D: elige tu modelo, ponle nombre, dibujo o logo y descarga el STL gratis, o pide que un taller la imprima.",
  },
  {
    slug: "piezas-dron",
    nombre: "Piezas para dron para imprimir en 3D",
    texto: "Chasis, guarda-hélices, patas, monturas de cámara y antena, y organizador de baterías, a tu medida.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Piezas para dron para imprimir en 3D: STL gratis a tu medida",
    descripcion:
      "Veinte piezas para armar o reparar tu dron: chasis en X, guarda-hélice, protector de brazo, patas, montura inclinada para cámara de acción, portafiltro, soportes de antena, adaptadores de torre y de cámara, base para batería, mástil de GPS, sujetador de hélices, tapa para el conector, organizador de baterías, gancho de pared y base para puertas de práctica. Mide tu dron, ajusta y descarga el STL. O pide que un taller te lo imprima.",
    meta: "Piezas para dron para impresión 3D a tu medida: chasis, guarda-hélice, patas, monturas de cámara y antena, adaptadores y más. STL gratis.",
  },
  {
    slug: "armazones-lentes",
    nombre: "Armazones de lentes para imprimir en 3D",
    texto: "Redondo, rectangular, clásico, aviador, ojo de gato, hexagonal u ovalado, a la medida de tu cara.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Armazones de lentes para imprimir en 3D: STL gratis a tu medida",
    descripcion:
      "Siete armazones de lentes con varillas que se doblan: redondo, rectangular, clásico, aviador, ojo de gato, hexagonal y ovalado. Pon las medidas de óptica que traen grabadas tus lentes (ancho del lente, puente y varilla), el grueso de tus micas y descarga el frente y las dos varillas. Trae también lente de muestra para la óptica, topes de oreja, estuche y soporte. Los lentes graduados los corta y monta una óptica; no son lentes de seguridad.",
    meta: "Armazones de lentes para impresión 3D a tu medida: redondo, aviador, ojo de gato y más, con varillas que se doblan. STL gratis.",
  },
  {
    slug: "utensilios-cocina",
    nombre: "Utensilios de cocina para imprimir en 3D",
    texto: "Medidores, embudo, abridor, porta tacos, especiero y organizadores, a tu medida.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Utensilios de cocina para imprimir en 3D: STL gratis a tu medida",
    descripcion:
      "Catorce utensilios a tu medida: cuchara medidora con los mililitros exactos, embudo, medidor de espagueti, abridor de botellas, escalera para especias, porta esponja, descansa cucharas, organizador de tapas, porta tacos, raspador de masa, aros para emparejar masa, tapa para lata, colgador y pala para pastel. Ajusta y descarga el STL. Para alimentos secos o contacto breve, y se lavan a mano.",
    meta: "Utensilios de cocina para impresión 3D a tu medida: cuchara medidora, embudo, abridor, porta tacos, especiero y más. STL gratis.",
  },
  {
    slug: "mascotas-3d",
    nombre: "Cosas para mascotas para imprimir en 3D",
    texto: "Base para el plato, pala de croquetas, porta bolsas, perchero y casita, con el nombre de tu mascota.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Cosas para perros y gatos para imprimir en 3D, con su nombre: STL gratis",
    descripcion:
      "Diez piezas para tu mascota, a tu medida: base para plato de acero, inserto para que coma despacio, pala medidora de croquetas, porta bolsas para la correa, juguete para esconder premios, perchero para correas, pala para el arenero, marco para la huella, casita para hámster y protector de cable contra mordidas. A seis les pones su nombre en relieve. Ajusta y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Piezas para mascotas para impresión 3D con su nombre: base para plato, pala de croquetas, porta bolsas, perchero, casita y más. STL gratis.",
  },
  {
    slug: "trofeos-3d",
    nombre: "Trofeos y medalleros para imprimir en 3D",
    texto: "Copas, trofeos de lugar, medalla que gira, medallero, caja y soporte, con el nombre de quien gana.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Trofeos, medalleros y cajas para medallas en 3D: STL gratis con nombre",
    descripcion:
      "Ocho modelos a tu medida: copa con asas, copa en espiral, trofeo de primer, segundo o tercer lugar, trofeo de estrella, medalla que gira, medallero de pared con ganchos, caja redonda para medalla y soporte de mesa. A todos les pones un nombre en relieve. Ajusta y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Trofeos y medalleros para impresión 3D con nombre: copa, espiral, primer lugar, estrella, medalla que gira, caja y soporte. STL gratis.",
  },
  {
    slug: "escritorio-3d",
    nombre: "Cosas de escritorio para imprimir en 3D",
    texto: "Porta celular, lapicero, organizador, placa con tu puesto, soporte para audífonos y base vertical para laptop, con tu nombre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Porta celular, lapicero y placas de escritorio en 3D: STL gratis con tu nombre",
    descripcion:
      "Nueve piezas para tu escritorio u oficina, a tu medida: porta celular con nombre, porta celular con figura, lapicero, organizador, placa con nombre y puesto, soporte para audífonos, base para control de videojuegos, ordenador de cables y base vertical para laptop. A todas les pones tu nombre o un dibujo en relieve. Ajusta y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Porta celular, lapicero, organizador, placa de escritorio y soporte para audífonos en 3D con tu nombre. STL gratis a tu medida.",
  },
  {
    slug: "religiosos-3d",
    nombre: "Cruces y recuerdos religiosos en 3D",
    texto: "Cruces para rosario, denario, cruz de mesa, caja para rosario y medallas, con nombre y en lote.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Cruces para rosario, denarios y medallas en 3D: STL gratis con nombre",
    descripcion:
      "Cinco modelos para bautizo, primera comunión o para tu casa: cruz para rosario o dije en seis estilos, denario de bolsillo, cruz de mesa, caja para rosario y medalla con virgen, Jesús, ángel, paloma o cáliz. Escribe el nombre, elige cuántas piezas y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Cruces para rosario, denario de bolsillo, cruz de mesa, caja para rosario y medallas religiosas en 3D con nombre. STL gratis.",
  },
  {
    slug: "llaveros-3d",
    nombre: "Llaveros y recuerdos para imprimir en 3D",
    texto: "Llavero con tu nombre, con figura, de pareja y con moneda, imán de recuerdo, etiqueta de mochila y tirador de cierre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Llaveros con nombre, de pareja e imanes de recuerdo en 3D: STL gratis",
    descripcion:
      "Siete modelos para vender o regalar: llavero con la forma de tu nombre, llavero con doce figuras, llavero con moneda para el carrito del súper, llavero de pareja en dos mitades, imán de recuerdo con el nombre de tu ciudad, etiqueta de mochila o maleta y tiradores de cierre con nombre. Ajusta las medidas, elige cuántas piezas y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Llaveros con nombre para impresión 3D: con figura, de pareja, con moneda para el carrito e imán de recuerdo de tu ciudad. STL gratis.",
  },
  // juegos, auto, baño y refacciones, y regalos con nombre (27 dic 2026)
  {
    slug: "juegos-3d",
    nombre: "Juegos de mesa y videojuegos en 3D",
    texto: "Torre y bandeja de dados, porta barajas, caja para mazo con contador, bases para miniaturas, spinner y soporte para consola, con tu nombre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Torre de dados, porta barajas y soporte para consola en 3D: STL gratis con nombre",
    descripcion:
      "Doce modelos para tu mesa de juego y tu rincón de videojuegos: torre de dados, bandeja para dados, porta barajas, atril para tu mano de cartas, caja para mazo con contador de puntos, bases para miniaturas, losetas hexagonales de terreno, spinner con balero, llavero giratorio, soporte para consola portátil, repisa para cajas de juegos y gancho para el control o los audífonos bajo el escritorio. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Torre y bandeja de dados, porta barajas, atril de cartas, spinner y soporte para consola portátil en 3D con tu nombre. STL gratis a tu medida.",
  },
  {
    slug: "auto-3d",
    nombre: "Accesorios para el auto en 3D",
    texto: "Adaptador de portavasos para tu termo, gancho para la cabecera, soporte de celular para la rejilla del aire y clip de lentes para la visera, a la medida de tu coche.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Adaptador de portavasos, gancho de cabecera y soporte de celular en 3D: STL gratis",
    descripcion:
      "Cuatro accesorios a la medida de tu coche: adaptador para que tu termo quepa en el portavasos, gancho para colgar bolsas en la cabecera, soporte de celular que se prende de la rejilla del aire y clip para guardar los lentes en la visera. Mide, ajusta y descarga el STL, o pide que un taller te lo imprima en PETG, que aguanta el calor.",
    meta: "Adaptador de portavasos para termo, gancho para la cabecera del asiento y soporte de celular para la rejilla del aire en 3D. STL gratis a tu medida.",
  },
  {
    slug: "hogar-3d",
    nombre: "Casa en 3D: baño, macetas, ayudas y refacciones",
    texto: "Jabonera, porta cepillos, macetas con autorriego o de pared, pastillero semanal, abridor de frascos, engranes, perillas y regatones.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Jabonera, macetas, pastillero, engranes y refacciones en 3D: STL gratis a tu medida",
    descripcion:
      "Doce piezas que hacen falta o se rompen en casa: jabonera con drenaje, porta cepillos de dientes, maceta con autorriego, maceta de pared o colgante, pastillero semanal, abridor de frascos, engrosador de mango, asa para las bolsas del súper, engrane recto, perilla para el ventilador o la lavadora, tapón o regatón para tubo redondo o cuadrado y nivelador de mueble con tornillo. Pon tus medidas y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Jabonera, macetas con autorriego, pastillero semanal, abridor de frascos, engranes, perillas, regatones y niveladores en 3D. STL gratis a tu medida.",
  },
  {
    slug: "regalos-nombre-3d",
    nombre: "Regalos con nombre en 3D",
    texto: "Dos nombres en uno, base de exhibición con placa, luz de noche, anillo, dije con inicial, serpiente articulada y silbato con nombre.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Dos nombres en uno, luz de noche, anillo y dije con inicial en 3D: STL gratis",
    descripcion:
      "Siete regalos con nombre: la pieza de dos nombres que se lee distinto de cada lado, base de exhibición con placa para tu figura o trofeo, luz de noche para vela LED, anillo con nombre, dije con inicial, serpiente articulada que sale armada de la impresora y silbato con nombre. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima.",
    meta: "Dos nombres en uno, base de exhibición con placa, luz de noche, anillo con nombre y dije con inicial en 3D. STL gratis a tu medida.",
  },
  {
    slug: "navidad-3d",
    nombre: "Adornos navideños para imprimir en 3D",
    texto: "Esferas, árboles, estrella para la punta y casitas para vela LED, a tu medida.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Adornos navideños para imprimir en 3D: STL gratis a tu medida",
    descripcion:
      "Esferas de costillas en espiral, facetadas, de rodajas y abribles para regalo; árbol en espiral y árbol de estrellas para armar; estrella para la punta y casitas para vela LED. Mueve las medidas y descarga el STL gratis, pensado para imprimir sin soportes. O pide que un taller te lo imprima.",
    meta: "Adornos navideños para impresión 3D a tu medida: esferas, árboles, estrella y casitas para vela LED. STL gratis, sin soportes.",
  },
  {
    slug: "organizador-herramientas",
    nombre: "Organizador de herramientas desde foto",
    texto: "Toma una foto de tus herramientas sobre una hoja y te damos el inserto con la silueta de cada una.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Organizador de herramientas desde una foto: inserto de espuma o MDF gratis (DXF y STL)",
    descripcion:
      "Pon tus herramientas sobre una hoja carta o A4, toma una foto desde arriba y te damos el inserto con la silueta exacta de cada una, con holgura y hueco para los dedos: DXF para cortar espuma o MDF en láser o router, y STL para imprimirlo. La foto no sale de tu equipo.",
    meta: "Inserto para tu caja de herramientas desde una foto: silueta exacta con holgura, en DXF para espuma o MDF y STL para imprimir. Gratis.",
  },
  {
    slug: "reloj-palabras",
    nombre: "Reloj de palabras",
    texto: "Reloj que escribe la hora con letras que se iluminan: frente calado, rejilla y fondo para LEDs.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Reloj de palabras en español para láser gratis (DXF)",
    descripcion:
      "Haz un reloj de palabras que dice la hora en español (\"SON LAS TRES Y CUARTO\"): te damos el frente con las letras caladas en letra esténcil, la rejilla que separa la luz de cada letra y el fondo para los LEDs, más la tabla de qué LED prender con cada palabra. Descarga gratis el DXF, SVG o PDF.",
    meta: "Reloj de palabras en español para corte láser: frente con letras caladas, rejilla y fondo para LEDs, y la tabla de LEDs. Gratis.",
  },
  {
    slug: "mapa-topografico",
    nombre: "Mapa topográfico por capas",
    texto: "Montañas, volcanes y barrancas reales en capas de MDF o acrílico para apilar.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Mapa topográfico por capas para láser gratis (DXF)",
    descripcion:
      "Escoge un lugar (Pico de Orizaba, Popocatépetl, Barranca del Cobre…) o pon sus coordenadas y te damos las capas del relieve real para cortar en láser y apilar, cada una con la silueta de la siguiente rayada para pegarlas en su lugar. Acomodadas en tus hojas. Descarga gratis el DXF, SVG o PDF.",
    meta: "Mapas topográficos 3D por capas de lugares reales de México para corte láser: escoge el lugar y baja las capas en DXF. Gratis.",
  },
  {
    slug: "pruebas-maquina",
    nombre: "Pruebas de kerf y material",
    texto: "Mide el kerf de tu láser, encuentra el ajuste de tus ranuras y la mejor potencia × velocidad para cada material.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Prueba de kerf y matriz de potencia y velocidad para láser gratis",
    descripcion:
      "Tres pruebas para calibrar tu máquina: medir el kerf (ancho de corte) con un marco de 10 tiras, encontrar la ranura que ajusta justo con tu material y una matriz de potencia × velocidad con una capa de color por cuadro para LightBurn. Descarga gratis el SVG, DXF o PDF.",
    meta: "Calibra tu láser gratis: prueba de kerf, prueba de ajuste de ranuras y matriz de potencia × velocidad con capas para LightBurn.",
  },
  {
    slug: "desarrollo-lamina",
    nombre: "Desarrollo de lámina",
    texto: "Plantillas planas para pailería y plasma: conos y reducciones, transición cuadrado a redondo y boca de pescado.",
    icono: "generador",
    acceso: "gratis",
    titulo: "Desarrollo de lámina gratis: cono, cuadrado a redondo y boca de pescado (DXF)",
    descripcion:
      "Pon las medidas y descarga gratis la plantilla plana en DXF para cortar en plasma o láser: cono y cono truncado (reducción) en una o varias partes, transición de cuadrado o rectángulo a redondo por triangulación con líneas de doblez, y boca de pescado para unir tubos a cualquier ángulo. Con el espesor de la lámina.",
    meta: "Plantillas de lámina en DXF gratis: cono y reducción, transición cuadrado a redondo y boca de pescado para tubos. Para plasma.",
  },
  {
    slug: "placa-redonda",
    nombre: "Placa redonda con texto en arco",
    texto: "Letrero redondo: texto en arco arriba y abajo, monograma al centro y aro. DXF para láser o router.",
    icono: "letrero",
    acceso: "gratis",
    titulo: "Letrero redondo con texto en arco y monograma gratis (DXF)",
    descripcion:
      "Haz un letrero redondo para tu negocio, casa o evento: texto en arco arriba y abajo (los dos se leen al derecho), iniciales o monograma al centro, aro en la orilla y adornos a los lados. Descarga gratis el DXF, SVG o PDF para láser o router CNC.",
    meta: "Letrero redondo con texto en arco arriba y abajo y monograma al centro. Descarga gratis el DXF o SVG para láser o router.",
  },
  {
    slug: "incrustaciones",
    nombre: "Incrustaciones (inlay)",
    texto: "Bolsillo y pieza que encajan, compensados por tu fresa. De un texto o tu dibujo SVG/DXF.",
    icono: "letrero",
    acceso: "gratis",
    titulo: "Incrustaciones (inlay) para router CNC y láser gratis",
    descripcion:
      "De un texto o tu dibujo (SVG o DXF) te damos el bolsillo para vaciar en la madera base y la pieza que entra, ya compensados por el radio de tu fresa (1/16, 1/8 o 1/4 de pulgada) y con la holgura para el pegamento. Para letreros y tablas con incrustaciones de madera de contraste o acrílico.",
    meta: "Incrustaciones (inlay) que sí encajan: bolsillo y pieza compensados por tu fresa, de un texto o tu SVG/DXF. Gratis.",
  },
  {
    slug: "etiquetas-braille",
    nombre: "Etiquetas en braille",
    texto: "Placas con el texto en braille español en relieve (y en letras para quien ve). STL para imprimir.",
    icono: "llavero",
    acceso: "gratis",
    titulo: "Etiquetas en braille para imprimir en 3D gratis (STL)",
    descripcion:
      "Escribe el texto y descarga gratis la placa en braille español con los puntos a la medida estándar: signo de mayúscula, de número, acentos y ñ, con el texto en letras arriba si quieres. Para baños, puertas, elevadores, medicinas y frascos. STL o 3MF a dos colores.",
    meta: "Placas en braille español para imprimir en 3D: puntos a la medida estándar, acentos y ñ, con texto visible. Descarga el STL gratis.",
  },
  {
    slug: "etiquetas-cajas",
    nombre: "Etiquetas para cajas",
    texto: "Etiquetas de la medida que quieras (36 × 11 para Gridfinity) con texto ajustado e ícono. Muchas de una vez.",
    icono: "llavero",
    acceso: "gratis",
    titulo: "Etiquetas para cajas organizadoras y Gridfinity gratis (STL y DXF)",
    descripcion:
      "Escribe una etiqueta por línea y descárgalas todas: placas de la medida que quieras (36 × 11 mm para Gridfinity, cajones o tornillería) con el texto ajustado y un ícono opcional. STL para imprimir a uno o dos colores, o DXF para láser.",
    meta: "Etiquetas para cajas organizadoras y Gridfinity: escribe una por línea y baja los STL o el DXF para láser. Gratis.",
  },
  {
    slug: ESCANEAR,
    nombre: "Imagen a 3D con IA",
    texto: "Sube una foto y la IA crea el modelo 3D con textura en minutos. Descarga GLB o STL. 1 gratis al mes.",
    icono: "ia",
    acceso: "creditos",
    titulo: "Imagen a 3D con IA: de foto a modelo STL y GLB",
    descripcion:
      "Convierte una imagen en un modelo 3D con inteligencia artificial: sube la foto de una figura, pieza o producto y en 3 a 5 minutos descargas el modelo con textura en GLB y en STL para impresión 3D o router CNC. El primero de cada mes es gratis.",
    meta: "Convierte una foto en modelo 3D con IA: en 3 a 5 minutos descargas el GLB con color y el STL para imprimir o maquinar. El primero es gratis.",
  },
]

export const buscarHerramientaDiseno = (slug: string) => HERRAMIENTAS_DISENO.find((h) => h.slug === slug)

// Los generadores (todo menos el escaneo), para las redirecciones y el mapa
export const SLUGS_GENERADORES = HERRAMIENTAS_DISENO.filter((h) => h.slug !== ESCANEAR).map((h) => h.slug)

// Enlace de un servicio de servicios-datos: el Generador 2D y 3D y sus
// generadores gratis abren el espacio /disenar (sin pasar por la redirección);
// lo demás sigue en /servicios/<slug>.
export const enlaceServicio = (slug: string) => {
  if (slug === "generador-2d-3d") return "/disenar"
  const h = slug.startsWith("generador-2d-3d/") ? slug.slice("generador-2d-3d/".length) : ""
  return h && SLUGS_GENERADORES.includes(h) ? `/disenar/${h}` : `/servicios/${slug}`
}

// ── Estudios de pantalla completa ──────────────────────────────────────────
// Las herramientas se abren dentro de dos estudios: el 3D (modelos para ver,
// imprimir o maquinar en volumen) y el 2D (vectores para corte láser, router
// y plasma). Cada estudio enseña sus herramientas como pestañas arriba.
export type Estudio = "3d" | "2d"

export const ESTUDIOS: Record<Estudio, { nombre: string; herramientas: { slug: string; corto: string }[] }> = {
  "3d": {
    nombre: "3D Studio",
    herramientas: [
      // Ordenadas por módulo (MODULOS["3d"], opción A de Vlado, 16 dic 2026)
      { slug: ESCANEAR, corto: "Imagen a 3D" },
      { slug: "letras-3d", corto: "Letras 3D" },
      { slug: "llaveros", corto: "Llaveros y placas" },
      { slug: "fundas-celular", corto: "Fundas de celular" },
      { slug: "piezas-dron", corto: "Piezas para dron" },
      { slug: "armazones-lentes", corto: "Armazones de lentes" },
      { slug: "utensilios-cocina", corto: "Utensilios de cocina" },
      { slug: "mascotas-3d", corto: "Mascotas" },
      { slug: "trofeos-3d", corto: "Trofeos y medallas" },
      { slug: "escritorio-3d", corto: "Escritorio" },
      { slug: "religiosos-3d", corto: "Cruces y religiosos" },
      { slug: "llaveros-3d", corto: "Llaveros con figura" },
      { slug: "regalos-nombre-3d", corto: "Regalos con nombre" },
      { slug: "juegos-3d", corto: "Juegos y videojuegos" },
      { slug: "auto-3d", corto: "Auto" },
      { slug: "hogar-3d", corto: "Casa y refacciones" },
      { slug: "cortadores-galletas", corto: "Cortadores de galletas" },
      { slug: "texturizador", corto: "Texturizador" },
      { slug: "navidad-3d", corto: "Navidad" }, // temporada: se baja al final después del 6 de enero
      { slug: "modelos-3d", corto: "Modelos 3D" },
      { slug: "ferulas-3d", corto: "Férulas" },
      { slug: "patrones-3d", corto: "Patrones paramétricos" },
      { slug: "partir-3d", corto: "Partir modelo" },
      { slug: "stl-a-bloques", corto: "STL a bloques" },
      { slug: "moldes-3d", corto: "Moldes" },
    ],
  },
  "2d": {
    nombre: "2D Studio",
    herramientas: [
      { slug: "disenos-2d", corto: "Diseños" }, // catálogo: una página por diseño (lib/generador/disenos2d)
      { slug: "adornos-apellido", corto: "Navidad" }, // con apellido + esfera con nombre + copo + discos + árbol; temporada
      { slug: "letreros-fiesta", corto: "Fiestas" }, // letreros y toppers de cada temporada + corona de Reyes
      { slug: "posavasos-nombre", corto: "Mesa y casa" }, // posavasos + cruz + laberinto + soporte de celular + calendario perpetuo + marcalugares + servilleteros + número de centro de mesa + número de casa + maceta de lámina + tabla de quesos
      { slug: "caja-con-juntas", corto: "Cajas" },
      { slug: "vectorizador", corto: "Imagen" }, // vectorizador + foto a grabado + litofanía
      { slug: "letreros", corto: "Letreros y placas" }, // letreros + esténcil + código QR
      { slug: "rompecabezas", corto: "Juegos y mecanismos" }, // rompecabezas + engranes
      { slug: "plantillas-empaque", corto: "Empaques" },
      { slug: "convertidor", corto: "Archivos" }, // convertidor + anidado + rebanado + SVG a STL
      { slug: "celosias", corto: "Patrones" }, // celosías + patrones radiales + bisagra viva
      { slug: "relojes", corto: "Decoración" }, // relojes + marcos + lámparas
    ],
  },
}

// Herramientas que son un modo de otra: su pestaña es la de la herramienta que las junta
// (el catálogo de cajas, /disenar/cajas, también cuenta como "Cajas")
export const PESTANA_DE_MODO: Record<string, string> = {
  "organizador-cajon": "caja-con-juntas",
  // Patrones de corte
  "patrones-radiales": "celosias",
  "bisagra-viva": "celosias",
  "patron-voronoi": "celosias",
  "celosia-desde-imagen": "celosias",
  // Letreros y placas
  "estencil-letras": "letreros",
  "codigo-qr": "letreros",
  "placa-redonda": "letreros",
  incrustaciones: "letreros",
  // Imagen
  "imagen-multicapa": "vectorizador",
  "grabado-foto": "vectorizador",
  "litofania-relieve": "vectorizador",
  "organizador-herramientas": "vectorizador",
  // Archivos
  "anidado-piezas": "convertidor",
  "rebanado-capas": "convertidor",
  "svg-a-stl": "convertidor",
  "pruebas-maquina": "convertidor",
  "desarrollo-lamina": "convertidor",
  // Decoración
  "marcos-portarretratos": "relojes",
  "lamparas-capas": "relojes",
  // Fiestas
  "corona-reyes": "letreros-fiesta",
  "lampara-led": "letreros-fiesta",
  "separador-libro": "letreros-fiesta",
  "papel-picado": "letreros-fiesta",
  "regla-nombre": "letreros-fiesta",
  "corazon-nombres": "letreros-fiesta",
  "caja-rosas": "letreros-fiesta",
  "portarretrato-pareja": "letreros-fiesta",
  "calavera-catrina": "letreros-fiesta",
  "altar-muertos": "letreros-fiesta",
  "cruz-nombre": "posavasos-nombre",
  laberinto: "posavasos-nombre",
  "soporte-celular": "posavasos-nombre",
  "calendario-perpetuo": "posavasos-nombre",
  marcalugares: "posavasos-nombre",
  servilleteros: "posavasos-nombre",
  "numero-centro-mesa": "posavasos-nombre",
  "numero-casa": "posavasos-nombre",
  "maceta-lamina": "posavasos-nombre",
  "tabla-quesos": "posavasos-nombre",
  // Navidad
  "esferas-navidad": "adornos-apellido",
  nacimiento: "adornos-apellido",
  "calendario-adviento": "adornos-apellido",
  "copos-nieve": "adornos-apellido",
  "esfera-discos": "adornos-apellido",
  "arbol-encastre": "adornos-apellido",
  "reloj-palabras": "relojes",
  "mapa-topografico": "relojes",
  // Muebles
  // Juegos y mecanismos
  engranes: "rompecabezas",
  // Llaveros y placas (3D)
  "etiquetas-braille": "llaveros",
  "etiquetas-cajas": "llaveros",
}

export const pestanaDe = (slug: string) => PESTANA_DE_MODO[slug] || slug

export const estudioDe = (slug: string): Estudio =>
  ESTUDIOS["3d"].herramientas.some((h) => h.slug === pestanaDe(slug)) ? "3d" : "2d"

// ── Módulos del 2D Studio ──────────────────────────────────────────────────
// En la computadora el 2D Studio se acomoda como un programa de dibujo:
// arriba los módulos, abajo las pestañas del módulo y en la tercera fila las
// variantes de la herramienta abierta. Cada pestaña sigue siendo la misma
// dirección de siempre (no cambia nada para Google); sólo se agrupan.
// En el celular siguen todas las pestañas en una tira, como antes.
export type Modulo = { id: string; nombre: string; pestanas: string[] }

export const MODULOS_2D: Modulo[] = [
  { id: "disenos", nombre: "Diseños", pestanas: ["disenos-2d"] },
  { id: "productos", nombre: "Productos", pestanas: ["caja-con-juntas", "plantillas-empaque", "relojes"] },
  { id: "letreros", nombre: "Letreros y gráficos", pestanas: ["letreros", "vectorizador", "celosias"] },
  { id: "temporada", nombre: "Temporada y regalos", pestanas: ["adornos-apellido", "letreros-fiesta", "posavasos-nombre", "rompecabezas"] },
  { id: "archivos", nombre: "Archivos y producción", pestanas: ["convertidor"] },
]

// ── Módulos del 3D Studio ──────────────────────────────────────────────────
// Eran 11 pestañas sueltas; Vlado eligió juntarlas en 5 por tema (opción A,
// 16 dic 2026). Cada herramienta conserva su dirección; arriba van los 5
// módulos y abajo las herramientas del módulo abierto (también en el celular).
export const MODULOS_3D: Modulo[] = [
  { id: "imagen", nombre: "Imagen a 3D", pestanas: [ESCANEAR] },
  { id: "texto", nombre: "Texto y nombres", pestanas: ["letras-3d", "llaveros"] },
  { id: "celular", nombre: "Celular, dron y lentes", pestanas: ["fundas-celular", "piezas-dron", "armazones-lentes"] }, // 25 dic 2026
  { id: "cocina", nombre: "Cocina y mascotas", pestanas: ["utensilios-cocina", "mascotas-3d", "cortadores-galletas", "texturizador", "navidad-3d"] },
  { id: "modelos", nombre: "Modelos a tu medida", pestanas: ["modelos-3d", "escritorio-3d", "trofeos-3d", "ferulas-3d", "patrones-3d"] },
  { id: "regalos", nombre: "Regalos y recuerdos", pestanas: ["llaveros-3d", "regalos-nombre-3d", "religiosos-3d"] }, // 27 dic 2026
  { id: "casa", nombre: "Casa, auto y juegos", pestanas: ["hogar-3d", "auto-3d", "juegos-3d"] }, // 27 dic 2026
  { id: "stl", nombre: "Herramientas STL", pestanas: ["stl-a-bloques", "partir-3d", "moldes-3d"] },
]

export const MODULOS: Record<Estudio, Modulo[]> = { "3d": MODULOS_3D, "2d": MODULOS_2D }

// Módulo de una herramienta (o de uno de sus modos); el primero de su estudio si no está en ninguno
export const moduloDe = (slug: string) => {
  const p = pestanaDe(slug)
  const lista = MODULOS[estudioDe(slug)]
  return lista.find((m) => m.pestanas.includes(p)) || lista[0]
}

// Herramientas (o pestañas) que abren con variantes a la vista (SelectorModos).
// La barra les aparta la tercera fila desde el primer pintado para que no
// brinque al cargar.
export const ABRE_CON_VARIANTES = new Set([
  "adornos-apellido", "letreros-fiesta", "posavasos-nombre", "vectorizador", "letreros", "rompecabezas",
  "convertidor", "celosias", "relojes", "llaveros",
])
