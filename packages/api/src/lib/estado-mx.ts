// ¿En qué estado de México está un taller? A partir de lo que capturó en la app
// del Cotizador, sin preguntarle nada:
//   1. Código postal (el fiscal o el "C.P." de su domicilio): es lo más seguro,
//      los dos primeros dígitos dicen el estado.
//   2. El nombre del estado (o su abreviatura) escrito en el domicilio o ciudad.
//   3. La lada del teléfono (sólo las de capitales y ciudades grandes).
// Los nombres son los mismos que usa la tienda en trabajo.estado_mx.
export const ESTADOS_MX = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla",
  "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas",
  "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
] as const

const sinAcentos = (t: string) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** "Nuevo Leon", "nuevo león" -> "Nuevo León". null si no es un estado. */
export function normalizarEstado(v: unknown): string | null {
  const t = sinAcentos(String(v || "")).trim()
  if (!t) return null
  return ESTADOS_MX.find((e) => sinAcentos(e) === t) || null
}

/** Opción del registro y del panel para quien no está en México (no sale en el mapa por estado). */
export const FUERA_DE_MEXICO = "Fuera de México"

/**
 * Ciudad y estado del registro de talleres (/store/talleres-registro): obligatorios.
 * El proveedor de otro país (/sell-in-mexico) no tiene estado de México: sólo se le
 * guarda su ciudad y país como los escribió.
 */
export function ubicacionRegistro(b: Record<string, unknown>): { ciudad: string; estado_mx: string } | { error: string } {
  const ciudad = String(b.ciudad ?? "").trim().slice(0, 120)
  if (Array.isArray(b.servicios) && b.servicios.includes("proveedor_extranjero")) {
    return { ciudad, estado_mx: String(b.estado_mx ?? "").trim().slice(0, 60) }
  }
  const estado = b.estado_mx === FUERA_DE_MEXICO ? FUERA_DE_MEXICO : normalizarEstado(b.estado_mx)
  if (!ciudad || !estado) return { error: "Escribe la ciudad y elige el estado donde está tu taller o negocio." }
  return { ciudad, estado_mx: estado }
}

// Rangos de los dos primeros dígitos del código postal (SEPOMEX)
const CP: [number, number, string][] = [
  [1, 16, "Ciudad de México"], [20, 20, "Aguascalientes"], [21, 22, "Baja California"], [23, 23, "Baja California Sur"],
  [24, 24, "Campeche"], [25, 27, "Coahuila"], [28, 28, "Colima"], [29, 30, "Chiapas"], [31, 33, "Chihuahua"],
  [34, 35, "Durango"], [36, 38, "Guanajuato"], [39, 41, "Guerrero"], [42, 43, "Hidalgo"], [44, 49, "Jalisco"],
  [50, 57, "Estado de México"], [58, 61, "Michoacán"], [62, 62, "Morelos"], [63, 63, "Nayarit"], [64, 67, "Nuevo León"],
  [68, 71, "Oaxaca"], [72, 75, "Puebla"], [76, 76, "Querétaro"], [77, 77, "Quintana Roo"], [78, 79, "San Luis Potosí"],
  [80, 82, "Sinaloa"], [83, 85, "Sonora"], [86, 86, "Tabasco"], [87, 89, "Tamaulipas"], [90, 90, "Tlaxcala"],
  [91, 96, "Veracruz"], [97, 97, "Yucatán"], [98, 99, "Zacatecas"],
]

export function estadoPorCp(cp: unknown): string | null {
  const t = String(cp ?? "").replace(/\D/g, "")
  if (t.length !== 5) return null
  const p = Number(t.slice(0, 2))
  return CP.find(([a, b]) => p >= a && p <= b)?.[2] || null
}

/** El "C.P. 90300" (o "CP 90300") escrito en un domicilio. */
export function cpEnTexto(texto: unknown): string | null {
  const m = String(texto || "").match(/\bc\.?\s?p\.?\s*:?\s*(\d{5})\b/i)
  return m ? m[1] : null
}

