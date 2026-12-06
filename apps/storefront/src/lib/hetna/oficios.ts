// Artesanos y oficios (pedido de Vlado, 2 dic 2026): artesanos de menudeo,
// talladores, albañiles, herreros, carpinteros, maquinistas… Van de la mano con
// la maquinaria CNC: son clientes que necesitan cortes y diseños pero no tienen
// la máquina, y a la vez tienen productos y servicios que vender.
//
// Oficios tomados de las ramas artesanales que reconoce México (herrería y
// forja, talla y marquetería en madera, cantería, talabartería, alfarería,
// vidrio, platería) y de los oficios de construcción y taller que pidió Vlado.
//
// Para agregar un oficio o un servicio: súmalo aquí Y en la copia del panel del
// taller (apps/vendor/src/routes/perfil-taller/page.tsx). El servidor compara el
// texto literal del servicio contra el perfil de cada taller.

/** Oficios con los que el artesano se presenta en su perfil. */
export const OFICIOS = [
  "Artesanías",
  "Tallador en madera",
  "Carpintero",
  "Ebanista",
  "Herrero",
  "Forja artística",
  "Albañil",
  "Cantero",
  "Maquinista (torno y fresa)",
  "Soldador",
  "Alfarero o ceramista",
  "Talabartero (piel)",
  "Vidriero",
  "Platero u orfebre",
  "Tapicero",
  "Hojalatero",
  "Diseñador gráfico",
] as const

/** Servicios de oficio que un cliente puede pedir en una solicitud. */
export const SERVICIOS_OFICIO = [
  "Carpintería",
  "Herrería",
  "Talla en madera",
  "Albañilería",
  "Maquinado convencional (torno y fresa)",
  "Soldadura",
  "Cantería",
  "Tapicería",
  "Artesanías por encargo",
  "Diseño gráfico y vectores",
] as const

export function leerOficios(v: unknown): string[] {
  const lista: readonly string[] = OFICIOS
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && lista.includes(x)) : []
}
