// Directorio de perfiles NO RECLAMADOS: empresas CNC de la hoja de prospectos
// (scripts/prospectos) que todavía no tienen cuenta en HETNA. Los arma el flujo de
// n8n «HETNA - Directorio de talleres» (scripts/prospectos/n8n/directorio) y sólo
// trae datos públicos de empresa: nombre, tipo, ciudad y servicios. Nunca correo,
// teléfono ni dirección.
//
// Reglas de confianza (no quitar):
// - Se muestran siempre como «Perfil no reclamado», separados de los talleres de HETNA.
// - Quien pide cotización desde uno de estos perfiles manda una solicitud ABIERTA a
//   la red (la reciben los talleres registrados) y además invitamos a la empresa a
//   reclamar su perfil, sin compartirle el contacto del cliente.
// - BAJA, REGISTRADO y publicar = NO no llegan aquí (lo filtra n8n).
// Si n8n no responde, todo esto desaparece de la página en silencio.

import { limpiarNombre, limpiarServicios } from "./limpiar-directorio"
import { esSlugDirectorio, slugDirectorio } from "./slug-directorio"

export type TipoDirectorio = "taller" | "proveedor" | "instructor"

export type EmpresaDirectorio = {
  slug: string
  empresa: string
  tipo: TipoDirectorio
  tamano: string
  pais: string
  /** Estado oficial de México (normalizado) o "" si no se sabe. Sale de la hoja o
   *  de lo que la empresa dice de sí misma (nombre, servicios): se muestra en su perfil. */
  estado: string
  /** Zona para el mapa y el filtro: el estado, o si no se sabe, la ciudad de la
   *  búsqueda que la encontró ("taller de maquinados CNC en Saltillo"). Aproximada:
   *  sólo cuenta empresas por estado, nunca se muestra como su dirección. */
  zona: string
  ciudad: string
  servicios: string
  segmento: string
  /** Largo del texto de servicios como venía en la hoja, antes de limpiarlo. La
   *  regla de indexar (perfilIndexable) lo usa para que quitar el encabezado de
   *  Instagram o un teléfono no saque perfiles de Google (dic 2026). */
  largoOriginal?: number
}

const URL_DIRECTORIO = process.env.HETNA_DIRECTORIO_URL || "https://n8n.hetnacnc.com/webhook/hetna-directorio"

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

type Crudo = Omit<EmpresaDirectorio, "estado" | "zona"> & { region?: string }

// Una sola lectura a la vez (24 nov 2026). Al desplegar, o cuando vencía la
// caché, cada página que necesita el directorio (las ~60 ciudades de los
// enlaces por estado, el mapa del sitio, /talleres…) lo pedía al mismo tiempo:
// n8n recibió 60+ llamadas en un segundo, Google Sheets cortó por cuota (60
// lecturas por minuto) y esas páginas se quedaban sin empresas. Ahora las
// llamadas que llegan juntas comparten la misma lectura, el resultado se
// guarda 10 minutos en memoria, y si la hoja falla se usa la última lista
// buena (y se reintenta en un minuto).
const VIGENCIA_MS = 10 * 60_000
const REINTENTO_MS = 60_000
let enCurso: { desde: number; promesa: Promise<EmpresaDirectorio[]> } | null = null
let ultimaBuena: EmpresaDirectorio[] = []

// Portales y directorios B2B que el buscador confundió con fabricantes (ExportHub…)
const PORTAL = /\b(b2b|marketplace|trade portal|directory|directorio|buyers? and suppliers|online platform)\b|exporthub|tradekey|globalsources|ec21|dhgate|aliexpress|tradeindia/i
const esPortal = (e: { empresa: string; slug: string; servicios?: string }) => PORTAL.test(`${e.empresa} ${e.slug} ${e.servicios || ""}`)

function leerTodo(): Promise<EmpresaDirectorio[]> {
  const ahora = Date.now()
  if (enCurso && ahora - enCurso.desde < VIGENCIA_MS) return enCurso.promesa
  const actual = {
    desde: ahora,
    promesa: leerHoja().then((lista) => {
      if (lista.length) {
        ultimaBuena = lista
        return lista
      }
      // Falló o vino vacía: se vuelve a intentar en un minuto, no en diez
      actual.desde = Date.now() - VIGENCIA_MS + REINTENTO_MS
      return ultimaBuena
    }),
  }
  enCurso = actual
  return actual.promesa
}

