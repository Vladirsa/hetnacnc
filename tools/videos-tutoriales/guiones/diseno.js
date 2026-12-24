// Tutoriales de las herramientas para diseñar. Cada paso dice lo mismo que se ve en pantalla.
const FIN = (t) => ({ tarjeta: "final", voz: t })
const INI = (t) => ({ tarjeta: "inicio", voz: t })
const cambia = async (g, etiqueta, valor, ms = 1200) => g.escribe(g.campo(etiqueta), valor, ms)

module.exports = {
  letreros: {
    ruta: "disenar/letreros",
    video: { titulo: "Haz un LETRERO para láser o router CNC en 2 minutos (gratis y sin instalar)", para: "Talleres de láser, router y plasma que hacen letreros", etiquetas: "letreros cnc, letras corte laser, dxf gratis, letrero mdf, generador de letreros, router cnc" },
    mini: { texto: ["Letrero", "en 2", "minutos"], resalta: 1, insignia: "Gratis", tema: "marino" },
    escenas: [
      INI("¿Te piden letreros en tu taller? En dos minutos tienes el archivo listo para cortar. Gratis y sin instalar nada."),
      { titulo: "Abre el generador", voz: "Este es el generador de letreros de HETNA CNC. La liga está en la descripción, y no necesitas crear una cuenta.", hacer: async (g) => { g.espera(1); await g.scroll(300) } },
      { titulo: "Escribe tu texto", voz: "Primero borra el texto de ejemplo y escribe el de tu cliente. Aquí voy a poner Barra Norte. El dibujo cambia al momento.", hacer: async (g) => { g.espera(1); await g.escribe(g.p.locator("textarea").first(), "Barra Norte"); g.vista(1.4); g.espera(2) } },
      { titulo: "Elige tu máquina", voz: "Si usas router, la página te marca en rojo las partes donde la fresa no alcanza a entrar. Si cortas con láser o plasma, elige esta opción.", hacer: async (g) => { g.espera(2); g.lejos(); await g.clic(g.boton("Láser o plasma")); g.espera(1) } },
      { titulo: "Escoge el material", voz: "Marca el material y el grueso. Con eso te da un precio aproximado, que te sirve de referencia para cotizar.", hacer: async (g) => { await g.clic(g.boton("MDF 6 mm")); g.espera(1); await g.enfoca(g.p.getByText("Precio aprox.").first(), 1.9); g.espera(2) } },
      { titulo: "Cambia la letra", voz: "Ahora prueba tipografías. Hay cursivas que se unen solas, y letras gruesas que se ven mejor de lejos. Yo me quedo con esta.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Lobster")); await g.scroll(300); g.espera(1.2); await g.clic(g.boton("Pacifico")); await g.scroll(300); g.espera(1.5) } },
      { titulo: "Ponle tu tamaño", voz: "Escribe la altura de la letra mayúscula en milímetros. Abajo del dibujo ves la medida final del letrero completo.", hacer: async (g) => { await g.escribe(g.campo(/Alto de la mayúscula/), "120"); await g.scroll(300); await g.enfoca(g.p.getByText("Tamaño final").first(), 1.6); g.espera(2) } },
      { titulo: "Truco: una sola pieza", voz: "Un truco importante. Aquí avisa que salen varias piezas sueltas. Activa la barra inferior: une todas las letras y el letrero ya sale en una sola pieza.", hacer: async (g) => { g.espera(1.5); g.lejos(); await g.clic(g.campo(/Barra inferior/)); await g.scroll(300); g.vista(1.4); await g.heroe([390, 185, 790, 260]); g.espera(2.5) } },
      { titulo: "Descarga el archivo", voz: "Listo. Descarga el DXF para tu máquina CNC, o el SVG si trabajas en LightBurn o en Illustrator.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Descargar DXF"), 1200); g.espera(1); await g.cierra(); await g.apunta(g.boton("Descargar SVG")); g.espera(1.5) } },
      { titulo: "¿No te cabe el trabajo?", voz: "Y si el trabajo no sale en tu máquina, con mandar a fabricar les llega a otros talleres, y ellos te dan su precio.", hacer: async (g) => { await g.apunta(g.boton("Mandar a fabricar")); await g.enfoca(g.boton("Mandar a fabricar"), 1.6); g.espera(2) } },
      FIN("Haz el tuyo gratis en hetnacnc.com. Cuéntame en los comentarios qué letrero vas a cortar, y suscríbete para el siguiente tutorial."),
    ],
  },

  cajas: {
    ruta: "disenar/caja-con-juntas",
    video: { titulo: "CAJAS para láser o router SIN DIBUJAR: pon tus medidas y descarga el DXF gratis", para: "Talleres de láser y router que hacen empaques, regalos y organizadores", etiquetas: "caja mdf laser, cajas corte laser dxf, finger joint, caja con juntas de dedo, generador de cajas, caja a medida" },
    mini: { texto: ["Cajas", "sin", "dibujar"], resalta: 1, insignia: "Gratis", tema: "naranja" },
    escenas: [
      INI("Haz cajas para láser o router sin dibujar una sola línea. Tú pones las medidas y la página saca todas las piezas."),
      { titulo: "Abre el generador", voz: "Este es el generador de cajas de HETNA CNC. Es gratis, funciona en el navegador y ves tu caja armada en tres dimensiones.", hacer: async (g) => { g.espera(1); g.foco(800, 520, 1.35); g.espera(2) } },
      { titulo: "Elige el tipo de caja", voz: "Escoge cómo la quieres. Hay abierta, corrediza, con bisagra y más. Yo voy a usar la caja con tapa.", hacer: async (g) => { g.lejos(); await g.scroll(165); await g.clic(g.boton("Abierta"), 1400); g.espera(1); await g.clic(g.boton("Corrediza"), 1400); g.espera(1); await g.clic(g.p.getByRole("button", { name: "Con tapa", exact: true }).nth(1), 1400); await g.heroe([440, 200, 680, 390]); g.espera(1.5) } },
      { titulo: "Escribe tus medidas", voz: "Pon el ancho, el fondo y el alto en milímetros. La caja se ajusta sola cada vez que cambias un número.", hacer: async (g) => { const m = (n) => g.p.getByRole("spinbutton", { name: n, exact: true }).or(g.p.getByRole("textbox", { name: n, exact: true })).first(); await g.escribe(m("Ancho"), "240"); await g.escribe(m("Fondo"), "160"); await g.escribe(m("Alto"), "90"); await g.scroll(165); g.espera(1) } },
      { titulo: "Pon el espesor real", voz: "Este dato es el más importante: el espesor. Mide tu material con un vernier, porque de eso depende que las uniones entren justas.", hacer: async (g) => { await g.clic(g.boton("MDF 3 mm"), 1200); await g.enfoca(g.boton("MDF 3 mm"), 1.7); g.espera(2) } },
      { titulo: "Agrega divisiones", voz: "Si la quieres para organizar, súmale divisiones. A lo ancho, y también a lo fondo.", hacer: async (g) => { g.lejos(); await g.scroll(165); await g.clic(g.boton("Más: Divisiones a lo ancho"), 1100); await g.clic(g.boton("Más: Divisiones a lo ancho"), 1100); await g.clic(g.boton("Más: Divisiones a lo fondo"), 1100); g.espera(1.5) } },
      { titulo: "Mira cómo se arma", voz: "Ahora separa las piezas. Así ves cuántas son y dónde va cada una, antes de gastar material.", hacer: async (g) => { await g.clic(g.boton("Separada"), 1800); g.foco(800, 380, 1.3); g.espera(2.5) } },
      { titulo: "Revisa el corte en 2D", voz: "En diseño 2D están todas las piezas acomodadas, tal como las va a cortar tu máquina.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Diseño 2D"), 1800); g.foco(800, 480, 1.25); g.espera(2) } },
      { titulo: "Descarga el archivo", voz: "Descarga en DXF, SVG o PDF. Corta primero una esquina de prueba en un retazo, y si entra bien, corta la caja completa.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("DXF"), 1300); g.espera(1); await g.cierra(); g.espera(2) } },
      FIN("Diseña la tuya gratis en hetnacnc.com. Cuéntame qué caja te piden más en tu taller, y suscríbete para el siguiente tutorial."),
    ],
  },

  vectorizador: {
    ruta: "disenar/vectorizador",
    video: { titulo: "Convierte un LOGO en DXF para cortar: de imagen a vector GRATIS en el navegador", para: "Talleres a los que el cliente les manda el logo en foto", etiquetas: "imagen a dxf, vectorizar logo gratis, png a dxf, jpg a dxf, vectorizador para corte laser, vectorizar para cnc" },
    mini: { texto: ["De foto", "a DXF"], resalta: 1, insignia: "Gratis", tema: "amarillo" },
    escenas: [
      INI("El cliente te mandó su logo en una foto, y tú necesitas un archivo para cortar. Te enseño a convertirlo, gratis."),
      { titulo: "Abre el vectorizador", voz: "Este es el vectorizador de HETNA CNC. Aquí subes la imagen de tu cliente. Yo voy a usar el logo de ejemplo.", hacer: async (g) => { g.espera(1); await g.clic(g.boton("Logo"), 2600); g.espera(1.5) } },
      { titulo: "Compara el resultado", voz: "De un lado ves la imagen original y del otro el vector, que ya son líneas que tu máquina puede seguir.", hacer: async (g) => { await g.scroll(170); g.foco(830, 480, 1.25); await g.heroe([335, 220, 970, 500]); g.espera(2) } },
      { titulo: "Un color o varios", voz: "Para cortar, deja un color. Si lo quieres por capas, elige varios colores.", hacer: async (g) => { g.lejos(); await g.apunta(g.boton("Un color (corte)")); g.espera(1); await g.apunta(g.boton("Varios colores")); g.espera(1) } },
      { titulo: "Limpia el dibujo", voz: "Si salen manchitas, súbele a la limpieza. Y si el dibujo es claro sobre fondo oscuro, usa invertir.", hacer: async (g) => { await g.clic(g.p.getByRole("button", { name: "Mucho", exact: true }).first(), 1800); g.espera(1); await g.apunta(g.boton(/^Invertir/)); g.espera(1) } },
      { titulo: "Pon la medida real", voz: "Escribe el ancho final en milímetros. Así el archivo ya sale a escala, y no tienes que ajustarlo después.", hacer: async (g) => { await cambia(g, /Ancho del dibujo/, "300", 1800); g.espera(1.5) } },
      { titulo: "Descarga DXF o SVG", voz: "Descarga el DXF para router, plasma o láser, o el SVG para LightBurn. También te revisa si hay partes muy delgadas para cortar.", hacer: async (g) => { await g.scroll(170); await g.enfoca(g.boton("DXF"), 1.6); await g.apunta(g.boton("DXF")); g.espera(1.5); await g.apunta(g.boton("SVG")); g.espera(1.5) } },
      FIN("Pruébalo gratis en hetnacnc.com. Recuerda pedir permiso si el logo no es de tu cliente. Suscríbete para el siguiente tutorial."),
    ],
  },

  "grabado-foto": {
    ruta: "disenar/grabado-foto",
    video: { titulo: "Prepara una FOTO para grabado láser en madera (gratis): tramado, DPI y contraste", para: "Talleres con láser que hacen regalos y placas con foto", etiquetas: "grabado laser foto, foto en madera laser, dithering, jarvis, lightburn foto, grabado laser fotografia" },
    mini: { texto: ["Graba", "fotos", "en láser"], resalta: 1, insignia: "Gratis", tema: "marino" },
    escenas: [
      INI("¿Tus fotos grabadas salen quemadas o borrosas? El secreto está en preparar la imagen antes de mandarla al láser."),
      { titulo: "Sube la foto", voz: "Entra a foto para grabado láser en HETNA CNC. Sube una imagen nítida. Yo voy a usar la foto de ejemplo.", hacer: async (g) => { g.espera(1); await g.clic(g.boton("Foto de taller"), 2600); g.espera(1) } },
      { titulo: "Tamaño y resolución", voz: "Pon el ancho real del grabado y la resolución de tu láser. Aquí ciento cincuenta milímetros a doscientos cincuenta y cuatro puntos por pulgada.", hacer: async (g) => { await g.scroll(330); await g.apunta(g.campo(/Ancho del grabado/)); g.espera(1.5); await g.apunta(g.campo(/Resolución/)); g.espera(1.5) } },
      { titulo: "Elige el material", voz: "Cada material graba distinto. Elige madera, piel, pizarra o acrílico, y la página ajusta la imagen por ti.", hacer: async (g) => { await g.clic(g.boton("Pizarra"), 1800); g.espera(1); await g.clic(g.boton("Madera"), 1800); g.espera(1) } },
      { titulo: "Prueba el tramado", voz: "El tramado convierte los grises en puntos. Jarvis es el más usado en madera. También puedes probar semitono o boceto.", hacer: async (g) => { await g.scroll(400); await g.clic(g.boton("Semitono"), 1600); g.espera(1); await g.clic(g.boton("Boceto"), 1600); g.espera(1); await g.clic(g.boton("Tramado"), 1600); await g.heroe([395, 175, 850, 560]); g.espera(1) } },
      { titulo: "Brillo y contraste", voz: "Si la foto se ve oscura, sube el brillo y el contraste hasta que la cara o la figura se distinga bien.", hacer: async (g) => { const c = g.campo(/^Contraste/); await g.ver(c, 600); await g.apunta(c); await c.fill("25"); await g.p.waitForTimeout(1500); await g.foto(); g.espera(2) } },
      { titulo: "Descarga la imagen", voz: "Descarga la imagen y ábrela en tu programa. Ya trae el tramado, así que no la vuelvas a tramar. Haz primero una prueba chica en el mismo material.", hacer: async (g) => { await g.scroll(330); await g.apunta(g.boton("Descargar PNG")); await g.enfoca(g.boton("Descargar PNG"), 1.5); g.espera(2) } },
      FIN("Prepara tu foto gratis en hetnacnc.com. Dime en qué material grabas, y suscríbete para el siguiente tutorial."),
    ],
  },

  convertidor: {
    ruta: "disenar/convertidor",
    video: { titulo: "Convierte DXF a SVG, STL y STEP GRATIS y ajusta el espesor de tu material", para: "Cualquier taller que recibe archivos en otro formato", etiquetas: "dxf a svg, svg a dxf, step a stl, convertidor dxf gratis, cambiar espesor dxf, reescalar dxf" },
    mini: { texto: ["DXF a SVG", "gratis"], resalta: 1, insignia: "Sin instalar", tema: "naranja" },
    escenas: [
      INI("¿Te llegó un archivo que tu programa no abre, o que mide mal? Conviértelo y corrígelo aquí, sin instalar nada."),
      { titulo: "Abre el convertidor", voz: "Este convertidor pasa de DXF a SVG y al revés, y también trabaja con STL, OBJ y STEP. Tu archivo se queda en tu computadora: no se sube a ningún servidor.", hacer: async (g) => { g.espera(1); await g.scroll(230); g.espera(1) } },
      { titulo: "Sube tu archivo", voz: "Sube el archivo de tu cliente. Yo voy a usar esta escuadra de ejemplo.", hacer: async (g) => { await g.clic(g.boton("DXF de escuadra"), 2300); await g.scroll(300); await g.heroe([395, 175, 850, 540]); g.vista(1.2); g.espera(1.5) } },
      { titulo: "Une líneas sueltas", voz: "Deja activada la opción de unir líneas. Así la máquina corta de corrido, y no brinca de una línea a otra.", hacer: async (g) => { g.lejos(); await g.apunta(g.campo(/Unir líneas sueltas/)); await g.enfoca(g.campo(/Unir líneas sueltas/), 1.6); g.espera(2) } },
      { titulo: "Cámbialo de tamaño", voz: "Si el archivo salió chico o gigante, elige a un ancho y escribe la medida que necesitas. Todo se ajusta en proporción.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("A un ancho"), 900); await g.escribe(g.campo(/^Ancho nuevo/), "200", 1500); g.espera(2) } },
      { titulo: "Ajusta a otro espesor", voz: "¿El diseño era para tres milímetros y tú tienes seis? Con otro espesor, todo el dibujo crece en proporción, para que las ranuras midan lo mismo que tu material.", hacer: async (g) => { await g.clic(g.boton("Otro espesor"), 1300); g.espera(2) } },
      { titulo: "Descarga", voz: "Descarga en el formato que necesites. Si vas a cortar en router, de aquí mismo lo mandas al CAM.", hacer: async (g) => { await g.enfoca(g.boton("Descargar SVG"), 1.5); await g.apunta(g.boton("Descargar SVG")); g.espera(1); await g.apunta(g.boton(/^Maquinar en CAM 2D/)); g.espera(1.5) } },
      FIN("Conviértelo gratis en hetnacnc.com. Guarda este video para cuando te llegue un archivo raro, y suscríbete para el siguiente."),
    ],
  },

  anidado: {
    ruta: "disenar/anidado-piezas",
    video: { titulo: "AHORRA MATERIAL: acomoda tus piezas en la hoja automáticamente (gratis)", para: "Talleres de láser, router y plasma que cortan varias piezas por hoja", etiquetas: "nesting gratis, anidado de piezas, acomodar piezas en hoja, optimizar corte, nesting dxf, ahorro material cnc" },
    mini: { texto: ["Ahorra", "material"], resalta: 0, insignia: "Gratis", tema: "marino" },
    escenas: [
      INI("Cada hueco vacío en tu hoja es dinero tirado. Deja que la página acomode las piezas por ti."),
      { titulo: "Sube tus piezas", voz: "Entra a anidado de piezas en HETNA CNC. Sube tus archivos DXF o SVG, los que quieras. Yo subí las piezas de una caja.", hacer: async (g) => { g.espera(1); await g.sube(process.env.EJEMPLOS + "/caja.dxf"); await g.scroll(250); g.espera(1.5) } },
      { titulo: "Cuántas de cada una", voz: "Escribe cuántas necesitas de cada pieza. La página las repite y las reparte en las hojas que hagan falta.", hacer: async (g) => { const c = g.campo(/^Cantidad de/); await g.escribe(c, "6", 1800); g.espera(1.5) } },
      { titulo: "Tamaño de tu hoja", voz: "Elige tu hoja: desde un láser chico hasta el tablero completo de MDF. O escribe tus medidas.", hacer: async (g) => { await g.clic(g.boton("Láser 900 × 600"), 2200); g.espera(1); await g.apunta(g.boton("MDF 1220 × 2440")); g.espera(1) } },
      { titulo: "Deja espacio entre piezas", voz: "Pon la separación. En láser, de dos a cuatro milímetros. En router, el diámetro de tu fresa más dos milímetros.", hacer: async (g) => { await cambia(g, /^Separación entre piezas/, "4", 1800); await g.scroll(250); g.espera(2) } },
      { titulo: "Revisa el aprovechamiento", voz: "Arriba te dice cuántas hojas usas y qué porcentaje aprovechas. Mueve la cantidad hasta llenar bien la hoja.", hacer: async (g) => { await g.scroll(330); await g.heroe([385, 160, 860, 560]); await g.scroll(200); await g.enfoca(g.p.getByText("Aprovechamiento").first(), 1.6); g.espera(2) } },
      { titulo: "Descarga la hoja lista", voz: "Descarga el DXF con todo acomodado. El contorno de la hoja y los cortes vienen en capas separadas.", hacer: async (g) => { g.lejos(); await g.apunta(g.boton("Descargar DXF")); await g.enfoca(g.boton("Descargar DXF"), 1.5); g.espera(2) } },
      FIN("Acomoda tu próximo corte gratis en hetnacnc.com. Suscríbete para aprender a sacarle más a cada hoja."),
    ],
  },

  "pruebas-maquina": {
    ruta: "disenar/pruebas-maquina",
    video: { titulo: "KERF: por qué tus piezas NO EMBONAN y cómo medirlo con esta prueba gratis", para: "Talleres de láser y router que hacen ensambles", etiquetas: "que es kerf, medir kerf laser, prueba de kerf, ajuste mdf laser, matriz de potencia laser, calibrar laser" },
    mini: { texto: ["Tus piezas", "no entran"], resalta: 1, insignia: "Mide el kerf", tema: "amarillo", cierre: "Haz tu prueba gratis" },
    escenas: [
      INI("¿Tus piezas quedan flojas o no entran? Casi siempre es el kerf: el material que se come tu máquina al cortar."),
      { titulo: "Prueba de kerf", voz: "En HETNA CNC hay pruebas listas para tu máquina. Esta primera mide el kerf. Descárgala y córtala en tu material.", hacer: async (g) => { g.espera(1); g.vista(1.25); await g.heroe([345, 200, 950, 560]); g.espera(1.5) } },
      { titulo: "Cómo se mide", voz: "Junta las tiras hacia un lado del marco y mide con un vernier el hueco que queda. Divídelo entre once, y ese es tu kerf.", hacer: async (g) => { g.lejos(); g.foco(170, 330, 1.9); g.espera(2) } },
      { titulo: "Prueba de ajuste", voz: "La segunda prueba es de ajuste. Trae ranuras de distintos anchos, para que sepas cuál le queda justa a tu material.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Ajuste"), 1800); g.vista(1.2); g.espera(2) } },
      { titulo: "Prueba de material", voz: "Y la tercera es la matriz de potencia y velocidad. Cada cuadro sale distinto, y tú eliges el que mejor corta o graba.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Material"), 1800); g.vista(1.2); g.espera(2) } },
      { titulo: "Descarga y corta", voz: "Descarga en DXF, SVG o PDF. Repite la prueba cada vez que cambies de material o de proveedor.", hacer: async (g) => { g.lejos(); await g.enfoca(g.boton("DXF"), 1.5); await g.apunta(g.boton("DXF")); g.espera(2) } },
      { titulo: "Usa tu número", voz: "Con tu kerf anotado, los demás diseñadores te dejan escribirlo para que tus piezas entren justas.", hacer: async (g) => { await g.ir("disenar/celosias", 4500); const k = g.campo(/^Kerf de tu láser/); await g.ver(k); await g.apunta(k); await g.enfoca(k, 1.6); g.espera(2) } },
      FIN("Haz tu prueba gratis en hetnacnc.com. Escríbeme en los comentarios cuánto te dio de kerf, y suscríbete."),
    ],
  },

  celosias: {
    ruta: "disenar/celosias",
    video: { titulo: "CELOSÍAS CNC a tu medida en 1 minuto: diseña y descarga el DXF gratis", para: "Talleres de router, láser y plasma que hacen paneles y divisores", etiquetas: "celosia cnc dxf, celosias mdf, panel decorativo cnc, celosia metal plasma, celosia gratis dxf, divisor de ambientes" },
    mini: { texto: ["Celosías", "a tu", "medida"], resalta: 0, insignia: "DXF gratis", tema: "naranja" },
    escenas: [
      INI("Las celosías se piden mucho, y dibujarlas a mano toma horas. Aquí sale una a la medida en un minuto."),
      { titulo: "Abre el diseñador", voz: "Este es el diseñador de celosías de HETNA CNC. Es gratis y no necesitas cuenta para descargar.", hacer: async (g) => { g.espera(1); g.vista(1.2); g.espera(1) } },
      { titulo: "Elige el patrón", voz: "Escoge el dibujo: panal, estrella árabe, hojas, ondas y más. Lo ves al momento.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Hojas"), 1300); g.espera(1); await g.clic(g.boton("Estrella árabe"), 1300); g.espera(1); await g.clic(g.boton("Panal"), 1300); await g.heroe([560, 235, 520, 510]); g.espera(1) } },
      { titulo: "Medidas del panel", voz: "Usa una medida común, como un divisor o una puerta, o escribe el ancho y el alto que te pidieron.", hacer: async (g) => { await g.clic(g.boton("Puerta 45×90"), 1500); g.espera(1); await cambia(g, /^Ancho/, "500"); g.espera(1) } },
      { titulo: "Celda y puente", voz: "La celda es el tamaño del hueco. El puente es el material que queda entre huecos: si es muy delgado, se rompe.", hacer: async (g) => { await cambia(g, /^Celda/, "70", 1500); await cambia(g, /^Puente/, "8", 1500); g.espera(1.5) } },
      { titulo: "Barrenos para montar", voz: "Activa los barrenos en las esquinas si se va a atornillar, y pon el diámetro de tu tornillo.", hacer: async (g) => { await g.clic(g.boton("Barrenos en las esquinas"), 1300); await g.scroll(0); g.espera(1.5) } },
      { titulo: "Revisión para fabricar", voz: "A la derecha te avisa si algún puente quedó muy delgado para tu material. Revísalo antes de cortar.", hacer: async (g) => { const t = g.p.getByText(/Revisión para fabricar/i).first(); await g.enfoca(t, 1.6); await g.apunta(t); g.espera(2) } },
      { titulo: "Descarga", voz: "Descarga el DXF y listo. Si es más grande que tu máquina, activa acomodar en hojas.", hacer: async (g) => { g.lejos(); const d = g.boton("DXF"); await g.ver(d); await g.apunta(d); await g.enfoca(d, 1.5); g.espera(2) } },
      FIN("Haz la tuya gratis en hetnacnc.com. Cuéntame qué patrón te piden más, y suscríbete para el siguiente tutorial."),
    ],
  },

  "codigo-qr": {
    ruta: "disenar/codigo-qr",
    video: { titulo: "Vende placas con CÓDIGO QR hechas en tu láser: menú, WiFi y reseñas (archivo gratis)", para: "Talleres de láser y router que venden a restaurantes y tiendas", etiquetas: "codigo qr laser, placa qr menu, qr grabado madera, qr dxf, qr lightburn, negocio corte laser" },
    mini: { texto: ["Vende", "placas QR"], resalta: 1, insignia: "Archivo gratis", tema: "marino" },
    escenas: [
      INI("Una placa con código QR se corta en minutos, y la necesitan restaurantes, hoteles y tiendas. Te enseño a hacerla."),
      { titulo: "Pega la liga", voz: "Entra al generador de código QR de HETNA CNC y pega la liga de tu cliente: su menú, su página o su WhatsApp.", hacer: async (g) => { g.espera(1); await g.escribe(g.p.locator("input[placeholder*='tu-negocio'], textarea[placeholder*='tu-negocio']").first(), "https://hetnacnc.com", 1300); g.espera(1) } },
      { titulo: "Texto de abajo", voz: "Elige qué dice la placa. Ya vienen listos el menú, el WiFi, las reseñas y los pagos.", hacer: async (g) => { await g.clic(g.boton("WiFi"), 1300); g.espera(1); await g.clic(g.boton("Reseñas"), 1300); g.espera(1); await g.clic(g.boton("Menú"), 1300); await g.heroe([500, 235, 640, 510]); g.espera(1) } },
      { titulo: "Tamaño y margen", voz: "Hazlo de seis centímetros o más, y respeta el margen blanco. Sin ese espacio, muchos celulares no lo leen.", hacer: async (g) => { await cambia(g, /^Lado del QR/, "80", 1500); g.espera(1); await g.apunta(g.campo(/^Margen/)); g.espera(1.5) } },
      { titulo: "La placa", voz: "Deja activado cortar la placa alrededor, y suma un barreno si va colgada.", hacer: async (g) => { await g.clic(g.boton("Barreno para colgar"), 1400); await g.scroll(0); g.vista(1.2); g.espera(2) } },
      { titulo: "Que se pueda leer", voz: "El código necesita contraste: oscuro sobre claro. En madera clara funciona muy bien. Pruébalo siempre con tu celular antes de entregar.", hacer: async (g) => { g.espera(1); g.foco(830, 420, 1.6); g.espera(1.5) } },
      { titulo: "Descarga", voz: "Descarga el SVG para el láser o el DXF para el router, y a cortar.", hacer: async (g) => { g.lejos(); const d = g.boton("SVG"); await g.ver(d); await g.apunta(d); await g.enfoca(d, 1.5); g.espera(2) } },
      FIN("Haz tu primera placa gratis en hetnacnc.com. Suscríbete, que vienen más ideas para vender en tu taller."),
    ],
  },

  "desarrollo-lamina": {
    ruta: "disenar/desarrollo-lamina",
    video: { titulo: "Desarrollo de LÁMINA gratis: cono, cuadrado a redondo y boca de pescado en DXF", para: "Pailería, herrería y talleres de plasma", etiquetas: "desarrollo de cono, cuadrado a redondo desarrollo, boca de pescado tubo plantilla, desarrollo de lamina dxf, paileria, plasma cnc" },
    mini: { texto: ["Conos", "de lámina"], resalta: 0, insignia: "Sin fórmulas", tema: "amarillo" },
    escenas: [
      INI("¿Todavía trazas los conos con compás y fórmulas? Escribe las medidas y descarga la plantilla lista para plasma."),
      { titulo: "Cono o reducción", voz: "Esto es desarrollo de lámina en HETNA CNC. Empieza con el cono: pon el diámetro mayor, el menor y el alto.", hacer: async (g) => { g.espera(1); await cambia(g, /^Diámetro mayor/, "400"); await cambia(g, /^Alto/, "250"); await g.heroe([600, 205, 480, 540]); g.espera(1) } },
      { titulo: "Pártelo en gajos", voz: "Si no cabe en tu lámina, divídelo en partes. Aquí lo parto en dos.", hacer: async (g) => { await cambia(g, /^En cuántas partes/, "2", 1500); g.vista(1.15); g.espera(1.5) } },
      { titulo: "El espesor cuenta", voz: "Pon el espesor de la lámina. La plantilla se calcula a la fibra media, para que al rolar no te quede chica.", hacer: async (g) => { g.lejos(); await cambia(g, /^Espesor de la lámina/, "3", 1300); g.espera(2) } },
      { titulo: "Cuadrado a redondo", voz: "También tienes la transición de cuadrado a redondo, la que se usa en ductos y tolvas.", hacer: async (g) => { await g.clic(g.boton("Cuadrado a redondo"), 1700); g.vista(1.15); g.espera(2) } },
      { titulo: "Boca de pescado", voz: "Y la boca de pescado, para soldar un tubo contra otro. La imprimes, la enrollas en el tubo y marcas.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Boca de pescado"), 1700); g.vista(1.15); g.espera(2) } },
      { titulo: "Descarga la plantilla", voz: "Descarga el DXF para plasma, o el PDF para imprimirla. Si cortas con plasma, compensa el kerf en tu programa.", hacer: async (g) => { g.lejos(); await g.enfoca(g.boton("DXF"), 1.5); await g.apunta(g.boton("DXF")); g.espera(1); await g.apunta(g.boton("PDF")); g.espera(1) } },
      FIN("Úsalo gratis en hetnacnc.com. Mándale este video a tu compañero pailero, y suscríbete para el siguiente."),
    ],
  },

  "letras-3d": {
    ruta: "disenar/letras-3d",
    video: { titulo: "LETRAS 3D para fachada en MDF y acrílico: saca todas las piezas GRATIS", para: "Talleres de anuncios, láser y router", etiquetas: "letras 3d mdf, letras corporeas, letras 3d con luz led, letras 3d acrilico, letras para fachada, dxf letras 3d" },
    mini: { texto: ["Letras 3D", "de fachada"], resalta: 0, insignia: "Con espacio LED", tema: "naranja" },
    escenas: [
      INI("Las letras de fachada son de los trabajos mejor pagados en un taller. Aquí salen con todas sus piezas, listas para cortar."),
      { titulo: "Escribe el texto", voz: "Entra a letras 3D en HETNA CNC y escribe el nombre del negocio. Yo voy a poner café.", hacer: async (g) => { await g.scroll(170); g.espera(1); await g.escribe(g.campo(/^Texto/i), "CAFE", 1800); g.espera(1) } },
      { titulo: "Mírala en 3D", voz: "En vista 3D ves la letra armada, con su frente, sus paredes y su fondo.", hacer: async (g) => { await g.clic(g.boton("Vista 3D"), 3000); await g.scroll(170); await g.heroe([560, 330, 760, 370]); g.foco(930, 480, 1.25); g.espera(2) } },
      { titulo: "Elige los materiales", voz: "Hazlas todas de MDF, todas de acrílico, o con cuerpo de MDF y frente de acrílico para que pase la luz.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("MDF + frente de acrílico"), 1800); g.espera(1); await g.scroll(170); g.espera(1.5) } },
      { titulo: "Fondo y pared", voz: "Pon qué tan profunda quieres la letra, el ancho de la pared y el barreno para que salga el cable.", hacer: async (g) => { const c = g.campo(/^Fondo de la letra/); await g.ver(c, 560); await g.apunta(c); g.espera(1); await g.apunta(g.campo(/^Barreno cable/)); g.espera(1.5) } },
      { titulo: "El tamaño de tu máquina", voz: "Dile qué área corta tu máquina. La página reparte las piezas en las hojas que hagan falta.", hacer: async (g) => { const s = g.campo(/área de corte/i); await g.ver(s, 560); await g.apunta(s); g.espera(2) } },
      { titulo: "Las hojas de corte", voz: "En diseño 2D están las piezas numeradas, hoja por hoja, para que no te pierdas al armar.", hacer: async (g) => { await g.scroll(170); await g.clic(g.boton("Diseño 2D"), 2300); g.espera(1); await g.clic(g.boton("Hoja siguiente"), 1500); g.espera(1.5) } },
      { titulo: "Descarga", voz: "En exportación descargas los archivos de todas las hojas. Corta primero una letra, ármala, y luego corta las demás.", hacer: async (g) => { await g.clic(g.boton("Exportación"), 2000); g.espera(2) } },
      FIN("Diséñalas gratis en hetnacnc.com. Cuéntame cuánto cobras por letra en tu ciudad, y suscríbete."),
    ],
  },

  engranes: {
    ruta: "disenar/engranes",
    video: { titulo: "Diseña ENGRANES que sí engranan: dientes, módulo y DXF o STL gratis", para: "Talleres de refacciones, router, láser e impresión 3D", etiquetas: "engranes dxf, generador de engranes, engrane modulo, engrane impresion 3d, calcular engrane, refacciones" },
    mini: { texto: ["Engranes", "exactos"], resalta: 0, insignia: "Gratis", tema: "marino" },
    escenas: [
      INI("Te traen un engrane roto y ya no venden la refacción. Con dos datos lo vuelves a dibujar."),
      { titulo: "Cómo lo vas a hacer", voz: "En engranes de HETNA CNC, primero dile si lo vas a imprimir en 3D o a cortar en CNC o láser.", hacer: async (g) => { g.espera(1); await g.heroe([640, 405, 440, 290]); await g.apunta(g.boton("CNC o láser")); g.espera(1.5) } },
      { titulo: "Dientes y módulo", voz: "Cuenta los dientes y escribe el módulo, que es el tamaño del diente. Dos engranes sólo trabajan juntos si tienen el mismo módulo.", hacer: async (g) => { await cambia(g, /^Dientes$/, "32", 1800); g.espera(2); await g.apunta(g.campo(/^Módulo$/)); g.espera(1) } },
      { titulo: "El engrane pareja", voz: "También te dibuja el engrane que va junto, y te da la distancia entre centros. Ese dato lo necesitas para montar los ejes.", hacer: async (g) => { g.foco(1420, 330, 1.7); g.espera(2.5) } },
      { titulo: "Barreno y cuñero", voz: "Pon el diámetro de tu flecha, y activa el cuñero si lleva cuña.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Cuñero en el barreno"), 1700); g.espera(1.5) } },
      { titulo: "Plano para el taller", voz: "Aquí tienes el plano técnico con las medidas, para revisar la pieza con calibrador.", hacer: async (g) => { await g.scroll(0); await g.clic(g.boton("Plano técnico"), 1800); g.vista(1.2); g.espera(2) } },
      { titulo: "Descarga", voz: "Descarga el archivo y haz primero una prueba en material barato. Si el engrane lleva mucha fuerza, revisa el material con un especialista.", hacer: async (g) => { g.lejos(); g.espera(1); const d = g.boton("DXF"); if (await d.count()) { await g.ver(d); await g.apunta(d) } g.espera(2) } },
      FIN("Dibuja el tuyo gratis en hetnacnc.com. ¿Qué refacción te piden más? Escríbelo abajo, y suscríbete."),
    ],
  },

  "corazon-nombres": {
    ruta: "disenar/corazon-nombres",
    video: { titulo: "Regalo de SAN VALENTÍN en láser: corazón con dos nombres (archivo gratis)", para: "Talleres de láser que venden regalos de temporada", etiquetas: "san valentin corte laser, corazon con nombres, regalo 14 de febrero laser, llavero pareja, dxf corazon, regalos mdf" },
    mini: { texto: ["Vende en", "febrero"], resalta: 1, insignia: "Archivo gratis", tema: "naranja" },
    escenas: [
      INI("San Valentín es la temporada de los regalos con nombre. Prepara este corazón en un minuto y empieza a vender desde enero."),
      { titulo: "Escribe los nombres", voz: "Entra a corazón con dos nombres en HETNA CNC y escribe los de la pareja. Aquí Sofía y Diego.", hacer: async (g) => { g.espera(1); await g.escribe(g.campo(/^Primer nombre/), "Sofía", 1000); await g.escribe(g.campo(/^Segundo nombre/), "Diego", 1500); await g.heroe([480, 270, 700, 490]); g.espera(1) } },
      { titulo: "Elige el modelo", voz: "Hay de pie para el escritorio, cruzados y en dos mitades. La unión puede ser con latido o de rompecabezas.", hacer: async (g) => { await g.clic(g.boton("De pie"), 1300); g.espera(1); await g.clic(g.boton("Dos cruzados"), 1300); g.espera(1); await g.clic(g.boton("Dos mitades"), 1000); await g.clic(g.boton("Latido"), 1300); g.espera(0.7); await g.clic(g.boton("Rompecabezas"), 1300); g.espera(0.7) } },
      { titulo: "Cuadro o llavero", voz: "Cambia el ancho según lo que vendas. Si es llavero, activa el barreno.", hacer: async (g) => { await g.escribe(g.campo(/^Ancho del corazón/), "70", 1500); await g.clic(g.boton(/^Barreno para llavero/), 1500); g.espera(1) } },
      { titulo: "Máquina y grueso", voz: "Elige tu máquina y el grueso de tu material. El diseño se ajusta para que las piezas embonen.", hacer: async (g) => { await g.clic(g.boton("Láser CO₂"), 1000); await g.clic(g.boton("3 mm"), 1200); g.espera(1.5) } },
      { titulo: "Grabado o calado", voz: "Los nombres pueden ir grabados o recortados. Grabado es más rápido, y calado luce más con luz detrás.", hacer: async (g) => { await g.clic(g.boton("Calado"), 1500); g.espera(1); await g.scroll(0); g.espera(1); await g.clic(g.boton("Grabado"), 1500); await g.scroll(0); g.espera(1) } },
      { titulo: "Descarga", voz: "Descarga el archivo y corta uno de muestra. Tómale una foto con buena luz: con esa foto levantas los pedidos.", hacer: async (g) => { const d = g.boton("DXF"); await g.ver(d); await g.apunta(d); await g.enfoca(d, 1.5); g.espera(2) } },
      FIN("Haz el tuyo gratis en hetnacnc.com. Suscríbete, que vienen más ideas de temporada para tu taller."),
    ],
  },
}
