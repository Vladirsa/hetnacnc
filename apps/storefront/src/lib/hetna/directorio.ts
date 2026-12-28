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

import { guardarCopia, leerCopia } from "./copia-directorio"
import { estadoEnTexto, estadoMx, sinAcentos } from "./estados-mx"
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
    promesa: leerHoja().then(async (lista) => {
      if (lista.length) {
        ultimaBuena = lista
        await guardarCopia(lista)
        return lista
      }
      // Falló o vino vacía: se vuelve a intentar en un minuto, no en diez
      actual.desde = Date.now() - VIGENCIA_MS + REINTENTO_MS
      // Recién desplegado no hay nada en memoria: la copia del disco
      if (!ultimaBuena.length) ultimaBuena = await leerCopia<EmpresaDirectorio>()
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

/** ¿Hay lista? Sin ella no se sabe si una empresa existe: no se responde 404 ni se guarda nada vacío. */
export async function hayDirectorio(): Promise<boolean> {
  return (await leerTodo()).length > 0
}

/** Para páginas que dependen de la lista: sin ella, un error temporal hace que Google
 *  regrese y que se siga sirviendo la página guardada; un 404 la saca del buscador. Al
 *  construir la tienda no truena: un n8n caído no debe impedir publicar. */
export async function exigirDirectorio(): Promise<void> {
  if (process.env.NEXT_PHASE === "phase-production-build" || (await hayDirectorio())) return
  throw new Error("El directorio no está disponible por el momento")
}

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
