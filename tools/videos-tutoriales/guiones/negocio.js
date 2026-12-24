// Tutoriales para que el taller sepa qué usar y cómo conseguir trabajo.
const FIN = (t) => ({ tarjeta: "final", voz: t })
const INI = (t) => ({ tarjeta: "inicio", voz: t })
const texto = (g, t) => g.p.getByText(t).first()

module.exports = {
  "que-usar": {
    ruta: "disenar", tour: "herramientas-cnc",
    video: { titulo: "¿Qué herramienta te sirve según TU TALLER? Láser, router, plasma, carpintería y torno", para: "Todos los talleres: es el video de bienvenida del canal", etiquetas: "herramientas cnc gratis, taller cnc, corte laser, router cnc, plasma cnc, carpinteria cnc, hetna cnc" },
    mini: { texto: ["¿Qué usar", "en tu", "taller?"], resalta: 0, insignia: "Todo gratis para empezar", tema: "marino", cierre: "Empieza gratis" },
    escenas: [
      INI("HETNA CNC tiene decenas de herramientas para talleres. En dos minutos te digo cuáles te sirven a ti, según tu máquina."),
      { titulo: "Todas en un lugar", voz: "Aquí está la lista completa. La mayoría se usa gratis y sin cuenta. Vamos por tipo de taller.", hacer: async (g) => { await g.heroe([170, 100, 900, 480]); g.espera(1); await g.scroll(520); g.espera(1); await g.scroll(1100); g.espera(1) } },
      { titulo: "Si tienes láser", voz: "¿Tienes láser? Empieza con cajas, letreros y grabado de fotos. Son los trabajos que más se repiten.", hacer: async (g) => { await g.ir("disenar/caja-con-juntas"); await g.scroll(165); g.espera(1.5); await g.ir("disenar/letreros", 3500); await g.scroll(300); g.espera(1.5) } },
      { titulo: "Si tienes router", voz: "¿Tienes router? Usa la calculadora para tus revoluciones y avances, y el CAM 2D para pasar de DXF a código G.", hacer: async (g) => { await g.ir("calculadora-cnc", 4000); await g.scroll(440); g.espera(1.5); await g.ir("cam/subir", 4000); await g.clic(g.boton("Probar con una pieza de ejemplo"), 2000); g.espera(1.5) } },
      { titulo: "Si tienes plasma", voz: "¿Trabajas lámina? Usa desarrollo de lámina para conos y ductos, y las celosías para rejas y paneles.", hacer: async (g) => { await g.ir("disenar/desarrollo-lamina", 4000); g.espera(1.5); await g.ir("disenar/celosias", 4000); g.espera(1.5) } },
      { titulo: "Si haces muebles", voz: "¿Eres carpintero? Entra al diseñador de muebles. Le enseñas la cocina a tu cliente en 3D, y sale el despiece.", hacer: async (g) => { await g.ir("cam/muebles", 6000); g.foco(780, 400, 1.2); g.espera(3) } },
      { titulo: "Si maquinas metal", voz: "¿Torno o fresadora? Prueba tu código G en el simulador antes de tocar la máquina.", hacer: async (g) => { await g.ir("cam/simulador", 4500); await g.clic(g.p.getByRole("button", { name: /Ver resultado/ }).first(), 2500); g.espera(2) } },
      { titulo: "Si imprimes en 3D", voz: "¿Impresión 3D? Tienes letras, llaveros y cortadores de galletas listos en STL.", hacer: async (g) => { await g.ir("disenar/cortadores-galletas", 4000); await g.scroll(165); await g.clic(g.boton("Vista 3D"), 2500); await g.scroll(165); g.espera(2) } },
      { titulo: "Si quieres más clientes", voz: "Y si lo que quieres es trabajo, registra tu taller y cotiza lo que piden los clientes. Registrarte es gratis.", hacer: async (g) => { await g.ir("trabajos", 4000); await g.scroll(300); g.espera(1.5); await g.ir("talleres/unete", 4000); g.espera(1.5) } },
      FIN("En este canal hay un video corto de cada herramienta. Empieza por la de tu máquina en hetnacnc.com, y suscríbete para no perderte ninguna."),
    ],
  },

  "une-tu-taller": {
    ruta: "talleres/unete",
    video: { titulo: "Registra tu TALLER CNC gratis y recibe solicitudes de clientes de todo México", para: "Dueños de talleres que quieren más clientes", etiquetas: "conseguir clientes taller cnc, directorio talleres cnc mexico, clientes corte laser, maquila cnc, taller router mexico" },
    mini: { texto: ["Más", "clientes", "para tu taller"], resalta: 1, insignia: "Registro gratis", tema: "naranja", cierre: "Registra tu taller gratis" },
    escenas: [
      INI("Tu máquina parada no te da dinero. Te enseño cómo registrar tu taller y recibir solicitudes de clientes de todo México."),
      { titulo: "Entra a la red de talleres", voz: "En HETNA CNC abre talleres, y luego registrar mi taller. El registro, tu perfil y publicar son gratis. Los planes de pago son opcionales.", hacer: async (g) => { await g.heroe([215, 130, 760, 400]); g.espera(1); await g.apunta(g.p.getByRole("link", { name: "Registrar mi taller" }).first()); g.espera(2) } },
      { titulo: "Cómo ganas dinero", voz: "Puedes cotizar trabajos, tomar producción por volumen, y vender productos o diseños en la tienda.", hacer: async (g) => { await g.seccion("Cómo gana dinero tu taller con HETNA"); g.espera(3) } },
      { titulo: "Revisa las comisiones", voz: "Antes de unirte, lee cuánto te queda de cada venta. Aquí está la comparación, y la lista completa de tarifas.", hacer: async (g) => { await g.seccion("Cuánto te queda de cada venta"); g.espera(3) } },
      { titulo: "Cuándo te pagan", voz: "Lee también cuándo te pagan y qué pasa si hay un problema con el pedido. Es mejor saberlo desde el principio.", hacer: async (g) => { await g.seccion("Lo que debes saber antes de unirte"); g.espera(1.5); await g.seccion("Si hay un problema con un pedido"); g.espera(1.5) } },
      { titulo: "Trabajos esperando precio", voz: "Más abajo ves los trabajos que están esperando precio en este momento. Cada uno dice cuántos días quedan para cotizar.", hacer: async (g) => { await g.ver(g.p.getByRole("heading", { name: "Trabajos que están esperando precio" }), 150); g.espera(3) } },
      { titulo: "Llena tu registro", voz: "Al final está el formulario. Pon tus máquinas, tus materiales y tu ciudad. Con fotos de tus trabajos, el cliente confía más.", hacer: async (g) => { await g.seccion("Registra tu taller o negocio"); g.espera(3) } },
      FIN("Registra tu taller gratis en hetnacnc.com. Si ya estás dentro, cuéntame qué trabajos te gustaría recibir, y suscríbete."),
    ],
  },

  "conseguir-trabajos": {
    ruta: "trabajos",
    video: { titulo: "Dónde encontrar TRABAJOS de corte CNC y láser: clientes que ya piden precio", para: "Talleres con tiempo de máquina disponible", etiquetas: "trabajos cnc, conseguir trabajo corte laser, maquila cnc, clientes para taller cnc, trabajos router cnc" },
    mini: { texto: ["Trabajos", "CNC", "abiertos"], resalta: 0, insignia: "Piden precio hoy", tema: "amarillo", cierre: "Mira los trabajos" },
    escenas: [
      INI("Hay clientes que ya saben lo que quieren, y sólo buscan quién lo corte. Te enseño dónde están y cómo cotizarles."),
      { titulo: "Abre los trabajos", voz: "Esta es la lista de trabajos de HETNA CNC. Cada tarjeta es un cliente que pidió precio.", hacer: async (g) => { g.espera(1); await g.scroll(330); { const b = await g.p.locator("a[href*='/trabajos/HET-']").first().boundingBox(); await g.heroe([b.x - 12, b.y - 12, b.width * 2 + 40, b.height + 24]) } g.espera(2) } },
      { titulo: "Filtra lo tuyo", voz: "Filtra por servicio, por estado o por material. Así sólo ves lo que sí puedes hacer.", hacer: async (g) => { const s = g.p.locator("select").filter({ hasText: "Corte láser" }).first(); await g.apunta(s); await g.enfoca(s, 1.4); g.espera(2) } },
      { titulo: "Lee la solicitud", voz: "Abre una. Vienen el material, las medidas, la cantidad y cuántos días quedan para cotizar. Revisa todo antes de dar precio.", hacer: async (g) => { g.lejos(); const h = await g.p.locator("a[href*='/trabajos/HET-']").first().getAttribute("href"); await g.apunta(g.p.locator("a[href*='/trabajos/HET-']").first()); g.espera(0.7); await g.ir(h.replace(/^\/mx\//, ""), 4000); g.espera(1.5); await g.scroll(300); g.espera(1.5) } },
      { titulo: "Entra como taller", voz: "Para mandar tu propuesta necesitas cuenta de taller. Registrarte es gratis.", hacer: async (g) => { await g.ir("trabajos/soy-taller", 3500); await g.apunta(g.p.getByRole("link", { name: "Registrar mi taller" }).first()); g.foco(800, 330, 1.3); g.espera(2) } },
      { titulo: "Calcula antes de cotizar", voz: "No cotices al tanteo. Saca tu tiempo de corte con la calculadora, suma material, máquina y tu ganancia, y luego manda el precio.", hacer: async (g) => { await g.ir("calculadora-cnc", 4000); await g.scroll(440); g.espera(3) } },
      FIN("Revisa los trabajos abiertos en hetnacnc.com. Entre más rápido respondas, más oportunidad tienes. Suscríbete para el siguiente tutorial."),
    ],
  },

  licitaciones: {
    ruta: "licitaciones-gobierno",
    video: { titulo: "LICITACIONES de gobierno para talleres: mobiliario, señalética y metal en un solo lugar", para: "Talleres formales que quieren contratos más grandes", etiquetas: "licitaciones gobierno mexico, compras mx, licitaciones mobiliario, licitaciones señaletica, vender al gobierno, taller licitaciones" },
    mini: { texto: ["Véndele al", "gobierno"], resalta: 1, insignia: "Gratis verlas", tema: "marino", cierre: "Ve las licitaciones" },
    escenas: [
      INI("El gobierno compra muebles, letreros y piezas todo el año. Lo difícil es enterarse a tiempo. Aquí están juntas."),
      { titulo: "Abre licitaciones", voz: "Entra a licitaciones de gobierno en HETNA CNC. Se revisan portales oficiales, y aquí aparecen las que le sirven a un taller.", hacer: async (g) => { await g.heroe([225, 280, 900, 460]); g.espera(1); await g.scroll(300); g.espera(1.5) } },
      { titulo: "Elige tu giro", voz: "Filtra por lo que haces: corte, maquinado, herrería, señalética, mobiliario o acrílico.", hacer: async (g) => { await g.apunta(texto(g, /Mobiliario y carpintería/)); await g.enfoca(texto(g, /Mobiliario y carpintería/), 1.35); g.espera(2) } },
      { titulo: "Mira cuáles cierran", voz: "Ordena por las que cierran primero. Fíjate en la fecha: juntar los papeles toma varios días.", hacer: async (g) => { g.lejos(); await g.scroll(560); const s = g.p.locator("select").filter({ hasText: "cierran primero" }).first(); await g.apunta(s); await g.enfoca(s, 1.4); g.espera(2) } },
      { titulo: "Abre la ficha oficial", voz: "Cada una tiene su ficha oficial. Lee siempre las bases ahí, porque es el documento que cuenta.", hacer: async (g) => { g.lejos(); await g.scroll(820); await g.apunta(g.p.getByRole("link", { name: "Ver ficha oficial" }).first()); g.espera(2.5) } },
      { titulo: "Antes de participar", voz: "Revisa que puedas facturar, que tengas tus documentos al corriente, y que te alcance el tiempo y el dinero para el material.", hacer: async (g) => { g.espera(1); await g.scroll(1200); g.espera(2) } },
      FIN("Busca la tuya gratis en hetnacnc.com. Suscríbete, y dime si quieres un video sobre los papeles que piden."),
    ],
  },

  "app-cotizador": {
    ruta: "servicios/cotizador-cnc", tour: "cotizador",
    video: { titulo: "Deja de COTIZAR a mano: app para talleres con PDF, clientes y seguimiento", para: "Talleres que cotizan por WhatsApp o en libreta", etiquetas: "app para talleres, cotizador cnc, como cotizar corte laser, programa para cotizar, cotizacion taller, control de taller" },
    mini: { texto: ["No cotices", "a mano"], resalta: 1, insignia: "Plan gratis", tema: "amarillo", cierre: "Prueba el cotizador" },
    escenas: [
      INI("¿Cuántas horas a la semana pierdes haciendo cotizaciones? Te enseño a sacar la cuenta, y cómo recuperar ese tiempo."),
      { titulo: "Qué es", voz: "Esta es la aplicación de HETNA para talleres. Cotiza con tus costos, guarda a tus clientes y da seguimiento a cada trabajo.", hacer: async (g) => { await g.heroe([1130, 285, 440, 330]); g.espera(1); g.foco(1300, 440, 1.4); g.espera(2) } },
      { titulo: "Saca tu cuenta", voz: "Pon cuántas cotizaciones haces, cuánto tardas y cuánto vale tu hora. Aquí te dice cuánto pierdes al mes cotizando a mano.", hacer: async (g) => { g.lejos(); await g.seccion("¿Cuánto pierdes cotizando a mano?"); g.espera(0.7); await g.escribe(g.p.locator("input[type=number]").first(), "15", 900); g.espera(2.5) } },
      { titulo: "Cómo funciona", voz: "Registras tu taller, cotizas desde el celular, mandas el PDF con tu logo, y controlas el trabajo hasta la entrega.", hacer: async (g) => { await g.seccion("Cómo funciona"); g.espera(3) } },
      { titulo: "Se instala sin tienda", voz: "Se instala desde el navegador, en Android, iPhone o computadora. No ocupas la tienda de aplicaciones.", hacer: async (g) => { await g.seccion("Instálala desde el navegador, sin tiendas"); g.espera(3) } },
      { titulo: "Empieza gratis", voz: "Hay un plan gratis, y puedes probar los demás catorce días sin tarjeta. Compara qué incluye cada uno.", hacer: async (g) => { await g.seccion("Planes"); g.espera(3) } },
      FIN("Pruébalo en hetnacnc.com, en cotizador taller. Cuéntame cómo cotizas hoy, y suscríbete para el siguiente tutorial."),
    ],
  },

  "planos-muebles": {
    ruta: "planos",
    video: { titulo: "PLANOS GRATIS de muebles para tu taller: cambia las medidas y descarga", para: "Carpinterías y talleres de router", etiquetas: "planos de muebles gratis, banco de trabajo plano, muebles triplay cnc, planos carpinteria pdf, dxf muebles, lista de corte" },
    mini: { texto: ["Planos", "gratis"], resalta: 1, insignia: "PDF y DXF", tema: "naranja", cierre: "Descarga planos gratis" },
    escenas: [
      INI("Una buena mesa de trabajo cambia tu taller. Aquí hay planos gratis, y los ajustas a tus medidas."),
      { titulo: "Abre los planos", voz: "En planos de HETNA CNC hay muebles para tu taller y para tu casa: bancos, carros para tableros, organizadores y más.", hacer: async (g) => { g.espera(1); await g.scroll(560); g.espera(2) } },
      { titulo: "Escoge uno", voz: "Voy a abrir la mesa de trabajo compacta. Arriba ves un precio aproximado, por si lo quieres mandar a hacer.", hacer: async (g) => { const t = g.p.getByText(/^Mesa de trabajo compacta/).filter({ visible: true }).first(); await g.ver(t); await g.apunta(t); g.espera(0.7); await g.ir("planos/mesa-de-trabajo-compacta", 4500); g.espera(2) } },
      { titulo: "Cambia las medidas", voz: "Escribe tu ancho, tu fondo y tu alto, y toca aplicar. Se recalculan el dibujo, la lista de corte y el precio.", hacer: async (g) => { await g.escribe(g.campo(/ancho/i), "1500", 400); await g.clic(g.boton("Aplicar medidas"), 4500); await g.scroll(330); g.espera(1.5) } },
      { titulo: "Mira cómo se arma", voz: "Tienes el mueble armado y la vista explotada, con cada pieza por separado.", hacer: async (g) => { await g.seccion(/1 MUEBLE ARMADO/i); await g.heroe([245, 110, 1110, 560]); g.espera(2.5) } },
      { titulo: "Lista de corte", voz: "Más abajo está la lista de corte y cómo acomodar las piezas en la hoja de triplay, y luego los pasos de armado.", hacer: async (g) => { await g.seccion(/3 LISTA DE CORTE/i); g.espera(1.7); await g.seccion(/5 PASOS DE ARMADO/i); g.espera(1.3) } },
      { titulo: "Descarga el plano", voz: "Descarga con tu cuenta gratis. Antes de cortar todo, mide el grueso real de tu triplay y prueba una unión en un retazo.", hacer: async (g) => { await g.seccion("Cómpralo hecho: talleres que te lo fabrican", 300); g.espera(3) } },
      FIN("Hay más planos gratis en hetnacnc.com. Dime cuál mueble le falta a tu taller, y suscríbete para el siguiente tutorial."),
    ],
  },

  "como-piden": {
    ruta: "cotizar/router-cnc",
    video: { titulo: "Así te PIDEN PRECIO tus clientes: comparte esta liga y deja de adivinar medidas", para: "Talleres que reciben pedidos incompletos por WhatsApp", etiquetas: "cotizar corte cnc, pedir cotizacion router cnc, cuanto cuesta corte cnc, cliente taller cnc, cotizar corte laser" },
    mini: { texto: ["¿Cuánto", "cuesta?"], resalta: 1, insignia: "Pide bien tu precio", tema: "marino", cierre: "Pide tu cotización" },
    escenas: [
      INI("¿Cuánto me cobras por un letrero? Sin medidas, sin material y sin foto. Así no se puede cotizar. Mira esta solución."),
      { titulo: "Preguntas sencillas", voz: "En cotizar de HETNA CNC, el cliente contesta preguntas con dibujos. No necesita saber de máquinas ni de materiales.", hacer: async (g) => { await g.heroe([70, 470, 1040, 300]); g.espera(1); await g.scroll(430); g.espera(2) } },
      { titulo: "También con archivo", voz: "Si ya tiene su archivo, lo sube directo: DXF, SVG, STL, STEP o PDF.", hacer: async (g) => { const b = g.p.getByRole("button", { name: /Ya tienes tu archivo/ }).first(); await g.ver(b); await g.apunta(b); await g.enfoca(b, 1.3); g.espera(2) } },
      { titulo: "Elige qué quiere", voz: "Si no tiene archivo, toca lo que más se parece: un letrero, una celosía, una caja, un mueble o una pieza de metal.", hacer: async (g) => { g.lejos(); await g.clic(g.p.getByRole("button", { name: /Letrero, nombre o logo/ }).first(), 2000); g.espera(2) } },
      { titulo: "Qué recibe el taller", voz: "Al taller le llega la solicitud con material, medidas y cantidad. Tú decides si la cotizas, y mandas tu precio desde tu panel.", hacer: async (g) => { await g.ir("trabajos", 3500); await g.scroll(330); g.espera(3) } },
      FIN("Comparte hetnacnc.com con quien te pida precio sin datos. Y si tienes taller, regístralo gratis. Suscríbete para el siguiente tutorial."),
    ],
  },
}