// Nombres y abreviaturas. Se dejan fuera las que chocan con palabras comunes
// de un domicilio ("Col." de colonia, "Ver", "Son", "Sin", "Mor", "Tab").
// "México" solo no cuenta: puede ser el país, la ciudad o el estado.
const ALIAS: [string, string][] = [
  ...ESTADOS_MX.filter((e) => e !== "Ciudad de México" && e !== "Estado de México").map((e) => [sinAcentos(e), e] as [string, string]),
  ["ciudad de mexico", "Ciudad de México"], ["cdmx", "Ciudad de México"], ["cd. de mexico", "Ciudad de México"], ["cd de mexico", "Ciudad de México"], ["distrito federal", "Ciudad de México"],
  ["estado de mexico", "Estado de México"], ["edo. de mexico", "Estado de México"], ["edo de mexico", "Estado de México"], ["edo. mex", "Estado de México"], ["edo mex", "Estado de México"], ["edomex", "Estado de México"], ["mexico, mex", "Estado de México"],
  ["coahuila de zaragoza", "Coahuila"], ["veracruz de ignacio de la llave", "Veracruz"], ["michoacan de ocampo", "Michoacán"],
  ["n.l.", "Nuevo León"], ["nl", "Nuevo León"], ["monterrey", "Nuevo León"],
  ["guadalajara", "Jalisco"], ["jal", "Jalisco"],
  ["tlax", "Tlaxcala"], ["pue", "Puebla"], ["qro", "Querétaro"], ["gto", "Guanajuato"], ["mich", "Michoacán"],
  ["oax", "Oaxaca"], ["chis", "Chiapas"], ["yuc", "Yucatán"], ["merida", "Yucatán"], ["q. roo", "Quintana Roo"], ["qroo", "Quintana Roo"], ["cancun", "Quintana Roo"],
  ["s.l.p.", "San Luis Potosí"], ["slp", "San Luis Potosí"], ["ags", "Aguascalientes"], ["coah", "Coahuila"], ["saltillo", "Coahuila"], ["torreon", "Coahuila"],
  ["chih", "Chihuahua"], ["cd. juarez", "Chihuahua"], ["ciudad juarez", "Chihuahua"], ["tamps", "Tamaulipas"], ["zac", "Zacatecas"], ["nay", "Nayarit"], ["hgo", "Hidalgo"], ["pachuca", "Hidalgo"],
  ["dgo", "Durango"], ["b.c.s.", "Baja California Sur"], ["bcs", "Baja California Sur"], ["tijuana", "Baja California"], ["mexicali", "Baja California"], ["b.c.", "Baja California"],
  ["hermosillo", "Sonora"], ["culiacan", "Sinaloa"], ["mazatlan", "Sinaloa"], ["toluca", "Estado de México"], ["cuernavaca", "Morelos"], ["villahermosa", "Tabasco"], ["xalapa", "Veracruz"],
]
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const PATRONES = ALIAS.map(([a, e]) => ({ re: new RegExp(`(^|[^a-z0-9])${escRe(a)}(?=$|[^a-z0-9])`, "g"), estado: e, largo: a.length }))

/** El estado escrito en un texto libre. Si hay varios, gana el que termina más al final
 *  (el domicilio termina en el estado); a igual final, el más largo
 *  ("Baja California Sur" y no "Baja California"). */
export function estadoEnTexto(texto: unknown): string | null {
  const t = sinAcentos(String(texto || ""))
  if (!t.trim()) return null
  let mejor: { fin: number; largo: number; estado: string } | null = null
  for (const p of PATRONES) {
    p.re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = p.re.exec(t))) {
      const fin = m.index + m[1].length + p.largo
      if (!mejor || fin > mejor.fin || (fin === mejor.fin && p.largo > mejor.largo)) mejor = { fin, largo: p.largo, estado: p.estado }
    }
  }
  return mejor?.estado || null
}

