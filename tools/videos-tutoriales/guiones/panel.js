// Panel del taller, grabado en local con datos inventados (../panel-ejemplo.js).
// Antes: cd apps/vendor && bun run dev
const { BASE: base, datos } = require("../panel-ejemplo")
const INI = (voz) => ({ tarjeta: "inicio", voz })
const FIN = (voz) => ({ tarjeta: "final", voz })
const tour = "talleres/unete"
// Las casillas del panel tienen su letrero al lado, sin ligar
const casilla = (g, letrero, i = 0) => g.p.locator("div").filter({ has: g.p.locator(`:scope > label:has-text("${letrero}")`) }).locator(":scope > input, :scope > textarea, :scope > select").nth(i)

module.exports = {
  "panel-cotizar": {
    ruta: "solicitudes", base, datos, tour,
    video: { titulo: "Cómo COTIZAR un trabajo CNC en HETNA y mandar tu propuesta paso a paso", para: "Talleres ya registrados que van a mandar su primera propuesta", etiquetas: "cotizar trabajo cnc, propuesta corte laser, solicitudes taller cnc, panel hetna cnc, ganar trabajos cnc" },
    mini: { texto: ["Manda tu", "propuesta", "bien hecha"], resalta: 1, insignia: "Paso a paso", tema: "marino", cierre: "Cotiza tu primer trabajo" },
    escenas: [
      INI("Te llegó un trabajo y no sabes cómo cotizarlo en el panel. Aquí lo hacemos completo, con datos de ejemplo."),
      { titulo: "Entra a Solicitudes", voz: "En tu panel, abre solicitudes. Arriba ves cuántas te faltan por cotizar, y cuántas propuestas te quedan este mes según tu plan.", hacer: async (g) => { await g.heroe([300, 50, 1100, 640]); await g.apunta(g.p.getByRole("link", { name: "Solicitudes" }).first()); g.espera(2); await g.apunta(g.p.getByText(/Plan Taller: te quedan/).first()); g.espera(1.5) } },
      { titulo: "Lee el trabajo", voz: "Lee la ficha: servicio, material, cantidad y lo que escribió el cliente. Si te falta un dato, pregúntale ahí mismo antes de dar precio.", hacer: async (g) => { await g.ver(g.boton("¿Te falta un dato? Pregúntale al cliente"), 560); g.espera(1); await g.apunta(g.boton("¿Te falta un dato? Pregúntale al cliente")); g.espera(2) } },
      { titulo: "Pon precio y días", voz: "Toca cotizar. Escribe el precio total con IVA y los días de fabricación. La fecha de entrega se calcula sola.", hacer: async (g) => { await g.clic(g.boton("Cotizar"), 1200); await g.escribe(casilla(g, "Precio total ("), "2400", 300); await g.escribe(casilla(g, "Días de fabricación"), "5", 500); g.espera(1) } },
      { titulo: "Define el anticipo", voz: "Elige el anticipo. Para cobrarlo directo necesitas conectar Mercado Pago o PayPal. Abajo te dice qué comisión se cobra.", hacer: async (g) => { await g.elige(casilla(g, "Anticipo para empezar"), "50", 700); g.espera(1); await g.apunta(g.p.getByText(/HETNA cobra 1% de comisión/).last()); g.espera(2) } },
      { titulo: "Explica qué incluye", voz: "Escribe el material, las condiciones de pago y tu garantía. Con eso el cliente compara propuestas iguales, no sólo el precio más bajo.", hacer: async (g) => { await g.escribe(casilla(g, "Condiciones de pago"), "50% y 50%", 200); await g.escribe(casilla(g, "Garantía"), "Repongo piezas con defecto", 500); g.espera(1) } },
      { titulo: "Envía tu propuesta", voz: "Revisa todo y envía. Pasa a mis propuestas, y ahí ves si el cliente te eligió.", hacer: async (g) => { await g.clic(g.boton("Enviar propuesta"), 1800); await g.scroll(0); await g.clic(g.boton(/^Mis propuestas/), 900); g.espera(2) } },
      FIN("Entra a tu panel en hetnacnc.com y revisa tus solicitudes. ¿Todavía no tienes taller? Registrarte es gratis."),
    ],
  },

  "panel-cotizacion": {
    ruta: "cotizacion-rapida", base, datos, tour,
    video: { titulo: "Haz una COTIZACIÓN en 1 minuto con liga de pago para tu cliente de WhatsApp", para: "Talleres que cotizan por WhatsApp o en libreta", etiquetas: "hacer cotizacion taller, cotizacion pdf whatsapp, cobrar anticipo taller, cotizador cnc, cotizacion con liga de pago" },
    mini: { texto: ["Cotiza en", "1 minuto"], resalta: 1, insignia: "PDF y WhatsApp", tema: "amarillo", cierre: "Haz tu cotización" },
    escenas: [
      INI("Tu cliente te pide precio por WhatsApp, y tú le contestas con un mensaje larguísimo. Mejor mándale una cotización de verdad. Lo hacemos con datos de ejemplo."),
      { titulo: "Abre la cotización", voz: "En tu panel, abre cotización en un minuto. Sirve para cualquier cliente, aunque no haya llegado por HETNA. Necesitas activar la app del cotizador con el correo de tu taller.", hacer: async (g) => { g.espera(1); g.foco(910, 330, 1.25); g.espera(3) } },
      { titulo: "Escribe el cliente", voz: "Pon el nombre del cliente. Si agregas su WhatsApp, el mensaje sale ya escrito.", hacer: async (g) => { g.lejos(); await g.escribe(casilla(g, "Nombre"), "Cliente de ejemplo", 300); await g.escribe(casilla(g, "WhatsApp"), "55 0000 0000", 400) } },
      { titulo: "Agrega las partidas", voz: "Ahora lo que vas a hacer: el concepto, la cantidad y el precio de cada pieza. El total se suma solo.", hacer: async (g) => { await g.escribe(casilla(g, "Concepto"), "Letrero de MDF", 200); await g.escribe(casilla(g, "Cantidad"), "3", 200); await g.escribe(casilla(g, "Precio unitario"), "850", 500); g.espera(1) } },
      { titulo: "IVA y anticipo", voz: "Marca el IVA si facturas. Pon el porcentaje de anticipo y cuántos días vale tu precio.", hacer: async (g) => { await g.clic(g.p.getByRole("checkbox").first(), 700); await g.apunta(casilla(g, "Anticipo (%)")); g.espera(1); await g.apunta(casilla(g, "Vigencia")); g.espera(1.5) } },
      { titulo: "Crea la liga", voz: "Toca crear cotización y liga. Mándala por WhatsApp, copia la liga o descarga el PDF.", hacer: async (g) => { await g.clic(g.boton("Crear cotización y liga"), 1500); await g.scroll(0); g.foco(910, 260, 1.3); await g.heroe([480, 70, 860, 420]); await g.apunta(g.p.getByRole("link", { name: "Enviar por WhatsApp" })); g.espera(2.5) } },
      { titulo: "Tu cliente acepta", voz: "Tu cliente abre la liga y acepta. Para que pague el anticipo en línea, conecta tu Mercado Pago o PayPal. Cada cotización cuenta para el cupo de tu plan.", hacer: async (g) => { await g.apunta(g.p.getByRole("link", { name: "Ver como cliente" })); g.espera(3) } },
      FIN("Deja la libreta. Entra a tu panel en hetnacnc.com y haz tu primera cotización."),
    ],
  },

  "panel-precios": {
    ruta: "mis-precios", base, datos, tour,
    video: { titulo: "Pon TUS PRECIOS de corte una vez y deja que el cliente vea el estimado", para: "Talleres de láser, router y plasma", etiquetas: "precio corte laser por metro cuadrado, cuanto cobrar corte cnc, lista de precios taller cnc, precio corte mdf, precio corte acrilico" },
    mini: { texto: ["¿Cuánto", "cobras", "por m²?"], resalta: 1, insignia: "Láser, router, plasma", tema: "naranja", cierre: "Pon tus precios" },
    escenas: [
      INI("Si contestas lo mismo todo el día, cuánto por cortar esto, pon tus precios una sola vez. Te enseño cómo, con datos de ejemplo."),
      { titulo: "Abre Mis precios", voz: "En tu panel, abre mis precios. Verás tres tipos de corte: láser, router y plasma. Llena primero el que más vendes.", hacer: async (g) => { g.espera(1.5); await g.apunta(g.p.getByRole("heading", { name: "Corte láser" }).first()); g.espera(2) } },
      { titulo: "Usa la referencia", voz: "Esta columna es la referencia de HETNA por metro cuadrado. Tócala para llenar tus casillas, y luego cámbialas por tu precio real.", hacer: async (g) => { await g.clic(g.boton("Usar la referencia"), 900); g.foco(960, 480, 1.4); g.espera(2) } },
      { titulo: "Pon tu precio", voz: "Por ejemplo, tu MDF lo cobras a trescientos ochenta. Escríbelo. Lo que no cortas, déjalo en blanco.", hacer: async (g) => { await g.escribe(g.campo("Corte láser MDF"), "380", 600); g.espera(1.5) } },
      { titulo: "Pedido mínimo", voz: "Pon tu pedido mínimo. Así no pierdes por prender la máquina para una sola piecita.", hacer: async (g) => { g.lejos(); await g.escribe(g.campo("Pedido mínimo $"), "150", 600); g.espera(1.5) } },
      { titulo: "Descuento por cantidad", voz: "Si quieres, agrega descuento por cantidad. Desde cincuenta piezas, diez por ciento menos.", hacer: async (g) => { await g.escribe(g.p.getByPlaceholder("Ej. 10").first(), "50", 200); await g.escribe(g.p.getByPlaceholder("Ej. 5").first(), "10", 500); g.espera(1) } },
      { titulo: "Así lo ve el cliente", voz: "Aquí ves el estimado como lo verá tu cliente. Cambia la cantidad y compara. Es orientativo: el precio formal lo das en tu propuesta.", hacer: async (g) => { await g.ver(g.p.getByRole("heading", { name: "Así lo ve el cliente" }), 200); const s = g.p.locator("select").last(); await g.elige(s, "50", 900); await g.heroe([800, 170, 760, 400]); g.espera(2) } },
      { titulo: "Guarda", voz: "Guarda, y listo. Cuando suba el costo de tu material, regresa y cámbialo.", hacer: async (g) => { await g.clic(g.boton("Guardar mis precios"), 1200); g.espera(1.5) } },
      FIN("Entra a tu panel en hetnacnc.com y pon tus precios hoy. Suscríbete para el siguiente tutorial."),
    ],
  },

  "panel-publicar": {
    ruta: "publicar", base, datos, tour,
    video: { titulo: "Cómo PUBLICAR un producto en HETNA CNC y venderlo a todo México", para: "Talleres con piezas, letreros o herramienta para vender", etiquetas: "vender productos cnc, publicar producto hetna, vender letreros en linea, vender llaveros mdf, tienda en linea taller" },
    mini: { texto: ["Vende lo", "que haces"], resalta: 0, insignia: "Publicar es gratis", tema: "marino", cierre: "Publica tu producto" },
    escenas: [
      INI("Eso que haces en tu taller lo puedes vender en línea. Publicamos un producto completo, con datos de ejemplo."),
      { titulo: "Sube las fotos", voz: "En tu panel, abre publicar producto. Sube fotos claras y con fondo blanco. La primera es la principal.", hacer: async (g) => { g.espera(1); await g.apunta(g.p.getByText("Agregar fotos").first()); await g.sube(`${process.env.EJEMPLOS}/producto.png`, 1800); g.espera(1.5) } },
      { titulo: "Escribe el título", voz: "Escribe el título como lo buscaría un cliente: qué es, de qué material y qué medida.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 700); await g.escribe(g.p.getByPlaceholder(/Spindle/), "Reloj de MDF 30 cm con números romanos", 500) } },
      { titulo: "Elige la categoría", voz: "La página te sugiere la categoría. Si no es la correcta, búscala.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 800); await g.clic(g.boton(/› Relojes/), 800); g.espera(1.5) } },
      { titulo: "Precio y piezas", voz: "Pon tu precio y cuántas piezas tienes. Recuerda incluir la comisión en tus cuentas.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 800); await g.escribe(g.p.getByPlaceholder("Ej. 349"), "450", 300); await g.escribe(casilla(g, "Piezas disponibles"), "10", 500) } },
      { titulo: "Mide el paquete", voz: "Para el envío, elige el tamaño del paquete ya empacado. Mídelo bien, porque con eso se calcula lo que paga el cliente.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 800); await g.clic(g.boton(/^Caja mediana/), 900); g.espera(1.5) } },
      { titulo: "Describe y personaliza", voz: "Describe el material, las medidas y qué incluye. Después, si lleva nombre o logo del cliente, actívalo en personalización.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 800); await g.clic(g.boton("Usar plantilla"), 900); g.espera(1); await g.clic(g.boton("Siguiente →"), 900); g.espera(1.5) } },
      { titulo: "Revisa y publica", voz: "Al final ves cómo va a quedar. Si algo está mal, cámbialo. Si está bien, toca publicar ahora.", hacer: async (g) => { await g.clic(g.boton("Siguiente →"), 1000); await g.heroe([560, 240, 700, 330]); await g.apunta(g.boton("Publicar ahora")); g.espera(2.5) } },
      FIN("Publica tu primer producto en hetnacnc.com. Publicar es gratis: sólo se cobra comisión cuando vendes."),
    ],
  },

  "panel-saldo": {
    ruta: "saldo", base, datos, tour,
    video: { titulo: "¿Cuándo me PAGAN? Entiende tu saldo, la comisión y tus ventas en HETNA CNC", para: "Talleres que ya venden o quieren saber cómo se cobra", etiquetas: "cuando pagan hetna, comision marketplace, saldo taller, vender en linea mexico, cobrar ventas en linea" },
    mini: { texto: ["¿Cuándo", "me pagan?"], resalta: 1, insignia: "Tu saldo claro", tema: "amarillo", cierre: "Revisa tu saldo" },
    escenas: [
      INI("Vendiste. ¿Cuánto te toca, y cuándo te lo pagan? Te lo explico en la pantalla, con números de ejemplo."),
      { titulo: "Los tres montos", voz: "En tu panel, abre mi saldo. Pendiente es lo que ya vendiste y falta entregar. Disponible ya se liberó. Y ya pagado es lo que te transfirieron.", hacer: async (g) => { await g.heroe([440, 220, 940, 160]); await g.apunta(g.p.getByText(/pendiente de entrega/i).first()); g.espera(1.6); await g.apunta(g.p.getByText(/^disponible$/i).first()); g.espera(1); await g.apunta(g.p.getByText(/^ya pagado$/i).first()); g.espera(1.6) } },
      { titulo: "Cuándo se libera", voz: "Un producto físico se libera cuando el cliente da el visto bueno, o solo, unos días después de entregado. Si hay un problema, ese pago se detiene mientras se revisa.", hacer: async (g) => { g.foco(920, 150, 1.4); g.espera(3) } },
      { titulo: "Lee cada venta", voz: "Abajo está cada venta. Ves el precio, la comisión de HETNA, el cargo del cobro en línea, y lo que te toca.", hacer: async (g) => { g.foco(920, 540, 1.35); await g.apunta(g.p.getByText("Comisión", { exact: true }).first()); g.espera(1.3); await g.apunta(g.p.getByText("Te toca", { exact: true }).first()); g.espera(1.6) } },
      { titulo: "Haz bien tu precio", voz: "Usa esa columna para poner tus precios. Si quieres que te lleguen mil pesos, suma antes la comisión y el cargo del cobro.", hacer: async (g) => { g.lejos(); await g.apunta(g.p.getByRole("cell", { name: /1,134\.64/ }).or(g.p.getByText(/1,134\.64/).last()).first()); g.espera(3) } },
      FIN("Revisa las tarifas completas en hetnacnc.com, y deja tu duda en los comentarios."),
    ],
  },
}
