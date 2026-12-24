// Segunda tanda de herramientas para diseñar. Cada paso dice lo mismo que se ve en pantalla.
const FIN = (t) => ({ tarjeta: "final", voz: t })
const INI = (t) => ({ tarjeta: "inicio", voz: t })
/** Último paso de las pantallas 2D: señala el botón de descarga y lo acerca. */
const baja = (titulo, voz) => ({ titulo, voz, hacer: async (g) => { g.lejos(); const b = g.boton("DXF"); await g.ver(b); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(3) } })

module.exports = {
  llaveros: {
    ruta: "disenar/llaveros",
    video: { titulo: "LLAVEROS con nombre para láser o impresora 3D: archivo listo en 1 minuto (gratis)", para: "Talleres de láser e impresión 3D que venden regalos", etiquetas: "llaveros personalizados laser, llavero con nombre stl, llaveros mdf, placa de mascota laser, llaveros impresion 3d, dxf llavero" },
    mini: { texto: ["Llaveros", "con nombre"], resalta: 1, insignia: "DXF y STL", tema: "naranja" },
    escenas: [
      INI("Los llaveros con nombre se venden todo el año, y casi no gastan material. Te enseño a sacar el archivo en un minuto."),
      { titulo: "Elige un modelo", voz: "En llaveros de HETNA CNC empiezas con un modelo: llavero, etiqueta de maleta, corazón o placa de mascota.", hacer: async (g) => { await g.scroll(165); await g.clic(g.boton("Placa de mascota"), 1200); g.espera(1); await g.clic(g.boton("Etiqueta de maleta"), 1200); g.espera(1) } },
      { titulo: "Escribe el nombre", voz: "Borra el nombre de ejemplo y pon el de tu cliente. Con Enter agregas un segundo renglón, por ejemplo un teléfono.", hacer: async (g) => { await g.escribe(g.p.locator("main textarea").first(), "Mariana", 1000); g.espera(1.5) } },
      { titulo: "Cambia la letra", voz: "Prueba otra tipografía. Las letras gruesas se leen mejor en piezas chicas.", hacer: async (g) => { await g.clic(g.boton("Lobster"), 1200); await g.scroll(165); g.espera(1); await g.clic(g.boton("Pacifico"), 1200); await g.scroll(165); await g.heroe([585, 365, 720, 250]); g.espera(1) } },
      { titulo: "Míralo en 3D", voz: "En vista 3D ves el relieve de las letras y el grueso de la placa, como va a quedar en tu impresora.", hacer: async (g) => { await g.clic(g.boton("Vista 3D"), 3000); await g.scroll(165); g.vista(1.2); g.espera(2.5) } },
      { titulo: "Descarga", voz: "En exportación bajas el archivo para láser o el STL para imprimir. Haz primero uno de prueba, y revisa que la argolla entre bien.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Exportación"), 1800); await g.scroll(120); g.espera(3) } },
      FIN("Haz los tuyos gratis en hetnacnc.com. Dime en los comentarios en cuánto vendes un llavero, y suscríbete."),
    ],
  },

  empaques: {
    ruta: "disenar/plantillas-empaque",
    video: { titulo: "49 PLANTILLAS de cajas y empaques a tu medida: PDF, DXF y SVG gratis", para: "Talleres de láser, plotter e imprentas chicas", etiquetas: "plantillas de cajas gratis, caja almohada plantilla, caja pizza molde, empaques personalizados, cricut cajas, molde caja carton" },
    mini: { texto: ["Empaques", "a tu", "medida"], resalta: 0, insignia: "49 moldes gratis", tema: "amarillo" },
    escenas: [
      INI("Un buen empaque hace que tu producto se vea más caro. Aquí tienes los moldes listos, y a tu medida."),
      { titulo: "Escoge el modelo", voz: "En plantillas de empaque de HETNA CNC hay cajas, bolsas, sobres y tarjetas. Toca la que te guste.", hacer: async (g) => { await g.scroll(330); await g.clic(g.boton("Caja para pizza"), 1500); g.espera(1); await g.clic(g.boton("Caja almohada"), 1500); g.espera(1); await g.clic(g.boton("Caja de regalo con tapa"), 1500); g.espera(1) } },
      { titulo: "Mira cómo queda", voz: "Arriba ves la caja armada, y abajo la plantilla abierta. Las líneas punteadas son los dobleces.", hacer: async (g) => { await g.scroll(330); await g.heroe([375, 262, 870, 440]); g.foco(800, 420, 1.25); g.espera(3) } },
      { titulo: "Pon tus medidas", voz: "Escribe el largo, el ancho y el alto de tu producto. Deja un poquito de espacio para que entre sin forzar.", hacer: async (g) => { g.lejos(); await g.escribe(g.campo(/^Largo/), "150", 1000); await g.escribe(g.campo(/^Ancho/), "100", 1000); g.espera(1.5) } },
      { titulo: "Revisa la plantilla", voz: "El dibujo cambia con tus medidas. Si no cabe en una hoja, la página la reparte en varias para que las pegues.", hacer: async (g) => { await g.scroll(480); g.espera(3) } },
      { titulo: "Descarga", voz: "Baja el DXF para láser, el SVG para plotter, o el PDF para imprimir y cortar a mano. Arma una de prueba antes de hacer cien.", hacer: async (g) => { await g.scroll(330); const b = g.boton("Descargar DXF"); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(3) } },
      FIN("Hay cuarenta y nueve moldes gratis en hetnacnc.com. Dime qué producto quieres empacar, y suscríbete."),
    ],
  },

  rompecabezas: {
    ruta: "disenar/rompecabezas",
    video: { titulo: "Haz un ROMPECABEZAS para láser: elige las piezas y descarga el DXF gratis", para: "Talleres de láser que venden regalos y material didáctico", etiquetas: "rompecabezas laser, rompecabezas mdf dxf, puzzle laser cut, rompecabezas personalizado, dxf gratis" },
    mini: { texto: ["Rompe-", "cabezas", "a láser"], resalta: 2, insignia: "DXF gratis", tema: "marino" },
    escenas: [
      INI("Un rompecabezas personalizado es de los regalos que mejor se venden. Y el archivo sale en menos de dos minutos."),
      { titulo: "Empieza con un modelo", voz: "En rompecabezas de HETNA CNC ya hay medidas listas: para niños, clásico, tamaño carta, o para una foto.", hacer: async (g) => { await g.scroll(165); await g.clic(g.p.getByRole("button", { name: /Para niños/ }).first(), 1300); g.espera(1); await g.clic(g.p.getByRole("button", { name: /Tamaño carta/ }).first(), 1300); await g.heroe([395, 250, 820, 480]); g.espera(1) } },
      { titulo: "Pon tus medidas", voz: "Escribe el ancho y el alto de tu placa, y cuántas columnas y filas quieres.", hacer: async (g) => { await g.escribe(g.campo(/^Columnas/), "6", 900); await g.escribe(g.campo(/^Filas/), "5", 900); g.espera(1.5) } },
      { titulo: "Cambia el acomodo", voz: "Con otro acomodo cambian las formas. Así cada rompecabezas te sale distinto.", hacer: async (g) => { const b = g.p.getByRole("button", { name: /Otro acomodo|Acomodo n/ }).first(); await g.clic(b, 900); await g.clic(b, 900); await g.clic(b, 900); g.espera(1) } },
      { titulo: "Agrega marco y base", voz: "Puedes sumar un marco y una base, para que las piezas no se pierdan.", hacer: async (g) => { await g.ver(g.campo(/Agregar marco y base/)); await g.apunta(g.campo(/Agregar marco y base/)); await g.scroll(330); g.vista(1.15); g.espera(2.5) } },
      { titulo: "Descarga", voz: "Baja el DXF o el SVG. Si lleva foto, primero grabas la foto en la placa, y después cortas las piezas encima.", hacer: async (g) => { g.lejos(); await g.scroll(165); const b = g.boton("Descargar DXF"); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(3) } },
      FIN("Haz el tuyo gratis en hetnacnc.com. Cuéntame para qué fecha los venderías, y suscríbete para el siguiente tutorial."),
    ],
  },

  "modelos-3d": {
    ruta: "disenar/modelos-3d",
    video: { titulo: "MODELOS 3D para tu taller sin saber CAD: cambia medidas y descarga el STL gratis", para: "Talleres con impresora 3D", etiquetas: "stl gratis, modelos 3d parametricos, organizador de fresas stl, soporte nema 17, impresion 3d taller, tapon ptr 3d" },
    mini: { texto: ["Modelos", "3D para", "tu taller"], resalta: 1, insignia: "STL gratis", tema: "marino" },
    escenas: [
      INI("¿Se te rompió una pieza, o te falta un soporte? Imprímelo a tu medida, sin saber usar un programa de diseño."),
      { titulo: "Busca tu pieza", voz: "En modelos 3D a tu medida de HETNA CNC hay organizadores, soportes de motor, tapones, poleas y más. Escoge para el taller.", hacer: async (g) => { await g.scroll(200); await g.clic(g.boton(/Para el taller/), 1000); g.espera(2) } },
      { titulo: "Prueba modelos", voz: "Toca uno y aparece en tres dimensiones. Mira la abrazadera, el tapón para PTR, y el organizador de fresas.", hacer: async (g) => { await g.scroll(330); await g.clic(g.boton("Abrazadera para tubo o manguera"), 1800); g.espera(0.7); await g.clic(g.boton("Tapón para PTR / tubo cuadrado"), 1800); g.espera(0.7); await g.clic(g.boton("Organizador de fresas y brocas"), 1800); g.espera(0.7) } },
      { titulo: "Ajusta las medidas", voz: "A la derecha cambias las medidas. Aquí van más columnas, para guardar más fresas.", hacer: async (g) => { await g.scroll(620); const c = g.p.locator("input[type=number]").nth(2); await g.escribe(c, "8", 1500); g.espera(2) } },
      { titulo: "Revisa el modelo", voz: "Gíralo y revisa que quepa en la cama de tu impresora. Si la pieza ajusta con otra, imprime primero la prueba de holguras.", hacer: async (g) => { await g.scroll(620); await g.heroe([195, 180, 720, 500]); g.foco(560, 420, 1.25); g.espera(2.5) } },
      { titulo: "Descarga el STL", voz: "Descarga el STL y ábrelo en tu programa de impresión. Es gratis y sin cuenta.", hacer: async (g) => { g.lejos(); const b = g.boton("Descargar STL"); await g.ver(b); await g.apunta(b); await g.enfoca(b, 1.4); g.espera(2.5) } },
      FIN("Hay más de sesenta modelos gratis en hetnacnc.com. Dime qué pieza le falta a tu taller, y suscríbete."),
    ],
  },

  multicapa: {
    ruta: "disenar/imagen-multicapa",
    video: { titulo: "Convierte una FOTO en cuadro de CAPAS para láser: arte multicapa gratis", para: "Talleres de láser que venden decoración", etiquetas: "multicapa laser, layered art, cuadro por capas mdf, foto a capas laser, mandala multicapa, dxf capas" },
    mini: { texto: ["Cuadros", "por capas"], resalta: 1, insignia: "Desde una foto", tema: "naranja" },
    escenas: [
      INI("Los cuadros por capas se ven caros, y se hacen con retazos de MDF. Te enseño a sacarlos de una imagen."),
      { titulo: "Sube tu imagen", voz: "En imagen multicapa de HETNA CNC subes una foto o un dibujo. Yo voy a usar el paisaje de ejemplo.", hacer: async (g) => { await g.clic(g.boton("Paisaje"), 4500); g.espera(2) } },
      { titulo: "Cuántas capas", voz: "Escoge de dos a cinco capas. Con más capas hay más profundidad, pero también más corte y más material.", hacer: async (g) => { await g.clic(g.boton("3"), 2500); g.espera(1); await g.clic(g.boton("5"), 2500); g.espera(1.2) } },
      { titulo: "Dale forma", voz: "Puede llevar la forma de la imagen, ser cuadrado o ser un círculo. El marco une todas las capas.", hacer: async (g) => { await g.clic(g.boton("Círculo"), 2800); g.espera(1); await g.clic(g.boton("Cuadrado"), 2800); await g.scroll(0); await g.heroe([350, 335, 930, 440]); g.espera(1) } },
      { titulo: "Material y máquina", voz: "Marca tu máquina y el grueso. Así la página cuida que no queden puentes demasiado delgados.", hacer: async (g) => { await g.clic(g.boton("Láser CO₂"), 1500); await g.clic(g.boton("3 mm"), 1800); g.espera(1.5) } },
      { titulo: "Revisa cada capa", voz: "En piezas 2D ves todas las capas por separado. Los barrenos de las esquinas sirven para alinearlas al pegar.", hacer: async (g) => { await g.scroll(0); await g.clic(g.boton("Piezas 2D"), 2500); g.vista(1.1); g.espera(2.5) } },
      baja("Descarga", "Descarga el archivo y corta una capa de prueba. Usa fotos tuyas, o imágenes que tengas permiso de vender."),
      FIN("Haz tu cuadro gratis en hetnacnc.com. Cuéntame qué imagen vas a convertir, y suscríbete para el siguiente tutorial."),
    ],
  },

  organizador: {
    ruta: "disenar/organizador-herramientas",
    video: { titulo: "ORGANIZA tu herramienta con una FOTO: silueta para espuma o MDF en láser o router", para: "Todos los talleres, y quienes venden organizadores", etiquetas: "organizador de herramientas laser, foam herramientas, shadow board, silueta herramienta dxf, kaizen foam, organizar taller" },
    mini: { texto: ["Organiza", "con una", "foto"], resalta: 2, insignia: "Gratis", tema: "marino" },
    escenas: [
      INI("¿Siempre se te pierde la misma llave? Haz un organizador con la silueta de tus herramientas. Sólo necesitas una foto."),
      { titulo: "Toma la foto", voz: "Pon tus herramientas sobre una hoja blanca tamaño carta, y toma la foto derechita, desde arriba. La hoja sirve para sacar la medida real.", hacer: async (g) => { g.espera(1); await g.clic(g.boton("Foto de herramientas"), 6000); g.espera(2) } },
      { titulo: "Revisa las siluetas", voz: "La página encuentra cada herramienta y dibuja su contorno. Si algo sale mal, repite la foto con mejor luz.", hacer: async (g) => { await g.heroe([350, 335, 930, 440]); g.vista(1.25); g.espera(3) } },
      { titulo: "Ajusta la holgura", voz: "La holgura es el espacio extra alrededor. Con dos o tres milímetros, la herramienta entra y sale sin atorarse.", hacer: async (g) => { g.lejos(); await g.escribe(g.campo(/^Holgura/), "2.5", 2500); g.espera(1.5) } },
      { titulo: "Hueco para los dedos", voz: "Deja activado el hueco para los dedos. Así la sacas fácil, sin tener que voltear la caja.", hacer: async (g) => { const b = g.boton("Hueco para los dedos"); await g.ver(b); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(2.5) } },
      baja("Descarga", "Descarga el DXF y córtalo en espuma o en MDF. Nunca cortes espuma de PVC en láser, porque suelta un gas tóxico."),
      FIN("Haz el tuyo gratis en hetnacnc.com. Mándale este video a quien siempre pierde sus llaves, y suscríbete."),
    ],
  },

  moldes: {
    ruta: "disenar/moldes-3d",
    video: { titulo: "Haz un MOLDE de cualquier pieza 3D: resina, yeso, jabón o silicona (gratis)", para: "Impresión 3D, artesanos y quienes producen en serie", etiquetas: "molde 3d, molde para resina, stl a molde, molde silicona impresion 3d, molde dos partes, moldes para jabon" },
    mini: { texto: ["De pieza", "a molde"], resalta: 1, insignia: "STL gratis", tema: "amarillo" },
    escenas: [
      INI("Imprimir cien piezas iguales tarda días. Con un molde las haces en resina, yeso o jabón. Mira cómo se crea."),
      { titulo: "Sube tu pieza", voz: "En el generador de moldes de HETNA CNC subes tu archivo STL. Yo voy a usar la figura de ejemplo.", hacer: async (g) => { await g.scroll(200); await g.clic(g.boton("Figura (peón)"), 7000); g.espera(2) } },
      { titulo: "Elige el tipo", voz: "El molde de dos partes sirve para figuras completas. El abierto, para piezas planas. Y la caja, para colar silicona.", hacer: async (g) => { await g.clic(g.boton("Molde abierto"), 5000); g.espera(1); await g.clic(g.boton("Molde de 2 partes"), 5500); g.espera(1) } },
      { titulo: "Míralo abierto", voz: "Aquí ves las dos mitades. Trae llaves para que embonen, bebedero para vaciar y respiraderos para que salga el aire.", hacer: async (g) => { await g.scroll(260); await g.heroe([375, 60, 850, 560]); g.foco(800, 380, 1.2); g.espera(3) } },
      { titulo: "Ajusta la pared", voz: "Puedes cambiar el grueso de la pared y dónde se parte. Busca la parte más ancha de la pieza, para que salga sin atorarse.", hacer: async (g) => { g.lejos(); const c = g.campo(/^Pared del molde/); await g.ver(c); await g.apunta(c); await g.enfoca(c, 1.4); g.espera(3) } },
      { titulo: "Descarga e imprime", voz: "Descarga las partes e imprímelas. Usa desmoldante, y haz una prueba con poca resina para ver si no se escapa por la unión.", hacer: async (g) => { g.lejos(); await g.scroll(260); g.espera(3) } },
      FIN("Haz tu molde gratis en hetnacnc.com. Dime qué pieza quieres repetir, y suscríbete para el siguiente tutorial."),
    ],
  },

  partir: {
    ruta: "disenar/partir-3d",
    video: { titulo: "¿No cabe en tu impresora 3D? PÁRTELO en piezas con pernos (gratis)", para: "Talleres con impresora 3D", etiquetas: "partir stl, cortar modelo 3d, imprimir piezas grandes, dividir stl, pernos impresion 3d, casco 3d por partes" },
    mini: { texto: ["¿No cabe?", "¡Pártelo!"], resalta: 1, insignia: "Impresión 3D", tema: "naranja" },
    escenas: [
      INI("Tu modelo mide el doble que tu impresora. No necesitas comprar otra: pártelo en piezas que embonan solas."),
      { titulo: "Sube tu modelo", voz: "En partir modelo de HETNA CNC subes tu STL. Yo voy a usar el jarrón de ejemplo, que mide treinta y seis centímetros.", hacer: async (g) => { await g.scroll(200); await g.clic(g.boton("Jarrón de 36 cm"), 7000); g.espera(2) } },
      { titulo: "Elige tu impresora", voz: "Marca el tamaño de tu cama. La página calcula cuántas partes hacen falta para que todo quepa.", hacer: async (g) => { await g.scroll(260); g.foco(220, 420, 1.5); g.espera(3) } },
      { titulo: "Mira los cortes", voz: "Aquí se ve el modelo dividido. Los pernos y sus huecos quedan escondidos adentro de la unión.", hacer: async (g) => { g.lejos(); await g.heroe([450, 60, 800, 600]); g.foco(850, 380, 1.2); g.espera(3) } },
      { titulo: "Descarga las partes", voz: "Descarga todas las partes juntas. Antes de pegar, ármalo en seco para revisar que los pernos entren.", hacer: async (g) => { g.lejos(); g.espera(1); await g.scroll(420); g.espera(2) } },
      FIN("Parte el tuyo gratis en hetnacnc.com. Cuéntame qué quieres imprimir en grande, y suscríbete para el siguiente tutorial."),
    ],
  },

  "numero-casa": {
    ruta: "disenar/numero-casa",
    video: { titulo: "NÚMEROS DE CASA para vender: láser, router o plasma, con apellido y a tu medida", para: "Talleres de láser, router, plasma y herrería", etiquetas: "numero de casa laser, numero de casa plasma, placa numero casa mdf, numeros casa cnc, dxf numero de casa" },
    mini: { texto: ["Números", "de casa"], resalta: 0, insignia: "Vende más", tema: "marino" },
    escenas: [
      INI("Todas las casas necesitan número, y casi ninguna tiene uno bonito. Es un producto fácil de vender en tu colonia."),
      { titulo: "Pon el número", voz: "En número de casa de HETNA CNC escribes el número y, si quieres, la calle o el apellido.", hacer: async (g) => { await g.escribe(g.campo(/^Número de la casa/), "247", 1200); await g.escribe(g.campo(/^Calle o apellido/), "Familia Torres", 1200); g.espera(1) } },
      { titulo: "Elige el modelo", voz: "Puede ser placa, silueta o en dos capas. Y la placa puede ir en arco, recta, clásica u ovalada.", hacer: async (g) => { await g.clic(g.boton("Ovalada"), 1300); g.espera(0.6); await g.clic(g.boton("Clásica"), 1300); g.espera(0.6); await g.clic(g.boton("Dos capas"), 1500); g.espera(0.6); await g.clic(g.boton("Placa"), 1000); await g.clic(g.boton("Arco"), 1300); await g.scroll(0); await g.heroe([440, 300, 770, 460]); g.espera(0.5) } },
      { titulo: "Dale el tamaño", voz: "Escribe el ancho en milímetros. Para que se lea desde la calle, que el número mida por lo menos diez centímetros.", hacer: async (g) => { await g.escribe(g.campo(/^Ancho/), "350", 1300); g.espera(1.5) } },
      { titulo: "Tu máquina", voz: "Marca con qué lo vas a cortar. En plasma la página usa espacios más grandes que en láser, y te avisa si algo queda muy delgado.", hacer: async (g) => { await g.clic(g.boton("Plasma"), 1600); g.espera(1.2); await g.clic(g.boton("Láser CO₂"), 1600); g.espera(1) } },
      baja("Descarga", "Descarga y corta. Si va a estar en la calle, usa lámina con pintura o acrílico, porque el MDF se hincha con la lluvia."),
      FIN("Haz el tuyo gratis en hetnacnc.com. Dime en cuánto lo venderías en tu ciudad, y suscríbete para el siguiente tutorial."),
    ],
  },

  relojes: {
    ruta: "disenar/relojes",
    video: { titulo: "RELOJ DE PARED para láser o router: carátula con nombre, lista para cortar (gratis)", para: "Talleres de láser y router que venden decoración", etiquetas: "reloj laser dxf, reloj mdf cnc, caratula reloj vector, reloj de pared personalizado, dxf reloj gratis" },
    mini: { texto: ["Relojes", "a tu", "medida"], resalta: 0, insignia: "DXF gratis", tema: "amarillo" },
    escenas: [
      INI("Una carátula de MDF y una maquinaria de reloj: con eso tienes un regalo que se vende bien. Aquí sale el archivo."),
      { titulo: "Elige la carátula", voz: "En relojes de pared de HETNA CNC puedes hacerlo redondo, cuadrado o hexagonal.", hacer: async (g) => { g.espera(0.6); await g.clic(g.boton("Hexágono"), 1200); g.espera(0.7); await g.clic(g.boton("Cuadrada"), 1200); g.espera(0.7); await g.clic(g.boton("Redonda"), 1200); g.espera(0.7) } },
      { titulo: "Cambia los números", voz: "Ponle números romanos, del uno al doce, o sólo marcas. También cambias la letra.", hacer: async (g) => { await g.clic(g.boton("Marcas"), 1200); g.espera(0.6); await g.clic(g.boton("1 al 12"), 1200); g.espera(0.6); await g.clic(g.boton("Romanos"), 1200); await g.heroe([420, 240, 640, 530]); g.espera(0.6) } },
      { titulo: "Personalízalo", voz: "Escribe un apellido corto o una frase al centro. Si tapa los números, usa menos letras.", hacer: async (g) => { const c = g.p.getByPlaceholder(/Familia/).first(); await g.escribe(c, "Torres", 1300); g.espera(1.5) } },
      { titulo: "El barreno del centro", voz: "Mide el eje de tu maquinaria con un vernier, y elige ese diámetro. Casi todas llevan entre siete y medio y diez milímetros.", hacer: async (g) => { await g.clic(g.boton("8 mm"), 1200); await g.enfoca(g.boton("8 mm"), 1.6); g.espera(2.5) } },
      baja("Descarga", "Descarga el DXF o el SVG. La línea naranja se corta, y la azul se graba."),
      FIN("Haz el tuyo gratis en hetnacnc.com. Cuéntame qué frase le pondrías, y suscríbete para el siguiente tutorial."),
    ],
  },

  cortadores: {
    ruta: "disenar/cortadores-galletas",
    video: { titulo: "CORTADORES DE GALLETAS en 3D con nombre o tu dibujo: STL gratis en minutos", para: "Talleres con impresora 3D y reposterías", etiquetas: "cortadores de galletas 3d, cortador galletas stl gratis, cortador personalizado, cookie cutter stl, sello galletas 3d" },
    mini: { texto: ["Cortadores", "de galletas"], resalta: 1, insignia: "STL gratis", tema: "naranja" },
    escenas: [
      INI("Los cortadores de galletas se imprimen en menos de una hora, y las reposterías los piden todo el año."),
      { titulo: "Elige la forma", voz: "En cortadores de HETNA CNC tienes figuras listas: estrella, flor, huellita, corazón y otras.", hacer: async (g) => { await g.scroll(165); await g.clic(g.boton(/Estrella/), 1000); g.espera(0.7); await g.clic(g.boton(/Huellita/), 1000); g.espera(0.7); await g.clic(g.boton(/Flor/), 1000); g.espera(0.7); await g.clic(g.boton(/Corazón/), 1000); g.espera(0.5) } },
      { titulo: "O ponle un nombre", voz: "En nombre escribes el de tu cliente. Y en tu dibujo subes una silueta, para hacer uno que nadie más tenga.", hacer: async (g) => { await g.clic(g.boton("Nombre"), 1500); g.espera(1.5); await g.clic(g.boton("Tu dibujo"), 1200); g.espera(1); await g.clic(g.boton("Íconos"), 1000) } },
      { titulo: "Dale el tamaño", voz: "Una galleta normal mide entre seis y nueve centímetros. Deja la pared delgada, para que corte bien la masa.", hacer: async (g) => { await g.escribe(g.campo(/^Tamaño de la galleta/), "80", 1200); await g.scroll(165); g.espera(1.5) } },
      { titulo: "Míralo en 3D", voz: "En vista 3D revisas la altura y la ceja, que es el borde donde se apoya la mano.", hacer: async (g) => { await g.clic(g.boton("Vista 3D"), 3000); await g.scroll(165); await g.heroe([560, 250, 760, 440]); g.vista(1.3); g.espera(2) } },
      { titulo: "Descarga el STL", voz: "En exportación bajas el STL. Imprímelo en un plástico apto para alimentos, y lávalo a mano con agua fría.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Exportación"), 1800); await g.scroll(120); g.espera(3) } },
      FIN("Haz los tuyos gratis en hetnacnc.com. Dime qué forma te piden más, y suscríbete para el siguiente tutorial."),
    ],
  },

  relieve: {
    ruta: "disenar/litofania-relieve",
    video: { titulo: "Convierte una FOTO en litofanía 3D: el regalo que se ilumina (STL gratis)", para: "Talleres con impresora 3D o router", etiquetas: "litofania 3d, foto a stl, lampara litofania, relieve cnc foto, lithophane gratis español" },
    mini: { texto: ["De foto", "a 3D"], resalta: 1, insignia: "Litofanía gratis", tema: "marino" },
    escenas: [
      INI("Una litofanía es una foto impresa en 3D que aparece cuando le pones luz detrás. Y se hace con una foto de celular."),
      { titulo: "Sube tu foto", voz: "En litofanías y relieves de HETNA CNC subes la foto. Se procesa en tu navegador. Yo uso un dibujo de prueba.", hacer: async (g) => { g.espera(1); await g.sube(process.env.EJEMPLOS + "/foto.png", 5000); g.espera(1.5) } },
      { titulo: "Elige qué hacer", voz: "Marca litofanía si vas a imprimir en 3D, o relieve si lo vas a tallar en router.", hacer: async (g) => { const b = g.p.getByRole("button", { name: /^Relieve para router/ }).first(); await g.clic(b, 4000); g.espera(1); await g.clic(g.p.getByRole("button", { name: /^Litofanía/ }).first(), 4000); g.espera(1) } },
      { titulo: "La forma", voz: "Puede ser plana, curva, o un cilindro para hacer una lámpara.", hacer: async (g) => { await g.clic(g.boton("Curva"), 3500); g.espera(1); await g.clic(g.boton("Plana"), 3500); g.espera(1) } },
      { titulo: "Los espesores", voz: "Lo más delgado deja pasar la luz, y lo más grueso queda oscuro. Con punto ocho y tres milímetros empiezas bien.", hacer: async (g) => { const c = g.campo(/^Espesor mínimo/); await g.ver(c); await g.apunta(c); await g.enfoca(c, 1.6); g.espera(3) } },
      { titulo: "Revisa y descarga", voz: "Gira el modelo y revísalo. Descarga el STL, imprímelo en blanco y parado, con relleno al cien por ciento.", hacer: async (g) => { g.lejos(); await g.scroll(330); await g.heroe([455, 60, 780, 560]); g.espera(3) } },
      FIN("Haz la tuya gratis en hetnacnc.com. Usa fotos tuyas o con permiso. Suscríbete para el siguiente tutorial."),
    ],
  },
}
