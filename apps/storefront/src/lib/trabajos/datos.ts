// Trabajos abiertos de la licitación, contra /store/trabajos-abiertos.
//
// Es público a propósito: es el tablero donde el cliente ve que hay
// movimiento y el taller ve trabajo esperando su precio. El backend ya quita
// nombre, correo, teléfono, archivo y presupuesto; aquí no llega nada privado.

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

const cabeceras = () => ({
  "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string,
})

export type TrabajoPublico = {
  folio: string
  estado: "abierta" | "asignada" | "cerrada"
  servicio: string
  material: string
  cantidad: string
  medidas: string
  fecha: string
  frecuencia: string
  ciudad: string
  estado_mx: string
  acepta_envio: string
  /** Lo que se leyó del archivo del cliente, y cuántos mandó (los archivos sólo se ven desde el panel) */
  medidas_archivo?: string
  archivos?: number
  descripcion: string
  // Licitaciones 3.0: lo que el cliente decidió mostrar
  descripcion_restringida?: boolean
  modalidad?: "publica" | "restringida"
  tipo?: "fabricacion" | "suministro"
  presupuesto?: string
  creada: string
  cierra_en: string | null
  propuestas: number
  // Preguntas de talleres que el cliente ya contestó (sólo en la ficha)
  preguntas?: { pregunta: string; respuesta: string; fecha: string | null }[]
}

// Ronda 16 (gaby): los trabajos viejos se guardaron con el proceso suelto
// («router», «laser»…) y el filtro «Corte CNC» no los encontraba. Cada servicio
// de la lista también busca sus nombres sueltos.
export const ALIAS_SERVICIO: Record<string, string[]> = {
  "Corte CNC": ["router", "Router CNC", "router cnc"],
  "Corte láser": ["laser", "láser"],
  "Corte plasma": ["plasma"],
  "Impresión 3D": ["3d", "impresion3d"],
  "Fresado de metal": ["metal", "maquinado"],
}

export async function trabajosAbiertos(filtros: Parameters<typeof trabajosAbiertosUno>[0] = {}): Promise<{ trabajos: TrabajoPublico[]; total: number }> {
  const alias = filtros.servicio ? ALIAS_SERVICIO[filtros.servicio] : undefined
  if (!alias?.length) return trabajosAbiertosUno(filtros)
  const limit = filtros.limit || 24
  const offset = filtros.offset || 0
  const partes = await Promise.all(
    [filtros.servicio!, ...alias].map((servicio) =>
      trabajosAbiertosUno({ ...filtros, servicio, limit: offset + limit, offset: 0 })
    )
  )
  const vistos = new Set<string>()
  const todos = partes
    .flatMap((p) => p.trabajos)
    .filter((t) => (vistos.has(t.folio) ? false : (vistos.add(t.folio), true)))
    .sort((a, b) => String(b.creada).localeCompare(String(a.creada)))
  const total = Math.max(vistos.size, partes.reduce((n, p) => n + p.total, 0))
  return { trabajos: todos.slice(offset, offset + limit), total }
}

async function trabajosAbiertosUno(filtros: {
  servicio?: string
  estado_mx?: string
  situacion?: string
  material?: string
  q?: string
  limit?: number
  offset?: number
} = {}): Promise<{ trabajos: TrabajoPublico[]; total: number }> {
  const q = new URLSearchParams()
  if (filtros.situacion) q.set("situacion", filtros.situacion)
  if (filtros.material) q.set("material", filtros.material)
  if (filtros.q) q.set("q", filtros.q)
  if (filtros.servicio) q.set("servicio", filtros.servicio)
  if (filtros.estado_mx) q.set("estado_mx", filtros.estado_mx)
  if (filtros.limit) q.set("limit", String(filtros.limit))
  if (filtros.offset) q.set("offset", String(filtros.offset))
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/trabajos-abiertos?${q}`, {
      headers: cabeceras(),
      next: { revalidate: 120 },
    })
    if (!res.ok) return { trabajos: [], total: 0 }
    return (await res.json()) as { trabajos: TrabajoPublico[]; total: number }
  } catch {
    // Sin tablero la página de servicios se sigue leyendo; sólo no sale el bloque.
    return { trabajos: [], total: 0 }
  }
}

export async function trabajoPorFolio(folio: string): Promise<TrabajoPublico | null> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/trabajos-abiertos/${encodeURIComponent(folio)}`, {
      headers: cabeceras(),
      next: { revalidate: 120 },
    })
    if (!res.ok) return null
    return ((await res.json()) as { trabajo: TrabajoPublico }).trabajo
  } catch {
    return null
  }
}

// "HET-00012" -> "Corte láser · MDF 6 mm" o, sin datos, el folio.
// Ronda 17: los títulos salían en minúsculas ("corte láser · mdf"); se capitaliza la primera letra.
const mayuscula = (x: string) => (x ? x.charAt(0).toLocaleUpperCase("es-MX") + x.slice(1) : x)
export const tituloTrabajo = (t: TrabajoPublico) =>
  [t.servicio && t.servicio !== "Otro" ? mayuscula(t.servicio) : "", t.material ? mayuscula(t.material) : ""].filter(Boolean).join(" · ") ||
  "Trabajo de fabricación CNC"

export const lugarTrabajo = (t: TrabajoPublico) => [t.ciudad, t.estado_mx].filter(Boolean).join(", ")

// Días que le quedan para recibir propuestas; 0 si cierra hoy.
export const diasRestantes = (t: TrabajoPublico) =>
  t.cierra_en ? Math.max(0, Math.ceil((new Date(t.cierra_en).getTime() - Date.now()) / 86_400_000)) : null

// Cuántas solicitudes han llegado, por material y por estado (sólo conteos).
export type ResumenSolicitudes = {
  total: number
  por_material: { nombre: string; n: number }[]
  por_estado: { nombre: string; n: number }[]
}

export async function resumenSolicitudes(): Promise<ResumenSolicitudes | null> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/solicitudes-resumen`, {
      headers: cabeceras(),
      next: { revalidate: 600 },
    })
    if (!res.ok) return null
    return (await res.json()) as ResumenSolicitudes
  } catch {
    return null
  }
}
