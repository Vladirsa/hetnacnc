// Trabajos reales publicados (packages/api/src/lib/casos-reales.ts): piezas
// terminadas con permiso del cliente. Nunca hay ejemplos inventados.
import { SERVICIOS_SOLICITUD } from "@/lib/trabajos/servicios"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type Caso = {
  id: string
  titulo: string
  foto_url: string
  /** ids de las fotos que subió el cliente; vacío en los que cargó HETNA */
  fotos?: string[]
  ciudad?: string | null
  material?: string | null
  tipo_trabajo?: string | null
  tiempo_entrega?: string | null
  taller?: { nombre: string; handle: string } | null
}

export async function casosReales(): Promise<Caso[]> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-casos`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 300 },
    })
    if (!r.ok) return []
    return ((await r.json()) as { casos?: Caso[] }).casos ?? []
  } catch {
    return []
  }
}

/** Fotos de un trabajo, de la portada a la última. `mini`: 480 px. */
export const fotosDe = (c: Caso, mini = false): string[] =>
  c.fotos?.length ? c.fotos.map((id) => `/api/resena-foto/trabajo/${id}${mini ? "?mini=1" : ""}`) : [c.foto_url]

const llano = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase()

export const esDeServicio = (c: Caso, servicios: string[]) => servicios.some((s) => llano(s) === llano(c.tipo_trabajo))

/** Tipos con trabajos, del que tiene más al que tiene menos. */
export function tiposDe(casos: Caso[]): { tipo: string; n: number }[] {
  const m = new Map<string, { tipo: string; n: number }>()
  for (const c of casos) {
    const k = llano(c.tipo_trabajo)
    if (k) m.set(k, { tipo: m.get(k)?.tipo || String(c.tipo_trabajo).trim(), n: (m.get(k)?.n || 0) + 1 })
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.tipo.localeCompare(b.tipo))
}

/** «Pedir algo parecido»: con el servicio puesto si es de los del formulario. */
export function ligaParecido(c: Caso): string {
  const s = SERVICIOS_SOLICITUD.find((x) => llano(x) === llano(c.tipo_trabajo))
  return s && s !== "Otro" ? `/cotizar?servicio=${encodeURIComponent(s)}` : "/cotizar"
}