// Ladas de capitales y ciudades grandes (aproximado: una lada puede cruzar la línea estatal)
const LADA2: Record<string, string> = { "55": "Ciudad de México", "56": "Ciudad de México", "33": "Jalisco", "81": "Nuevo León" }
const LADA3: Record<string, string> = {
  "222": "Puebla", "221": "Puebla", "246": "Tlaxcala", "241": "Tlaxcala", "442": "Querétaro", "446": "Querétaro",
  "477": "Guanajuato", "473": "Guanajuato", "461": "Guanajuato", "462": "Guanajuato", "449": "Aguascalientes", "444": "San Luis Potosí",
  "614": "Chihuahua", "656": "Chihuahua", "664": "Baja California", "686": "Baja California", "646": "Baja California",
  "612": "Baja California Sur", "624": "Baja California Sur", "662": "Sonora", "644": "Sonora", "631": "Sonora",
  "667": "Sinaloa", "669": "Sinaloa", "668": "Sinaloa", "618": "Durango", "844": "Coahuila", "871": "Coahuila", "866": "Coahuila",
  "834": "Tamaulipas", "899": "Tamaulipas", "833": "Tamaulipas", "867": "Tamaulipas", "868": "Tamaulipas",
  "492": "Zacatecas", "311": "Nayarit", "312": "Colima", "314": "Colima", "443": "Michoacán", "452": "Michoacán", "351": "Michoacán",
  "722": "Estado de México", "728": "Estado de México", "777": "Morelos", "771": "Hidalgo", "775": "Hidalgo",
  "228": "Veracruz", "229": "Veracruz", "921": "Veracruz", "271": "Veracruz", "272": "Veracruz", "782": "Veracruz",
  "747": "Guerrero", "744": "Guerrero", "951": "Oaxaca", "961": "Chiapas", "962": "Chiapas", "993": "Tabasco",
  "981": "Campeche", "938": "Campeche", "999": "Yucatán", "998": "Quintana Roo", "983": "Quintana Roo", "984": "Quintana Roo",
}

export function estadoPorLada(telefono: unknown): string | null {
  let d = String(telefono || "").replace(/\D/g, "")
  if (d.length === 13 && d.startsWith("521")) d = d.slice(3)
  else if (d.length === 12 && d.startsWith("52")) d = d.slice(2)
  if (d.length !== 10) return null
  return LADA2[d.slice(0, 2)] || LADA3[d.slice(0, 3)] || null
}

export type DatosUbicacion = { cpFiscal?: unknown; direccion?: unknown; ciudad?: unknown; telefonos?: unknown[] }

/** El estado más confiable que se pueda sacar de lo que capturó el taller. */
export function estadoDeTaller(d: DatosUbicacion): { estado: string; fuente: "cp" | "texto" | "lada" } | null {
  const porCp = estadoPorCp(d.cpFiscal) || estadoPorCp(cpEnTexto(d.direccion))
  if (porCp) return { estado: porCp, fuente: "cp" }
  const porTexto = estadoEnTexto(d.direccion) || estadoEnTexto(d.ciudad)
  if (porTexto) return { estado: porTexto, fuente: "texto" }
  for (const t of d.telefonos || []) {
    const e = estadoPorLada(t)
    if (e) return { estado: e, fuente: "lada" }
  }
  return null
}

/** Así guarda la tienda a un cliente de Estados Unidos: «Texas, EE. UU.»
 *  (apps/storefront/src/lib/cotizador/estado-cliente.ts). */
export const SUFIJO_EUA = ", EE. UU."
export const esDeEua = (v: unknown) => String(v || "").trim().endsWith(SUFIJO_EUA)

