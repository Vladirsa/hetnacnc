// Ronda 6 (dic 2026), área E: costos reales de "Mueble desde una imagen",
// compra de paquetes desde /creditos, CAM Studio en el carrusel y restos en
// español de /us (envíos, inicio).
export const EN_R6_E: Record<string, string> = {
  // Carrusel de herramientas
  "CAM Studio 2D · generador de G-code gratis": "CAM Studio 2D · free G-code generator",
  "De tu DXF a G-code listo para tu router, en el navegador": "From your DXF to router-ready G-code, in your browser",
  "Sube tu dibujo, elige la fresa y la profundidad, y descarga el G-code para tu máquina. Sin instalar nada.": "Upload your drawing, pick the bit and depth, and download the G-code for your machine. Nothing to install.",
  "Abrir CAM Studio": "Open CAM Studio",
  // Créditos y puerta de cuenta
  "Ver y editar es gratis con tu cuenta; descargar cuesta desde 1 crédito ($5 MXN)": "Viewing and editing is free with your account; downloading costs from 1 credit ($5 MXN)",
  "Leer la imagen con IA: 2 créditos ($10 MXN), se regresan si no sirve. Ver y editar en 3D es gratis con tu cuenta; bajar los archivos: 1 crédito ($5 MXN) por cada 40 piezas, máximo 8": "Reading the image with AI: 2 credits ($10 MXN), refunded if it doesn't work. Viewing and editing in 3D is free with your account; downloading the files: 1 credit ($5 MXN) per 40 parts, max 8",
  "La cuenta es gratis y guardas tus diseños.": "The account is free and you keep your designs.",
  "Los créditos se compran en paquetes desde $25 MXN.": "Credits are sold in packs from $25 MXN.",
  "Cuánto cuesta un crédito HETNA, los paquetes y qué herramientas los usan.": "How much a HETNA credit costs, the packs, and which tools use them.",
  "Diseñador de muebles": "Furniture designer",
  "Mueble desde una imagen": "Furniture from an image",
  "Comprar este paquete": "Buy this pack",
  "Comprar créditos": "Buy credits",
  "Para comprar necesitas tu cuenta gratis.": "To buy you need your free account.",
  // Envíos
  "Ej. 64000": "E.g. 64000",
  "Elige la colonia…": "Choose the neighborhood…",
  "Colonia": "Neighborhood",
  "Buscando colonias…": "Looking up neighborhoods…",
  "Revisa los códigos postales de origen y destino.": "Check the origin and destination ZIP codes.",
  "Con recolección": "With pickup",
  "día hábil": "business day",
  "Según la paquetería": "Depends on the carrier",
  "Consultando paqueterías, tarda unos segundos…": "Checking carriers, this takes a few seconds…",
  "No encontramos paqueterías para esa ruta.": "We couldn't find carriers for that route.",
  "y lo cotizamos contigo.": "and we'll quote it with you.",
  "Más barato": "Cheapest",
  "Recepción": "Drop-off",
  "Entrega": "Delivery",
  "Precios con IVA incluido. Si el paquete real pesa o mide distinto, la paquetería puede cobrar la diferencia. Para solicitar necesitas iniciar sesión.": "Prices include VAT. If the actual package weighs or measures differently, the carrier may charge the difference. You need to log in to request it.",
  "Ya vendo: ir a mi panel": "I already sell: go to my dashboard",
  "Hola, tengo una duda con un envío de Envíos HETNA.": "Hi, I have a question about a HETNA shipment.",
  // Inicio
  "Marketplace CNC de México": "Mexico's CNC marketplace",
  "Diseños listos para cortar y fabricación a la medida con talleres de todo México. Máquinas, herramientas y materiales, bajo cotización.": "Ready-to-cut designs and custom fabrication with shops across Mexico. Machines, tools and materials, by quote.",
  "Envía tu archivo y te cotizamos el corte, o compra diseños listos para tu máquina láser.": "Send your file and we'll quote the cut, or buy ready-made designs for your laser machine.",
  "Láser CO2 cortando triplay": "CO2 laser cutting plywood",
  "Plasma CNC para lámina y placa de acero": "CNC plasma for steel sheet and plate",
  "Rejas, letreros, piezas y estructuras metálicas cortadas a la medida.": "Gates, signs, parts and metal structures cut to size.",
  "Impresión 3D y prototipos": "3D printing and prototypes",
  "Grabado láser de fibra en acero y aluminio": "Fiber laser engraving on steel and aluminum",
  "Láser de fibra grabando una placa de acero": "Fiber laser engraving a steel plate",
  "Ver máquinas láser": "See laser machines",
  "Fabricados y vendidos por talleres y proveedores de México": "Made and sold by shops and suppliers in Mexico",
  "Lo que más recomiendan nuestros clientes": "What our customers recommend most",
}

export const REGLAS_R6_E: [RegExp, string][] = [
  [/^Inicia sesión para comprar el paquete (.{1,40})\. Después regresas a tus créditos\.$/, "Log in to buy the ⟪$1⟫ pack. Then you'll come back to your credits."],
  [/^Ver y editar en 3D es gratis con tu cuenta; bajar los archivos cuesta 1 crédito por cada (\d+) piezas \(máximo (\d+)\)$/, "Viewing and editing in 3D is free with your account; downloading the files costs 1 credit per $1 parts (max $2)"],
  [/^Leer la imagen con IA: (\d+) créditos \(se regresan si no sirve\); bajar los archivos, igual que el diseñador de muebles$/, "Reading the image with AI: $1 credits (refunded if it doesn't work); downloading the files works like the furniture designer"],
]
