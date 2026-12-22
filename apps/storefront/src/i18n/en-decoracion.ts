// Inglés de Decoración (2D Studio): relojes de pared, marcos, lámparas por capas,
// reloj de palabras y mapa topográfico. Incluye los avisos de sus motores.
export const EN_DECORACION: Record<string, string> = {
  // Relojes
  "Reloj": "Clock",
  "Cuadrada": "Square",
  "Romanos": "Roman",
  "1 al 12": "1 to 12",
  "Marcas": "Marks",
  "Marco grabado": "Engraved border",
  "Nombre o frase al centro": "Name or phrase in the center",
  "Mecanismo": "Movement",
  "Los números calados con huecos (0, 4, 6, 8, 9) sueltan su centro: usa una letra esténcil o grabados.": "Cut-out numbers with holes (0, 4, 6, 8, 9) lose their centers: use a stencil font or engrave them.",
  "Romanos calados: revisa que la letra no tenga partes sueltas.": "Cut-out Roman numerals: check that the font has no loose parts.",
  "No se pudo cargar la letra.": "The font couldn't be loaded.",
  // Reloj de palabras
  "Margen": "Margin",
  "Bajar la tabla de LEDs (CSV)": "Download the LED table (CSV)",
  // Marcos
  "Otra": "Other",
  "Vertical": "Vertical",
  "Horizontal": "Horizontal",
  "Ochavado": "Chamfered",
  "Nombre o fecha (grabado abajo)": "Name or date (engraved at the bottom)",
  "Ej. Ana · 2026": "E.g. Ana · 2026",
  "Soporte": "Support",
  "El marco es angosto para el texto: haz el marco más ancho o el texto más corto.": "The frame is too narrow for the text: make the frame wider or the text shorter.",
  // Palabras con dos significados: se buscan con <T como="…">
  "Hojas": "Sheets",
  "Patrón¦Hojas": "Leaves",
  // Lámparas
  "Forma¦Esfera": "Sphere",
  "Cilindro": "Cylinder",
  "Costillas": "Ribs",
  "Hoja ancho": "Sheet width",
  "Hoja alto": "Sheet height",
  "Las costillas quedan muy juntas: baja su número.": "The ribs are too close together: use fewer of them.",
  // Mapa topográfico
  "Lugar": "Place",
  "Latitud": "Latitude",
  "Longitud": "Longitude",
  "Popocatépetl e Iztaccíhuatl": "Popocatépetl and Iztaccíhuatl",
  "Bajando alturas…": "Downloading elevations…",
  "Volver a cargar": "Reload",
  "Bajar STL para impresora 3D": "Download STL for 3D printing",
  "No hay alturas para ese lugar.": "There are no elevations for that place.",
  "El terreno es casi plano en esa zona: escoge un lugar con montañas o barrancas.": "The terrain is almost flat in that area: choose a place with mountains or canyons.",
  "No se pudieron bajar las alturas. Revisa tu conexión.": "The elevations couldn't be downloaded. Check your connection.",
  "El servidor de alturas tardó mucho. Intenta de nuevo.": "The elevation server took too long. Try again.",
  "Revisa la latitud, la longitud y el ancho (1 a 300 km).": "Check the latitude, longitude and width (1 to 300 km).",
  // Otras herramientas con el mismo campo de texto
  "Vacío = sólo íconos": "Empty = icons only",
}

const N = "([\\d.,-]+)"
const re = (s: string) => new RegExp("^" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/#/g, N) + "$")

export const REGLAS_DECORACION: [RegExp, string][] = [
  [re("Barreno de # mm: mide el eje roscado de tu mecanismo (los más comunes son de 7.5 y 8 mm)."), "$1 mm hole: measure the threaded shaft of your movement (the most common are 7.5 and 8 mm)."],
  [re("Manecillas: la de minutos debe medir menos de # mm para no tocar las marcas."), "Hands: the minute hand must be shorter than $1 mm so it doesn't touch the marks."],
  [re("Frente y ranura se pegan juntos; la ranura deja # mm de juego para meter vidrio y foto."), "The front and slot layers are glued together; the slot leaves $1 mm of clearance for the glass and photo."],
  [re("Hueco del socket: # mm. Mide tu socket con aro (los E27 comunes van de 28 a 40 mm)."), "Socket hole: $1 mm. Measure your socket with its ring (common E27 ones are 28 to 40 mm)."],
  [re("apretado # mm"), "tight $1 mm"],
  [re("deslizante # mm"), "sliding $1 mm"],
  [re("El anillo # queda muy delgado: baja el número de costillas o haz la lámpara más ancha."), "Ring $1 is too thin: use fewer ribs or make the lamp wider."],
  [re("1 piezas no caben en la hoja: usa una hoja más grande o una lámpara más chica."), "1 part doesn't fit on the sheet: use a larger sheet or a smaller lamp."],
  [re("# piezas no caben en la hoja: usa una hoja más grande o una lámpara más chica."), "$1 parts don't fit on the sheet: use a larger sheet or a smaller lamp."],
  [re("1 piezas no caben en la hoja: haz el mapa más chico o usa una hoja más grande."), "1 part doesn't fit on the sheet: make the map smaller or use a larger sheet."],
  [re("# piezas no caben en la hoja: haz el mapa más chico o usa una hoja más grande."), "$1 parts don't fit on the sheet: make the map smaller or use a larger sheet."],
  [re("1 capas quedan vacías: usa menos capas."), "1 layer is empty: use fewer layers."],
  [re("# capas quedan vacías: usa menos capas."), "$1 layers are empty: use fewer layers."],
  [re("# capas de # a # m · 1 hoja"), "$1 layers from $2 to $3 m · 1 sheet"],
  [re("# capas de # a # m · # hojas"), "$1 layers from $2 to $3 m · $4 sheets"],
  [re("Para impresora sale en una sola pieza: base de # mm y capas de # mm (la cumbre puede ir de otro color)."), "For a 3D printer it comes out as a single piece: $1 mm base and $2 mm layers (the summit can be a different color)."],
  [re("Sale de # mm: para la mayoría de las impresoras pon 250 mm o menos en «Tamaño del mapa»."), "It comes out at $1 mm: for most printers, enter 250 mm or less in “Map size”."],
]
