// Preguntas frecuentes de las herramientas de diseño con más búsquedas
// (Search Console, 27 dic 2026: las herramientas gratis son lo que más clics
// trae, pero su página casi no tenía texto que contestara lo que la gente
// pregunta). Salen visibles debajo de la herramienta y como FAQPage.
//
// Reglas: sólo lo que la herramienta hace de verdad (lo que dice su descripción
// en disenar.ts) y consejos generales del oficio. Nada de promesas ni precios.
// `en` es la traducción de [pregunta, respuesta] para /us (EN_S_PREGUNTAS).

export type PreguntaHerramienta = { p: string; r: string; en: [string, string] }

const CUENTA = "Es gratis. La puedes probar sin cuenta; para descargar el archivo sólo necesitas una cuenta gratuita de HETNA."
const CUENTA_EN = "It is free. You can try it without an account; to download the file you only need a free HETNA account."

export const PREGUNTAS_HERRAMIENTA: Record<string, PreguntaHerramienta[]> = {
  letreros: [
    {
      p: "¿Cómo hago un letrero con nombre para corte láser?",
      r: "Escribe el nombre o la frase, elige una de las 19 tipografías y descarga el DXF. El generador une las letras para que el letrero salga en una sola pieza, listo para tu láser o tu router CNC.",
      en: ["How do I make a name sign for laser cutting?", "Type the name or phrase, pick one of the 19 fonts and download the DXF. The generator joins the letters so the sign comes out as a single piece, ready for your laser or CNC router."],
    },
    {
      p: "¿Por qué las letras salen unidas?",
      r: "Para que el nombre no se desarme al cortarlo. Si la letra no se toca sola, el generador la une con una barra o la pone sobre una placa con barrenos para colgarla.",
      en: ["Why are the letters joined together?", "So the name does not fall apart when it is cut. If the letters do not touch on their own, the generator joins them with a bar or places them on a plate with holes for hanging."],
    },
    {
      p: "¿Sirve para router CNC además de láser?",
      r: "Sí. El generador revisa si tu fresa alcanza todos los detalles de la letra, para que sepas antes de cortar si conviene una letra más gruesa o un letrero más grande.",
      en: ["Does it work for a CNC router as well as a laser?", "Yes. The generator checks whether your bit can reach every detail of the lettering, so you know before cutting whether you need a bolder font or a larger sign."],
    },
    {
      p: "¿Cuánto cuesta y qué hago si no tengo máquina?",
      r: `${CUENTA} Si no tienes láser ni router, desde la misma pantalla puedes pedir que un taller te lo corte.`,
      en: ["How much does it cost, and what if I have no machine?", `${CUENTA_EN} If you have no laser or router, you can ask a shop to cut it for you from the same screen.`],
    },
  ],
  "letras-3d": [
    {
      p: "¿Qué es una letra 3D en caja?",
      r: "Es una letra con volumen que se arma como una caja: frente de acrílico y paredes y fondo de MDF. El fondo lleva un barreno para pasar el cable del LED y que la letra se ilumine por dentro.",
      en: ["What is a 3D box letter?", "It is a letter with depth that is assembled like a box: an acrylic face with MDF walls and back. The back has a hole for the LED cable so the letter can be lit from inside."],
    },
    {
      p: "¿Qué archivos descargo?",
      r: "Las hojas de corte en DXF o SVG con el frente, las paredes y el fondo de cada letra. Antes de descargar ves el armado en 3D con el texto, la tipografía y el alto que elegiste.",
      en: ["Which files do I download?", "The cutting sheets in DXF or SVG with the face, walls and back of each letter. Before downloading you see the assembly in 3D with the text, font and height you chose."],
    },
    {
      p: "¿Cuánto cuesta y qué hago si no tengo láser?",
      r: `${CUENTA} Si no tienes láser, puedes pedir precio de las letras ya cortadas a los talleres de HETNA.`,
      en: ["How much does it cost, and what if I have no laser?", `${CUENTA_EN} If you have no laser, you can ask HETNA shops for a price on the letters already cut.`],
    },
  ],
  vectorizador: [
    {
      p: "¿Cómo convierto una imagen a DXF o SVG para corte láser?",
      r: "Sube tu logotipo, dibujo o foto y la herramienta saca los contornos cerrados. Descargas el vector en DXF o SVG, listo para corte láser, router CNC o plasma.",
      en: ["How do I convert an image to DXF or SVG for laser cutting?", "Upload your logo, drawing or photo and the tool traces closed outlines. You download the vector as DXF or SVG, ready for laser cutting, CNC routing or plasma."],
    },
    {
      p: "¿Mi imagen se sube a algún servidor?",
      r: "No. La imagen se procesa en tu navegador y no se sube a ningún servidor.",
      en: ["Is my image uploaded to a server?", "No. The image is processed in your browser and is not uploaded to any server."],
    },
    {
      p: "¿Qué imágenes se vectorizan mejor?",
      r: "Las de buen contraste, con fondo liso y pocos colores: logotipos, siluetas y dibujos en blanco y negro. Una foto con sombras da muchos contornos pequeños que conviene limpiar antes de cortar.",
      en: ["Which images vectorize best?", "High-contrast images with a plain background and few colors: logos, silhouettes and black-and-white drawings. A photo with shadows produces many small outlines that are worth cleaning up before cutting."],
    },
    {
      p: "¿Cuánto cuesta vectorizar una imagen?",
      r: CUENTA,
      en: ["How much does it cost to vectorize an image?", CUENTA_EN],
    },
  ],
  "moldes-3d": [
    {
      p: "¿Cómo hago un molde a partir de un STL?",
      r: "Sube tu modelo en STL, OBJ o STEP, elige el tipo de molde y descarga el molde listo para imprimir en 3D. El modelo se procesa en tu navegador, sin subir tu archivo.",
      en: ["How do I make a mold from an STL?", "Upload your model as STL, OBJ or STEP, choose the type of mold and download the mold ready for 3D printing. The model is processed in your browser, without uploading your file."],
    },
    {
      p: "¿Qué tipos de molde hace?",
      r: "Tres: molde de dos partes con llaves de registro, bebedero y respiraderos; molde abierto para jabones y velas; y la caja para colar un molde de silicona.",
      en: ["Which types of mold does it make?", "Three: a two-part mold with registration keys, a sprue and vents; an open mold for soaps and candles; and the box for pouring a silicone mold."],
    },
    {
      p: "¿Cómo sé cuánta resina, yeso o silicona necesito?",
      r: "La herramienta calcula los mililitros que vas a vaciar, para que prepares la mezcla justa.",
      en: ["How do I know how much resin, plaster or silicone I need?", "The tool calculates the milliliters you will pour, so you can prepare just the right amount of mix."],
    },
    {
      p: "¿Cuánto cuesta y qué hago si no tengo impresora 3D?",
      r: `${CUENTA} Si no tienes impresora, puedes pedir precio del molde impreso a los talleres de HETNA.`,
      en: ["How much does it cost, and what if I have no 3D printer?", `${CUENTA_EN} If you have no printer, you can ask HETNA shops for a price on the printed mold.`],
    },
  ],
  "cortadores-galletas": [
    {
      p: "¿Cómo hago un cortador de galletas personalizado?",
      r: "Elige una figura (corazón, estrella, nube, pino, casita…), escribe un nombre o sube tu propio dibujo en SVG y ponle la medida. Descargas el STL listo para tu impresora 3D.",
      en: ["How do I make a custom cookie cutter?", "Pick a shape (heart, star, cloud, pine tree, little house…), type a name or upload your own SVG drawing and set the size. You download the STL ready for your 3D printer."],
    },
    {
      p: "¿Qué trae el archivo?",
      r: "El STL del cortador, con filo para cortar la masa y ceja para apoyar la mano. Si le pusiste un sello con texto o ícono, también el STL del sello.",
      en: ["What does the file include?", "The cutter STL, with a cutting edge for the dough and a rim to press on. If you added a stamp with text or an icon, the stamp STL as well."],
    },
    {
      p: "¿Cuánto cuesta y qué hago si no tengo impresora 3D?",
      r: `${CUENTA} Si no tienes impresora, puedes pedir a los talleres de HETNA que te lo impriman.`,
      en: ["How much does it cost, and what if I have no 3D printer?", `${CUENTA_EN} If you have no printer, you can ask HETNA shops to print it for you.`],
    },
  ],
  "grabado-foto": [
    {
      p: "¿Cómo preparo una foto para grabado láser?",
      r: "Sube la foto, ajusta brillo y contraste, elige el tramado y descarga el PNG con la resolución exacta de tu láser, listo para abrirlo en LightBurn.",
      en: ["How do I prepare a photo for laser engraving?", "Upload the photo, adjust brightness and contrast, choose the dithering and download the PNG at the exact resolution of your laser, ready to open in LightBurn."],
    },
    {
      p: "¿Qué tramado conviene: Jarvis, Stucki, Floyd o semitono?",
      r: "Jarvis y Stucki reparten los puntos de forma más suave y son los que más se usan en retratos sobre madera o MDF. Floyd conserva más detalle fino. El semitono dibuja la foto con puntos de distinto tamaño, como en un periódico. Haz una prueba pequeña en un sobrante: cada material responde distinto.",
      en: ["Which dithering should I use: Jarvis, Stucki, Floyd or halftone?", "Jarvis and Stucki spread the dots more smoothly and are the most common for portraits on wood or MDF. Floyd keeps more fine detail. Halftone draws the photo with dots of different sizes, like a newspaper. Run a small test on a scrap piece: every material responds differently."],
    },
    {
      p: "¿En qué materiales puedo grabar la foto?",
      r: "La herramienta prepara la imagen para madera, MDF, piel, pizarra o acrílico.",
      en: ["Which materials can I engrave the photo on?", "The tool prepares the image for wood, MDF, leather, slate or acrylic."],
    },
    {
      p: "¿Por qué importa la resolución (DPI)?",
      r: "Si el PNG sale con el mismo DPI al que graba tu láser, el programa no tiene que volver a escalar la imagen y cada punto del tramado cae donde debe.",
      en: ["Why does resolution (DPI) matter?", "If the PNG is exported at the same DPI your laser engraves at, the software does not have to rescale the image and every dithering dot lands where it should."],
    },
  ],
  "caja-con-juntas": [
    {
      p: "¿Cómo hago una caja con juntas de dedo para corte láser?",
      r: "Escribe el largo, el ancho, el alto y el espesor de tu material, y descarga el archivo en DXF, SVG o PDF. Las piezas encajan entre sí sin clavos.",
      en: ["How do I make a finger-joint box for laser cutting?", "Enter the length, width, height and thickness of your material, then download the file as DXF, SVG or PDF. The parts slot together without nails."],
    },
    {
      p: "¿Por qué tengo que poner el espesor exacto?",
      r: "Porque las juntas se calculan con el grosor del material. Mídelo con un vernier: una hoja que se vende como de 3 mm puede medir unas décimas más o menos, y la junta quedaría floja o apretada.",
      en: ["Why do I have to enter the exact thickness?", "Because the joints are calculated from the material thickness. Measure it with calipers: a sheet sold as 3 mm can be a few tenths over or under, and the joint would end up loose or tight."],
    },
    {
      p: "¿Qué tipos de caja puedo hacer?",
      r: "Entre otras: caja de regalo con tapa que se quita, caja con tapa de bisagra y organizador con separadores a la medida de tu cajón.",
      en: ["Which kinds of box can I make?", "Among others: a gift box with a lift-off lid, a box with a hinged lid and an organizer with dividers sized to your drawer."],
    },
    {
      p: "¿Sirve para MDF, acrílico y router CNC?",
      r: "Sí. El archivo sirve para corte láser o router CNC en MDF, madera o acrílico. Es gratis; si no tienes máquina, puedes pedir que un taller la corte.",
      en: ["Does it work for MDF, acrylic and CNC routers?", "Yes. The file works for laser cutting or CNC routing in MDF, wood or acrylic. It is free; if you have no machine, you can ask a shop to cut it."],
    },
  ],
  llaveros: [
    {
      p: "¿Cómo hago un llavero con nombre?",
      r: "Escribe el nombre, elige la letra y la forma (llavero, etiqueta, placa de mascota, corazón o adorno) y descarga el archivo. Ya trae el agujero para la argolla.",
      en: ["How do I make a name keychain?", "Type the name, choose the font and the shape (keychain, tag, pet tag, heart or ornament) and download the file. It already includes the hole for the ring."],
    },
    {
      p: "¿Sirve para láser o para impresión 3D?",
      r: "Para los dos. Para láser descargas el DXF o SVG con capas separadas de corte y grabado; para impresora 3D, el STL con las letras en relieve.",
      en: ["Is it for laser or for 3D printing?", "Both. For laser you download the DXF or SVG with separate cut and engrave layers; for a 3D printer, the STL with raised letters."],
    },
    {
      p: "¿Cuánto cuesta hacer el archivo?",
      r: CUENTA,
      en: ["How much does it cost to make the file?", CUENTA_EN],
    },
  ],
}

export const preguntasDe = (slug: string): PreguntaHerramienta[] => PREGUNTAS_HERRAMIENTA[slug] || []

/** Datos estructurados FAQPage (en español: la URL principal es /mx). */
export const faqDeHerramienta = (slug: string, url: string) => {
  const lista = preguntasDe(slug)
  if (!lista.length) return null
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${url}#preguntas`,
    inLanguage: "es-MX",
    mainEntity: lista.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })),
  }
}

/** Traducciones al inglés para el diccionario del servidor. */
export const EN_S_PREGUNTAS: Record<string, string> = Object.fromEntries(
  Object.values(PREGUNTAS_HERRAMIENTA).flatMap((lista) => lista.flatMap((q) => [[q.p, q.en[0]], [q.r, q.en[1]]]))
)