async function leerHoja(): Promise<EmpresaDirectorio[]> {
  try {
    const res = await fetch(URL_DIRECTORIO, {
      // Cloudflare rechaza clientes sin navegador conocido
      headers: { "User-Agent": "Mozilla/5.0 (compatible; HETNA-Tienda/1.0)", Accept: "application/json" },
      next: { revalidate: 3600, tags: ["directorio-talleres"] },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return []
    const { empresas = [] } = (await res.json()) as { empresas?: Crudo[] }
    return empresas
      .filter((e) => e && e.slug && e.empresa && !esPortal(e))
      // El slug se vuelve a normalizar aquí (lib/hetna/slug-directorio.ts) por si el
      // flujo de n8n trae la regla vieja: una liga de Facebook dejaba diagonales en
      // el slug y la página respondía 404. La regla es idempotente.
      .map(({ region, slug, ...e }) => ({ ...e, region, slug: slugDirectorio(slug) }))
      .filter((e) => esSlugDirectorio(e.slug))
      .map(({ region, ...e }) => {
        // Si la hoja no trae estado ni una ciudad conocida, se busca en el nombre y
        // los servicios ("Corte láser CDMX", "Maquinados en Saltillo").
        const estado = estadoMx(region, e.ciudad) || estadoEnTexto(e.empresa, e.servicios)
        return { ...e, estado, zona: estado || estadoEnTexto(e.segmento) }
      })
      // Después del estado (que puede salir de «Nombre, Monterrey.» o de la ficha de
      // Facebook): sin HTML, sin el encabezado de Instagram/Facebook y sin teléfonos
      // ni correos (lib/hetna/limpiar-directorio.ts). Un nombre roto («#ERROR!»)
      // se arma del dominio.
      .map((e) => ({
        ...e,
        empresa: limpiarNombre(e.empresa) || nombreVisible({ empresa: "", slug: e.slug }),
        servicios: limpiarServicios(e.servicios),
        largoOriginal: String(e.servicios || "").trim().length,
      }))
  } catch {
    return []
  }
}

// La hoja a veces trae como mexicana una empresa que dice en su nombre otra ciudad
// («… Cúcuta» salía en Zapopan). Sólo ciudades sin homónima en México.
const CIUDAD_FUERA = /\b(cucuta|bogota|bucaramanga|barranquilla)\b/

/** Sólo México: la tienda, el formulario de cotización y los envíos son de México. */
export async function directorioMexico(): Promise<EmpresaDirectorio[]> {
  return (await leerTodo()).filter((e) => sinAcentos(e.pais) === "mexico" && !CIUDAD_FUERA.test(sinAcentos(e.empresa)))
}

/** Empresas de otro país (páginas /latinoamerica/<país>). `nombres`: cómo puede venir
 *  escrito el país en la hoja ("Perú", "Peru"). Lo que el buscador agrega a la hoja
 *  aparece solo: se lee en vivo con caché de 1 hora. */
/** Para comparar nombres de país escritos distinto ("Perú" / "Peru"). */
export const mismoPais = (a: string, b: string) => sinAcentos(a) === sinAcentos(b)

export async function directorioPais(...nombres: string[]): Promise<EmpresaDirectorio[]> {
  const buscados = new Set(nombres.map(sinAcentos))
  return (await leerTodo())
    .filter((e) => buscados.has(sinAcentos(e.pais)))
    .sort((a, b) => (a.ciudad || "zzz").localeCompare(b.ciudad || "zzz") || a.empresa.localeCompare(b.empresa))
}

/** Todas las empresas del buscador, de todos los países, agrupadas por país (el de
 *  más empresas primero). Para los contadores y el mapa. */
export async function directorioPorPais(): Promise<{ pais: string; empresas: EmpresaDirectorio[] }[]> {
  const g = new Map<string, EmpresaDirectorio[]>()
  for (const e of await leerTodo()) {
    const pais = (e.pais || "").trim() || "Sin país"
    g.set(pais, [...(g.get(pais) || []), e])
  }
  return [...g.entries()]
    .map(([pais, empresas]) => ({
      pais,
      empresas: empresas.sort((a, b) => (a.ciudad || "zzz").localeCompare(b.ciudad || "zzz") || a.empresa.localeCompare(b.empresa)),
    }))
    .sort((a, b) => b.empresas.length - a.empresas.length || a.pais.localeCompare(b.pais))
}

/** Para el mapa: cuántas empresas hay en cada país fuera de México (nunca nombres). */
export type EmpresasPorPais = { pais: string; total: number; ruta?: string }[]
export async function contarPorPais(): Promise<EmpresasPorPais> {
  return (await directorioPorPais())
    .filter((g) => !mismoPais(g.pais, "México") && g.pais !== "Sin país")
    .map((g) => ({ pais: g.pais, total: g.empresas.length }))
}

/** Proveedores de importación: fabricantes y distribuidores de países que no tienen
 *  página propia en HETNA (China, Taiwán, Turquía, Brasil…), agrupados por país.
 *  `conPagina`: países que ya tienen su página (/latinoamerica/<país>, /espana…). */
export async function proveedoresImportacion(conPagina: string[]): Promise<{ pais: string; empresas: EmpresaDirectorio[] }[]> {
  const fuera = new Set(["mexico", ...conPagina.map(sinAcentos)])
  return (await directorioPorPais())
    .filter((g) => !fuera.has(sinAcentos(g.pais)) && g.pais !== "Sin país")
    .map((g) => ({ pais: g.pais, empresas: g.empresas.filter((e) => e.tipo === "proveedor") }))
    .filter((g) => g.empresas.length > 0)
}

/** Cualquier país: para «Quitar este perfil», que también sale en las páginas de Latinoamérica. */
export async function empresaCualquierPais(slug: string): Promise<EmpresaDirectorio | null> {
  const s = slugDirectorio(slug)
  return (await leerTodo()).find((e) => e.slug === s) || null
}

// Nombres que en realidad son el título de la página de inicio de su sitio
const GENERICO = /^(inicio|home|p[aá]gina principal|bienvenid[oa]s?|index|principal|welcome|instagram|facebook)$/i

/**
 * Nombre para mostrar y para el título de Google: sin el "Inicio" que traen algunos
 * sitios, sin el texto de relleno tras "|" o " - " y de 60 caracteres como máximo.
 * Si sólo queda algo genérico, se arma con el dominio del slug ("imprime3d-mx" → "Imprime3d").
 */
export function nombreVisible(e: Pick<EmpresaDirectorio, "empresa" | "slug">): string {
  const partes = String(e.empresa || "").split(/\s+[|·–—-]\s+|\s*\|\s*/).map((x) => x.trim()).filter(Boolean)
  const util = partes.find((x) => !GENERICO.test(x)) || ""
  let nombre = util
  if (!nombre) {
    const base = String(e.slug || "").replace(/^(facebook-com-|fb-|ig-|www-)/, "").replace(/-(com|mx|net|org)(-mx)?$/, "").replace(/-/g, " ")
    nombre = base.replace(/\b\w/g, (c) => c.toUpperCase())
  }
  return nombre.length <= 60 ? nombre : nombre.slice(0, 60).replace(/\s+\S*$/, "")
}

/**
 * Algunas empresas están dos veces (4atools.com y 4atools.mx; facebook.com/x y fb/x).
 * La página canónica es la del primer slug (en orden alfabético) con el mismo nombre y ciudad,
 * para que Google no las vea como contenido duplicado.
 */
export async function slugCanonico(e: EmpresaDirectorio): Promise<string> {
  const clave = (x: EmpresaDirectorio) => `${sinAcentos(nombreVisible(x))}|${sinAcentos(x.ciudad || "")}`
  const k = clave(e)
  const iguales = (await directorioMexico()).filter((x) => clave(x) === k).map((x) => x.slug).sort()
  return iguales[0] || e.slug
}

export async function empresaPorSlug(slug: string): Promise<EmpresaDirectorio | null> {
  const s = slugDirectorio(slug)
  return (await directorioMexico()).find((e) => e.slug === s) || null
}

/** Para el mapa: cuántas empresas por estado y municipio (nunca nombres). */
export type PorUnirse = Record<string, { total: number; municipios: [string, number][] }>

export function contarPorEstado(empresas: EmpresaDirectorio[]): PorUnirse {
  const m = new Map<string, Map<string, number>>()
  for (const e of empresas) {
    if (!e.zona) continue
    const mun = e.ciudad || "Otros municipios"
    const porMun = m.get(e.zona) ?? new Map<string, number>()
    porMun.set(mun, (porMun.get(mun) ?? 0) + 1)
    m.set(e.zona, porMun)
  }
  const salida: PorUnirse = {}
  for (const [estado, porMun] of m) {
    const municipios = [...porMun.entries()].sort((a, b) => b[1] - a[1])
    salida[estado] = { total: municipios.reduce((a, [, n]) => a + n, 0), municipios }
  }
  return salida
}

export const NOMBRE_TIPO: Record<TipoDirectorio, string> = {
  taller: "Taller / servicios CNC",
  proveedor: "Proveedor de máquinas y herramientas",
  instructor: "Capacitación CNC",
}
