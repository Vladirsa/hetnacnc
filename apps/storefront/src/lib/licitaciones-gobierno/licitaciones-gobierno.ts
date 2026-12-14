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

export async function licitacionesDeGobierno(
  q?: string,
  categoria?: string,
  pais?: string
): Promise<{ licitaciones: LicitacionGobierno[]; categorias: CategoriaGobierno[]; paises: PaisGobierno[] }> {
  try {
    const params = new URLSearchParams()
    if (q?.trim()) params.set("q", q.trim())
    if (categoria?.trim()) params.set("categoria", categoria.trim())
    if (pais?.trim()) params.set("pais", pais.trim())
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-gobierno?${params.toString()}`, {
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
      },
      next: { revalidate: 1800 },
    })
    if (!res.ok) return { licitaciones: [], categorias: [], paises: [] }
    const j = await res.json()
    return { licitaciones: j.licitaciones || [], categorias: j.categorias || [], paises: j.paises || [] }
  } catch (e) {
    console.error("licitacionesDeGobierno:", e)
    return { licitaciones: [], categorias: [], paises: [] }
  }
}
