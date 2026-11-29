// Catálogo de maquinaria CNC: lectura de la API (/store/maquinas…) y formato de valores.
// La definición de campos vive en el backend (packages/api/src/lib/maquinas/catalogo.ts)
// y llega con cada respuesta, así que aquí no se repite.

const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const PK = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export type TipoCampo = "texto" | "numero" | "opcion" | "multi" | "si_no"
export type Campo = { clave: string; nombre: string; tipo: TipoCampo; unidad?: string; opciones?: string[]; obligatorio?: boolean; filtro?: boolean; mejor?: "mayor" | "menor"; ayuda?: string }
export type Ficha = Record<string, string | number | boolean | string[] | null | undefined>

export type ResumenMaquina = {
  id: string
  handle: string
  titulo: string
  categoria: string
  ficha: Ficha
  etiquetas: string[]
  fabricado_mexico: boolean
  thumbnail: string | null
  precio: number | null
  vendedores: number
  entrega_min: number | null
  ciudades: string[]
}

export type OfertaMaquina = {
  id: string
  variant_id: string
  vendedor: { id: string; nombre: string; handle: string | null }
  precio: number | null
  datos: Ficha
  dias_entrega: number | null
}

export type Maquina = Omit<ResumenMaquina, "vendedores" | "entrega_min" | "ciudades" | "thumbnail"> & {
  descripcion: string
  imagenes: string[]
  thumbnail: string | null
  ofertas: OfertaMaquina[]
  creado: string
}

export type CategoriaMaquina = { slug: string; nombre: string; singular?: string; descripcion: string; subtipos?: string[]; total?: number; desde?: number | null }

export type Faceta =
  | { clave: string; nombre: string; tipo: "valores"; valores: { valor: string; total: number }[] }
  | { clave: string; nombre: string; tipo: "rango"; unidad?: string; min: number; max: number }

async function get<T>(ruta: string): Promise<T | null> {
  try {
    const r = await fetch(`${BACKEND}${ruta}`, { headers: { "x-publishable-api-key": PK }, next: { revalidate: 60, tags: ["maquinas"] } })
    if (!r.ok) return null
    return (await r.json()) as T
  } catch {
    return null
  }
}

export const inicioMaquinas = () =>
  get<{ total: number; usadas: number; categorias: CategoriaMaquina[]; recientes: ResumenMaquina[] }>("/store/maquinas")

export function categoriaMaquinas(slug: string, filtros: Record<string, string | string[] | undefined> = {}) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) {
    if (v === undefined || v === "") continue
    qs.set(k, Array.isArray(v) ? v.join("|") : v)
  }
  const s = qs.toString()
  return get<{ categoria: CategoriaMaquina; campos: Campo[]; campos_oferta: Campo[]; total: number; facetas: Faceta[]; maquinas: ResumenMaquina[] }>(
    `/store/maquinas/categoria/${encodeURIComponent(slug)}${s ? `?${s}` : ""}`
  )
}

export type Comunidad = {
  preguntas: { id: string; nombre: string; pregunta: string; respuesta: string; respondio_nombre: string; respondida_en: string }[]
  opiniones: { id: string; taller: string; estrellas: number; texto: string; verificado: boolean; created_at: string }[]
  calificacion: { promedio: number; total: number } | null
}

export const modeloMaquina = (handle: string) =>
  get<{ maquina: Maquina; categoria: CategoriaMaquina; campos: Campo[]; campos_oferta: Campo[]; parecidas: ResumenMaquina[]; comunidad?: Comunidad }>(
    `/store/maquinas/modelo/${encodeURIComponent(handle)}`
  )

export const compararMaquinas = (handles: string[]) =>
  get<{ categoria?: CategoriaMaquina; campos: Campo[]; campos_oferta: Campo[]; maquinas: Maquina[]; descartadas?: number }>(
    `/store/maquinas/comparar?handles=${encodeURIComponent(handles.join(","))}`
  )

// ── Formato ──────────────────────────────────────────────────────────────────────
export const pesos = (n: number | null | undefined) =>
  n == null ? "Por cotizar" : `$${Math.round(n).toLocaleString("es-MX")}`

const vacio = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0)

export function mostrarValor(c: Campo, v: Ficha[string]): string {
  if (vacio(v)) return "—"
  if (c.tipo === "si_no") return v ? "Sí" : "No"
  if (Array.isArray(v)) return v.join(", ")
  if (c.tipo === "numero") {
    const num = Number(v)
    const txt = num.toLocaleString("es-MX", { maximumFractionDigits: 2 })
    return c.unidad ? `${txt} ${c.unidad}` : txt
  }
  return String(v)
}

export const areaTexto = (f: Ficha) =>
  f.area_x && f.area_y ? `${Number(f.area_x).toLocaleString("es-MX")} × ${Number(f.area_y).toLocaleString("es-MX")} mm` : null

/** Los 3 datos que se ven en la tarjeta: potencia/husillo/amperaje, área y subtipo. */
export function datosTarjeta(m: ResumenMaquina): string[] {
  const f = m.ficha
  const potencia =
    f.potencia_w != null ? `${f.potencia_w} W` : f.husillo_kw != null ? `Husillo ${f.husillo_kw} kW` : f.amperaje != null ? `${f.amperaje} A` : f.potencia_kw != null ? `${f.potencia_kw} kW` : null
  return [potencia, areaTexto(f), f.subtipo ? String(f.subtipo) : null, f.condicion && f.condicion !== "Nueva" ? String(f.condicion) : null].filter(Boolean) as string[]
}

export const rutaModelo = (m: { categoria: string; handle: string }) => `/maquinas/${m.categoria}/${m.handle}`

export const esquemaMaquinas = () =>
  get<{ categorias: (CategoriaMaquina & { campos: Campo[] })[]; campos_oferta: Campo[]; etiquetas: Record<string, string[]>; max_etiquetas: number; min_fotos: number }>("/store/maquinas/esquema")

export const slugEtiqueta = (e: string) =>
  e.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

/** Con menos máquinas que esto, una página por etiqueta o ciudad no se indexa (no es "página puerta"). */
export const MIN_INDEXAR = 3

/** Páginas "para <etiqueta>" y "en <ciudad>" de una categoría con cuántas máquinas tendrían. */
export function landingsDe(maquinas: ResumenMaquina[], ciudades: { slug: string; nombre: string; estado: string; alias: string[] }[]) {
  const porEtiqueta = new Map<string, number>()
  for (const m of maquinas) for (const e of m.etiquetas) if (e !== "Fabricado en México") porEtiqueta.set(e, (porEtiqueta.get(e) || 0) + 1)
  const sin = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const porCiudad = ciudades.map((c) => {
    const alias = [...new Set([c.nombre, c.estado, ...c.alias])].map(sin).filter((a) => a.length >= 4 && a !== "mexico")
    return { c, total: maquinas.filter((m) => m.ciudades.some((x) => alias.some((a) => sin(x).includes(a)))).length }
  })
  return {
    etiquetas: [...porEtiqueta.entries()].map(([etiqueta, total]) => ({ etiqueta, slug: slugEtiqueta(etiqueta), total })).sort((a, b) => b.total - a.total),
    ciudades: porCiudad.filter((x) => x.total > 0).map((x) => ({ slug: x.c.slug, nombre: x.c.nombre, total: x.total })).sort((a, b) => b.total - a.total),
  }
}
