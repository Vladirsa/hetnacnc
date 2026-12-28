// Academia, manuales y herramientas que faltaban. Cada paso dice lo mismo que se ve en pantalla, sin precios.
const FIN = (t) => ({ tarjeta: "final", voz: t })
const INI = (t) => ({ tarjeta: "inicio", voz: t })
const baja = (titulo, voz) => ({ titulo, voz, hacer: async (g) => { g.lejos(); const b = g.boton("DXF"); await g.ver(b); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(3) } })
/** Al primer control de la columna izquierda que diga ese texto justo arriba. */
const num = (g, nombre) => g.campo(nombre)

module.exports = {
  academia: {
    ruta: "servicios/aprendizaje-cnc",
    video: { titulo: "Aprende CNC desde cero: cursos en video y PDF gratis en español", para: "Quien empieza en CNC y talleres que quieren capacitar a su gente", etiquetas: "curso cnc gratis, aprender cnc, curso vectric aspire gratis, curso rhinocam, router cnc principiantes" },
    mini: { texto: ["Aprende", "CNC", "desde cero"], resalta: 1, insignia: "Cursos gratis", tema: "naranja", ancho: 540 },
    escenas: [
      INI("¿Quieres aprender CNC y no sabes por dónde empezar? Te enseño dónde hay cursos en video, prácticas y guías en español."),
      { titulo: "Entra a la Academia", voz: "Esta es la Academia de HETNA CNC. Aquí están juntos los cursos en video, los libros en PDF y una biblioteca de recursos gratis.", hacer: async (g) => { g.foco(560, 420, 1.35); g.espera(3) } },
      { titulo: "Filtra los cursos", voz: "Baja a la lista de cursos y toca Gratis para ver solo los que no cuestan. También puedes filtrar por nivel, por ejemplo principiante.", hacer: async (g) => { g.lejos(); await g.scroll(740); await g.clic(g.boton("Gratis"), 1200); g.espera(1.5); await g.clic(g.boton("Principiante"), 1200); g.espera(1.5) } },
      { titulo: "Abre un curso", voz: "Entra a uno, por ejemplo Vectric Aspire desde cero. Arriba dice qué vas a aprender, y para quién es.", hacer: async (g) => { await g.apunta(g.p.locator('main a[href*="vectric-aspire-desde-cero"]').first()); g.espera(0.6); await g.ir("aprendizaje-cnc/cursos/vectric-aspire-desde-cero"); await g.heroe([970, 250, 355, 245]); g.espera(2) } },
      { titulo: "Revisa las lecciones", voz: "Más abajo está el contenido completo. Son prácticas cortas: un llavero, un portavasos, letreros, y hasta una columna en cuarto eje.", hacer: async (g) => { await g.seccion("Contenido del curso", 130); g.foco(700, 460, 1.25); g.espera(1.5); g.lejos(); await g.scroll(1950); g.espera(2) } },
      { titulo: "Inscríbete", voz: "Con el botón de inscripción lo guardas en tu cuenta gratis y avanzas a tu ritmo, desde el celular o la computadora.", hacer: async (g) => { await g.scroll(0); const b = g.p.getByText("Inscribirme gratis").first(); await g.apunta(b); await g.enfoca(b, 1.6); g.espera(2.5) } },
      { titulo: "Usa la biblioteca", voz: "De regreso en la Academia, la biblioteca reúne planos, programas y manuales de otros sitios. Escoge tu tema, como corte láser o router.", hacer: async (g) => { await g.ir("servicios/aprendizaje-cnc"); await g.seccion("Biblioteca de recursos gratis", 130); await g.clic(g.p.getByRole("button", { name: "Router CNC", exact: true }).first(), 1300); g.espera(2) } },
      FIN("Empieza por la práctica uno y corta tu primera pieza. Dime en los comentarios qué máquina tienes, y suscríbete."),
    ],
  },

  manuales: {
    ruta: "products/practica-1-de-vectric-aspire-haz-un-llavero-pdf-gratis-204f",
    video: { titulo: "Manuales CNC en PDF: prácticas gratis de Vectric Aspire y guías de Rhino y RhinoCAM", para: "Quien aprende leyendo, con el programa abierto al lado", etiquetas: "manual vectric aspire español pdf, manual rhino 8 español, manual rhinocam pdf, practicas cnc pdf gratis" },
    mini: { texto: ["Manuales", "CNC", "en PDF"], resalta: 0, insignia: "Prácticas gratis", tema: "marino" },
    escenas: [
      INI("Si aprendes mejor con un manual junto a la computadora, esto te sirve: guías en PDF, en español y con capturas reales."),
      { titulo: "Empieza con una práctica", voz: "Esta es la práctica uno de Vectric Aspire: un llavero de MDF. Son quince páginas, con doce pasos y capturas numeradas.", hacer: async (g) => { await g.heroe([165, 245, 545, 400]); g.foco(440, 470, 1.5); g.espera(3) } },
      { titulo: "Descárgala gratis", voz: "Se baja con tu cuenta gratis. Entras, la descargas, y te queda guardada en Mis descargas.", hacer: async (g) => { g.lejos(); const b = g.p.getByText("Entrar para descargar").first(); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(2.5) } },
      { titulo: "Lee qué incluye", voz: "La descripción te dice el material y las fresas que ocupas. En este caso, MDF de seis milímetros, una fresa en V y una recta.", hacer: async (g) => { g.lejos(); await g.seccion("Descripción", 200); g.foco(800, 330, 1.3); g.espera(3) } },
      { titulo: "Conoce los manuales", voz: "Para ir a fondo hay manuales completos: Rhino 8, RhinoCAM y Vectric Aspire. En la descripción ves las páginas, las lecciones y los proyectos.", hacer: async (g) => { g.lejos(); await g.ir("products/manual-vectric-aspire-en-espanol-pdf-2-edicion-de-cero-a-pro-76bd"); await g.scroll(1790); g.foco(800, 380, 1.25); g.espera(3) } },
      { titulo: "Revisa qué necesitas", voz: "Antes de comprar, lee qué necesitas tener. Por ejemplo, la licencia del programa no viene incluida en el manual.", hacer: async (g) => { g.lejos(); const l = g.p.getByText(/con tu propia licencia/).first(); await g.seccionAlta(l, 380); await g.apunta(l); await g.enfoca(l, 1.5); g.espera(2.5) } },
      FIN("Baja la primera práctica, es gratis con tu cuenta. Dime qué programa usas en tu taller, y suscríbete."),
    ],
  },

  "corona-reyes": {
    ruta: "disenar/corona-reyes",
    video: { titulo: "Corona de Reyes con nombre a la medida: archivo para láser gratis (DXF, SVG y PDF)", para: "Talleres de láser, escuelas y papelerías, para el 6 de enero", etiquetas: "corona de reyes para niños, corona de reyes dxf, corona laser, corona cartulina molde, dia de reyes" },
    mini: { texto: ["Corona", "de Reyes"], resalta: 1, insignia: "Gratis y a medida", tema: "amarillo", ancho: 560 },
    escenas: [
      INI("Para el Día de Reyes, una corona con el nombre de cada niño, y a la medida de su cabeza. El archivo sale en un minuto."),
      { titulo: "Mide la cabeza", voz: "Mide el contorno con una cinta, por la frente, y escríbelo. La página te da una guía: de siete a doce años, unos cincuenta y tres centímetros.", hacer: async (g) => { await g.escribe(num(g, /Contorno de la cabeza/), "53", 1000); g.foco(400, 420, 1.35); g.espera(2.5) } },
      { titulo: "Elige la forma", voz: "Escoge el contorno: picos, picos con perla o almenas, como de castillo.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Almenas"), 1200); g.espera(1); await g.clic(g.boton("Picos"), 1200); g.espera(1); await g.clic(g.boton("Picos con perla"), 1200); g.espera(1) } },
      { titulo: "Escribe el nombre", voz: "Cambia el nombre de ejemplo por el del niño. Se graba en la banda de la corona.", hacer: async (g) => { await g.escribe(g.p.locator("main input").nth(3), "Valentina", 1000); await g.scroll(0); g.vista(1.3); g.espera(2) } },
      { titulo: "Pon tu hoja", voz: "Escribe el largo de tu cartulina o foami. Si la corona no cabe, sale en dos partes para que las unas.", hacer: async (g) => { g.lejos(); await g.escribe(num(g, /Largo de la hoja/), "40", 1200); await g.scroll(165); await g.heroe([340, 172, 900, 540]); g.espera(2) } },
      baja("Descarga", "Baja el DXF o el SVG para láser, o el PDF. Corta una de prueba, y revisa que la pestaña cierre bien antes de hacer todo el salón."),
      FIN("Haz la tuya gratis en HETNA CNC. Dime cuántas coronas vas a hacer este año, y suscríbete."),
    ],
  },

  "lampara-led": {
    ruta: "disenar/lampara-led",
    video: { titulo: "Lámpara LED de acrílico con nombres: archivo para láser gratis (San Valentín)", para: "Talleres de láser que venden regalos personalizados", etiquetas: "lampara led acrilico dxf, lampara personalizada laser, regalo san valentin laser, acrilico grabado led" },
    mini: { texto: ["Lámpara", "con", "nombres"], resalta: 0, insignia: "DXF gratis", tema: "naranja", ancho: 560 },
    escenas: [
      INI("Una placa de acrílico con dos nombres que se iluminan. Te enseño a sacar el archivo, a la medida de tu base de luz."),
      { titulo: "Escribe los nombres", voz: "Pon los dos nombres, y elige si van unidos con un corazón o con una letra. Lo grabado es lo que se ilumina.", hacer: async (g) => { await g.escribe(num(g, /Primer nombre/), "Laura", 900); await g.escribe(num(g, /Segundo nombre/), "Diego", 900); g.espera(1.5) } },
      { titulo: "Elige la silueta", voz: "Prueba el rectángulo, el arco o el corazón. El dibujo cambia al momento.", hacer: async (g) => { const b = (n) => g.p.getByRole("button", { name: n, exact: true }); await g.clic(b("Rectángulo").first(), 1200); g.espera(1); await g.clic(b("Arco").first(), 1200); g.espera(1); await g.clic(b("Corazón").last(), 1200); await g.scroll(165); await g.heroe([480, 172, 660, 540]); g.espera(1) } },
      { titulo: "Mide tu base", voz: "Este es el paso importante. Mide la ranura de tu base de luz, su largo y su fondo, y escríbelos. Así la pestaña entra justa.", hacer: async (g) => { await g.escribe(num(g, /Largo de la ranura/), "80", 1200); await g.escribe(num(g, /Fondo de la ranura/), "10", 1200); g.espera(2) } },
      { titulo: "Graba por detrás", voz: "Si quieres el frente liso, elige por detrás. El dibujo se voltea solo, para que se lea bien.", hacer: async (g) => { await g.clic(g.p.getByRole("button", { name: /Por detrás/ }).first(), 1300); g.espera(2.5); await g.clic(g.p.getByRole("button", { name: /Por el frente/ }).first(), 1200) } },
      baja("Descarga", "Baja el archivo con el corte y el grabado en capas separadas. Mide tu acrílico con vernier, y prueba el encaje en un recorte."),
      FIN("Diseña la tuya gratis en HETNA CNC. Dime qué nombres le pondrías, y suscríbete."),
    ],
  },

  "estencil-letras": {
    ruta: "disenar/estencil-letras",
    video: { titulo: "Haz un ESTÉNCIL de letras para pintar cajas y señales: DXF gratis", para: "Talleres de láser y router, almacenes y rotulistas", etiquetas: "estencil letras dxf, plantilla para pintar letras, stencil laser, letras con puentes, señaletica" },
    mini: { texto: ["Esténcil", "de letras"], resalta: 0, insignia: "DXF gratis", tema: "marino", ancho: 560 },
    escenas: [
      INI("Si cortas una letra O normal, el centro se cae. Para eso sirve un esténcil con puentes, y aquí sale listo para cortar."),
      { titulo: "Escribe tu texto", voz: "Empieza con un texto de ejemplo, como No estibar, o escribe el tuyo. Con Enter agregas otro renglón.", hacer: async (g) => { await g.clic(g.boton("NO ESTIBAR"), 1300); g.espera(1); await g.escribe(g.p.locator("main textarea").first(), "BODEGA 4", 1100); g.espera(1.5) } },
      { titulo: "Escoge la letra", voz: "Hay letras de esténcil que ya traen sus puentes. Con las demás, la página los agrega por ti.", hacer: async (g) => { await g.clic(g.p.getByRole("button", { name: /Allerta Stencil/ }).first(), 1300); g.espera(1.2); await g.clic(g.boton("Anton"), 1300); await g.scroll(0); g.vista(1.35); g.espera(2) } },
      { titulo: "Ajusta los puentes", voz: "Sube el alto de la letra y el ancho del puente. Un puente más ancho aguanta más manos de pintura.", hacer: async (g) => { g.lejos(); await g.escribe(num(g, /Alto de letra/), "90", 1100); await g.escribe(num(g, /Ancho del puente/), "6", 1200); await g.scroll(0); await g.heroe([350, 390, 910, 270]); g.espera(2) } },
      { titulo: "Lee la revisión", voz: "A la derecha la página revisa tu diseño. Si hay una zona muy delgada para tu material, te avisa antes de cortar.", hacer: async (g) => { g.foco(1440, 420, 1.5); g.espera(3) } },
      baja("Descarga", "Baja el DXF, el SVG o el PDF. Corta primero una letra de prueba, y píntala, para ver si el puente aguanta."),
      FIN("Haz el tuyo gratis en HETNA CNC. Dime qué letrero necesitas para tu taller, y suscríbete."),
    ],
  },
}
