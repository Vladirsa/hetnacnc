// Estados y ciudades de México: reconocer el estado que viene en un texto o en una
// ciudad. Aparte de directorio.ts (27 dic 2026) porque el navegador también lo usa y
// el directorio lee del disco, cosa que sólo existe en el servidor.

export const ESTADOS_MX = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro",
  "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
  "Yucatán", "Zacatecas",
]

export const sinAcentos = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()

// Abreviaturas y ciudades que a veces llegan en lugar del estado
const ALIAS: Record<string, string> = {
  jal: "Jalisco", cdmx: "Ciudad de México", df: "Ciudad de México", "distrito federal": "Ciudad de México",
  edomex: "Estado de México", mexico: "Estado de México", "estado de mexico": "Estado de México",
  nl: "Nuevo León", qro: "Querétaro", gto: "Guanajuato", pue: "Puebla", bc: "Baja California",
  coah: "Coahuila", chih: "Chihuahua", slp: "San Luis Potosí", ver: "Veracruz", yuc: "Yucatán",
  guadalajara: "Jalisco", zapopan: "Jalisco", tlaquepaque: "Jalisco", monterrey: "Nuevo León",
  "ciudad de mexico": "Ciudad de México",
  // Nombres largos del catálogo de códigos postales (SEPOMEX) y de la base de IP (DB-IP, en inglés)
  "coahuila de zaragoza": "Coahuila", "michoacan de ocampo": "Michoacán", "veracruz de ignacio de la llave": "Veracruz",
  "mexico city": "Ciudad de México", "state of mexico": "Estado de México", "baja california norte": "Baja California",
}

// Ciudades donde hay talleres CNC → su estado. Sirven cuando la hoja trae la
// ciudad pero no el estado, y para leer la ubicación del nombre o los servicios.
const CIUDADES: Record<string, string> = {
  saltillo: "Coahuila", torreon: "Coahuila", "ramos arizpe": "Coahuila", monclova: "Coahuila", "piedras negras": "Coahuila",
  leon: "Guanajuato", celaya: "Guanajuato", irapuato: "Guanajuato", salamanca: "Guanajuato", silao: "Guanajuato",
  apizaco: "Tlaxcala", huamantla: "Tlaxcala", calpulalpan: "Tlaxcala",
  guadalajara: "Jalisco", zapopan: "Jalisco", tlaquepaque: "Jalisco", tonala: "Jalisco", "el salto": "Jalisco",
  monterrey: "Nuevo León", apodaca: "Nuevo León", "san nicolas de los garza": "Nuevo León", escobedo: "Nuevo León",
  "santa catarina": "Nuevo León", "san pedro garza garcia": "Nuevo León", guadalupe: "Nuevo León",
  toluca: "Estado de México", naucalpan: "Estado de México", tlalnepantla: "Estado de México", ecatepec: "Estado de México",
  "cuautitlan izcalli": "Estado de México", nezahualcoyotl: "Estado de México", tultitlan: "Estado de México", lerma: "Estado de México",
  cdmx: "Ciudad de México", iztapalapa: "Ciudad de México", azcapotzalco: "Ciudad de México", "gustavo a. madero": "Ciudad de México",
  "san juan del rio": "Querétaro", "el marques": "Querétaro", corregidora: "Querétaro",
  tijuana: "Baja California", mexicali: "Baja California", ensenada: "Baja California",
  "ciudad juarez": "Chihuahua", juarez: "Chihuahua", "cd. juarez": "Chihuahua", delicias: "Chihuahua",
  hermosillo: "Sonora", "ciudad obregon": "Sonora", nogales: "Sonora",
  merida: "Yucatán", morelia: "Michoacán", uruapan: "Michoacán", cuernavaca: "Morelos",
  pachuca: "Hidalgo", tulancingo: "Hidalgo", xalapa: "Veracruz", "coatzacoalcos": "Veracruz", orizaba: "Veracruz", cordoba: "Veracruz",
  reynosa: "Tamaulipas", matamoros: "Tamaulipas", "nuevo laredo": "Tamaulipas", tampico: "Tamaulipas",
  culiacan: "Sinaloa", mazatlan: "Sinaloa", "los mochis": "Sinaloa", cancun: "Quintana Roo",
  "tuxtla gutierrez": "Chiapas", villahermosa: "Tabasco", tepic: "Nayarit", "la paz": "Baja California Sur",
  tehuacan: "Puebla", "san martin texmelucan": "Puebla", cholula: "Puebla",
}

// Para buscar dentro de un texto sólo se usan nombres que no se confunden:
// estados y ciudades de arriba, menos los que también son apellidos, calles o
// colonias ("Av. Juárez", "Maquinados Guerrero", "Grupo León").
const AMBIGUOS = new Set(["mexico", "hidalgo", "morelos", "guerrero", "juarez", "guadalupe", "leon", "cordoba", "la paz", "lerma", "corregidora", "el salto", "delicias", "matamoros", "nogales", "salamanca", "silao", "tonala", "escobedo", "el marques"])
const EN_TEXTO: [RegExp, string][] = [
  ...ESTADOS_MX.map((e) => [sinAcentos(e), e] as [string, string]),
  ...Object.entries(CIUDADES),
]
  .filter(([n]) => !AMBIGUOS.has(n))
  .sort((a, b) => b[0].length - a[0].length)
  .map(([n, e]) => [new RegExp(`(^|[^a-z])${n.replace(/[.]/g, "\\.")}([^a-z]|$)`), e])

/** Estado que se lee de un texto libre (nombre, servicios); "" si no aparece uno claro. */
export function estadoEnTexto(...textos: (string | undefined)[]): string {
  const t = sinAcentos(textos.filter(Boolean).join(" "))
  if (!t) return ""
  for (const [re, e] of EN_TEXTO) if (re.test(t)) return e
  return ""
}

export function estadoMx(region?: string, ciudad?: string): string {
  for (const v of [region, ciudad]) {
    const n = sinAcentos(String(v || ""))
    if (!n || n === "na") continue
    const oficial = ESTADOS_MX.find((e) => sinAcentos(e) === n)
    if (oficial) return oficial
    if (ALIAS[n]) return ALIAS[n]
    if (CIUDADES[n]) return CIUDADES[n]
  }
  return ""
}