/** Estados de México pegados a la frontera de cada estado de Estados Unidos. */
export const FRONTERA_EUA: Record<string, string[]> = {
  "Texas, EE. UU.": ["Tamaulipas", "Nuevo León", "Coahuila", "Chihuahua"],
  "New Mexico, EE. UU.": ["Chihuahua", "Sonora"],
  "Arizona, EE. UU.": ["Sonora", "Baja California"],
  "California, EE. UU.": ["Baja California"],
}

/** Estados con frontera (para buscar taller cerca cuando en el del cliente nadie cotiza). */
export const VECINOS_MX: Record<string, string[]> = {
  "Aguascalientes": ["Jalisco", "Zacatecas"],
  "Baja California": ["Baja California Sur", "Sonora"],
  "Baja California Sur": ["Baja California"],
  "Campeche": ["Yucatán", "Quintana Roo", "Tabasco"],
  "Chiapas": ["Tabasco", "Veracruz", "Oaxaca"],
  "Chihuahua": ["Sonora", "Sinaloa", "Durango", "Coahuila"],
  "Ciudad de México": ["Estado de México", "Morelos"],
  "Coahuila": ["Chihuahua", "Durango", "Zacatecas", "San Luis Potosí", "Nuevo León"],
  "Colima": ["Jalisco", "Michoacán"],
  "Durango": ["Chihuahua", "Coahuila", "Zacatecas", "Nayarit", "Sinaloa", "Jalisco"],
  "Estado de México": ["Ciudad de México", "Hidalgo", "Querétaro", "Michoacán", "Guerrero", "Morelos", "Tlaxcala", "Puebla"],
  "Guanajuato": ["Jalisco", "Zacatecas", "San Luis Potosí", "Querétaro", "Michoacán"],
  "Guerrero": ["Michoacán", "Estado de México", "Morelos", "Puebla", "Oaxaca"],
  "Hidalgo": ["San Luis Potosí", "Veracruz", "Puebla", "Tlaxcala", "Estado de México", "Querétaro"],
  "Jalisco": ["Nayarit", "Zacatecas", "Aguascalientes", "Guanajuato", "Michoacán", "Colima", "Durango", "San Luis Potosí"],
  "Michoacán": ["Colima", "Jalisco", "Guanajuato", "Querétaro", "Estado de México", "Guerrero"],
  "Morelos": ["Ciudad de México", "Estado de México", "Puebla", "Guerrero"],
  "Nayarit": ["Sinaloa", "Durango", "Zacatecas", "Jalisco"],
  "Nuevo León": ["Coahuila", "Tamaulipas", "San Luis Potosí", "Zacatecas"],
  "Oaxaca": ["Guerrero", "Puebla", "Veracruz", "Chiapas"],
  "Puebla": ["Veracruz", "Hidalgo", "Tlaxcala", "Estado de México", "Morelos", "Guerrero", "Oaxaca"],
  "Querétaro": ["Guanajuato", "San Luis Potosí", "Hidalgo", "Estado de México", "Michoacán"],
  "Quintana Roo": ["Yucatán", "Campeche"],
  "San Luis Potosí": ["Zacatecas", "Coahuila", "Nuevo León", "Tamaulipas", "Veracruz", "Hidalgo", "Querétaro", "Guanajuato", "Jalisco"],
  "Sinaloa": ["Sonora", "Chihuahua", "Durango", "Nayarit"],
  "Sonora": ["Baja California", "Chihuahua", "Sinaloa"],
  "Tabasco": ["Veracruz", "Chiapas", "Campeche"],
  "Tamaulipas": ["Nuevo León", "San Luis Potosí", "Veracruz"],
  "Tlaxcala": ["Puebla", "Hidalgo", "Estado de México"],
  "Veracruz": ["Tamaulipas", "San Luis Potosí", "Hidalgo", "Puebla", "Oaxaca", "Chiapas", "Tabasco"],
  "Yucatán": ["Campeche", "Quintana Roo"],
  "Zacatecas": ["Durango", "Coahuila", "Nuevo León", "San Luis Potosí", "Guanajuato", "Jalisco", "Aguascalientes", "Nayarit"],
}
