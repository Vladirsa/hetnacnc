// Textos de la búsqueda de la tienda (/categories?query=…) en /us.
// Prueba 3 con 20 celulares (dic 2026): Sam y Diego vieron en español el
// estado vacío, las pestañas y el aviso de la búsqueda.
export const EN_BUSQUEDA: Record<string, string> = {
  "Todo": "All",
  "Resultados para": "Results for",
  "Quitar búsqueda": "Clear search",
  "No encontramos": "We couldn't find",
  "Todavía no hay productos publicados aquí": "There are no products listed here yet",
  "Prueba con otras palabras o revisa las herramientas y la ayuda de abajo. Si es una pieza o un producto, pídelo y te lo cotizamos con talleres y proveedores de todo México.":
    "Try other words or check the tools and help below. If it's a part or a product, ask for it and we'll get it quoted by shops and suppliers across Mexico.",
  "Pídelo y te lo cotizamos con talleres y proveedores de todo México.": "Ask for it and we'll get it quoted by shops and suppliers across Mexico.",
  "Herramientas y ayuda": "Tools and help",
  "Contacto y WhatsApp": "Contact and WhatsApp",
  "Herramientas CNC": "CNC tools",
  "DXF a G-code": "DXF to G-code",
  "Preguntas frecuentes": "FAQ",
  "Envíos": "Shipping",
  "Herramienta": "Tool",
  "Servicio": "Service",
  "Ayuda": "Help",
  "Filtros": "Filters",
  "Limpiar": "Clear",
  "producto": "product",
  "productos": "products",
  "diseño": "design",
  "diseños": "designs",
  "taller": "shop",
  "talleres": "shops",
  "Rastrear mi pedido": "Track my order",
  "Factura (CFDI)": "Invoice (CFDI)",
  "Comprar créditos": "Buy credits",
  "Planes de la app para talleres": "Shop app plans",
  "Generador de cajas": "Box generator",
  "Pedir por WhatsApp": "Order via WhatsApp",
  "Escríbenos y te decimos cómo pedir tu factura": "Write to us and we will tell you how to request your invoice",
}

export const REGLAS_BUSQUEDA: [RegExp, string][] = [[/^Resultados para «(.+)»$/, "Results for «$1»"]]
