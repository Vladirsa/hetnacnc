"use server"

// Trae la lista pública (gratis) de licitaciones de gobierno del giro CNC
// desde el backend. Mismo patrón que src/lib/envios/envio-gratis.ts.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type LicitacionGobierno = {
  id: string
  titulo: string
  descripcion: string | null
  dependencia: string | null
  monto: string | number | null
  moneda: string | null
  fecha_publicacion: string | null
  fecha_limite: string | null
  estado: string
  url_fuente: string | null
  categoria?: string | null
  entidad?: string | null
  numero_procedimiento?: string | null
  tipo_procedimiento?: string | null
  fecha_aclaraciones?: string | null
}

export type CategoriaGobierno = { clave: string; nombre: string; icono: string }
export type PaisGobierno = { clave: string; nombre: string; bandera: string; abiertas: number }
export type EntidadGobierno = { entidad: string; abiertas: number }
export type FiltrosExtra = { entidad?: string; orden?: string; cierra?: string }

export async function licitacionesDeGobierno(
  q?: string,
  categoria?: string,
  pais?: string,
  extra: FiltrosExtra = {}
): Promise<{ licitaciones: LicitacionGobierno[]; categorias: CategoriaGobierno[]; paises: PaisGobierno[]; entidades: EntidadGobierno[] }> {
  try {
    const params = new URLSearchParams()
    if (q?.trim()) params.set("q", q.trim())
    if (categoria?.trim()) params.set("categoria", categoria.trim())
    if (pais?.trim()) params.set("pais", pais.trim())
    if (extra.entidad?.trim()) params.set("entidad", extra.entidad.trim())
    if (extra.orden?.trim()) params.set("orden", extra.orden.trim())
    if (extra.cierra?.trim()) params.set("cierra", extra.cierra.trim())
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-gobierno?${params.toString()}`, {
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
      },
      next: { revalidate: 900 },
    })
    if (!res.ok) return { licitaciones: [], categorias: [], paises: [], entidades: [] }
    const j = await res.json()
    return { licitaciones: j.licitaciones || [], categorias: j.categorias || [], paises: j.paises || [], entidades: j.entidades || [] }
  } catch (e) {
    console.error("licitacionesDeGobierno:", e)
    return { licitaciones: [], categorias: [], paises: [], entidades: [] }
  }
}

export type EstadoConteo = { slug: string; nombre: string; del_giro: number; total: number }
export type OtraLicitacion = {
  id: string
  titulo: string
  dependencia: string | null
  fecha_limite: string | null
  tipo_procedimiento: string | null
  url_fuente: string | null
  numero_procedimiento: string | null
}

async function pedir(ruta: string) {
  const res = await fetch(`${MEDUSA_BACKEND_URL}${ruta}`, {
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
    },
    next: { revalidate: 1800 },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

/** Los 32 estados con cuántas licitaciones abiertas tienen. */
export async function estadosConLicitaciones(): Promise<EstadoConteo[]> {
  try {
    return (await pedir("/store/hetna-gobierno-estados"))?.estados || []
  } catch (e) {
    console.error("estadosConLicitaciones:", e)
    return []
  }
}

/** Licitaciones abiertas de un estado (null = el estado no existe). */
export async function licitacionesDeEstado(slug: string): Promise<{
  estado: { slug: string; nombre: string }
  del_giro: LicitacionGobierno[]
  otras: OtraLicitacion[]
  total_otras: number
  categorias: CategoriaGobierno[]
  estados: EstadoConteo[]
} | null> {
  try {
    return await pedir(`/store/hetna-gobierno-estados/${encodeURIComponent(slug)}`)
  } catch (e) {
    console.error("licitacionesDeEstado:", e)
    return null
  }
}
