// Cotización rápida ("Trayectoria corta", dic 2026): con el archivo (o sin él),
// la cantidad y el plazo, una lista de talleres con su precio estimado.
//
// - Taller con tarifas declaradas en su perfil (panel > Perfil del taller >
//   tarifas: $/m², $/metro de corte y mínimo, lib/hetna/estimado.ts): su precio.
// - Sin tarifas: el estimado de referencia de HETNA (lib/cotizador/estimador),
//   marcado como "referencia". Nunca se inventa un precio: sin pieza medida no
//   hay número, sólo "Te cotiza".
// También la revisión automática del archivo (tipo DFM) para el cliente.

import type { GeoCad } from "./archivo-cad"
import { estimar as estimarTarifa, type Tarifas } from "@/lib/hetna/estimado"

export const CANTIDADES = [1, 10, 100, 1000] as const
export const PLAZOS = ["Esta semana", "Este mes", "Sin prisa"] as const
export type Plazo = (typeof PLAZOS)[number]

// Lo que el cotizador rápido necesita de cada taller (sale de lib/hetna/talleres)
export type TallerRapido = {
  handle: string
  nombre: string
  ciudad?: string
  logo?: string | null
  verificado?: boolean
  tarifas: Tarifas
  procesos: string[]
  calificacion?: number
  resenas?: number
  respuesta_horas?: number | null
}

export type OpcionTaller = {
  taller: TallerRapido
  /** total en MXN; null = sin número (el taller cotiza) */
  precio: number | null
  fuente: "taller" | "referencia" | "sin_precio"
  proceso?: string
  etiquetas: ("Económico" | "Más rápido" | "Mejor calificado")[]
}

/** Medida para las tarifas del taller (2D: área de la pieza y metros de corte) */
export function medidaTarifa(g: GeoCad | null) {
  if (!g || g.tipo !== "2d" || !(g.largo > 0 && g.ancho > 0)) return null
  return { ancho: g.largo, alto: g.ancho, largo: g.corte_mm }
}

/** El precio del taller con la tarifa más baja que tenga (o la del proceso pedido) */
export function precioTaller(t: TallerRapido, g: GeoCad | null, cantidad: number, proceso?: string): { precio: number; proceso: string } | null {
  const m = medidaTarifa(g)
  if (!m) return null
  const entradas = Object.entries(t.tarifas || {}).filter(([k]) => !proceso || k === proceso)
  let mejor: { precio: number; proceso: string } | null = null
  for (const [k, tar] of entradas) {
    const p = estimarTarifa(tar, m, cantidad)
    if (p > 0 && (!mejor || p < mejor.precio)) mejor = { precio: p, proceso: k }
  }
  return mejor
}

const califica = (t: TallerRapido) => (t.calificacion && (t.resenas || 0) >= 3 ? t.calificacion : null)

/** Lista ordenada: primero con precio (más barato arriba), luego el resto. Etiquetas
 *  sólo cuando hay con qué compararlas (al menos 2 talleres con el dato). */
export function opcionesTalleres(
  talleres: TallerRapido[],
  g: GeoCad | null,
  cantidad: number,
  referencia: number | null,
  proceso?: string,
): OpcionTaller[] {
  const ops: OpcionTaller[] = talleres.map((t) => {
    const propio = precioTaller(t, g, cantidad, proceso)
    if (propio) return { taller: t, precio: propio.precio, fuente: "taller", proceso: propio.proceso, etiquetas: [] }
    if (referencia && referencia > 0) return { taller: t, precio: referencia, fuente: "referencia", etiquetas: [] }
    return { taller: t, precio: null, fuente: "sin_precio", etiquetas: [] }
  })
  const conPrecio = ops.filter((o) => o.fuente === "taller")
  if (conPrecio.length >= 2) {
    const min = Math.min(...conPrecio.map((o) => o.precio!))
    conPrecio.filter((o) => o.precio === min).forEach((o) => o.etiquetas.push("Económico"))
  }
  const rapidos = ops.filter((o) => typeof o.taller.respuesta_horas === "number")
  if (rapidos.length >= 2) {
    const min = Math.min(...rapidos.map((o) => o.taller.respuesta_horas as number))
    rapidos.filter((o) => o.taller.respuesta_horas === min).forEach((o) => o.etiquetas.push("Más rápido"))
  }
  const calif = ops.filter((o) => califica(o.taller) !== null)
  if (calif.length >= 2) {
    const max = Math.max(...calif.map((o) => califica(o.taller)!))
    calif.filter((o) => califica(o.taller) === max).forEach((o) => o.etiquetas.push("Mejor calificado"))
  }
  const orden = { taller: 0, referencia: 1, sin_precio: 2 }
  return ops.sort(
    (a, b) =>
      orden[a.fuente] - orden[b.fuente] ||
      (a.precio ?? 0) - (b.precio ?? 0) ||
      (califica(b.taller) ?? 0) - (califica(a.taller) ?? 0) ||
      a.taller.nombre.localeCompare(b.taller.nombre),
  )
}

export type Revision = { ok: boolean; texto: string }

/** Cama de referencia: router de 1220 × 2440 mm (hoja completa) */
const CAMA = { x: 2440, y: 1220, z: 150 }

/** Revisión automática del archivo, en palabras del cliente */
export function revisarArchivo(g: GeoCad): Revision[] {
  const r: Revision[] = []
  const dims = g.tipo === "3d" ? [g.largo, g.ancho, g.alto] : [g.largo, g.ancho]
  const mayor = Math.max(...dims)
  const menorXY = Math.min(g.largo, g.ancho)
  const tieneGeo = g.tipo === "3d" ? (g.malla?.length || 0) >= 9 : g.contornos > 0 || g.corte_mm > 0
  r.push(tieneGeo ? { ok: true, texto: "El archivo tiene geometría" } : { ok: false, texto: "No encontramos piezas en el archivo" })
  if (!tieneGeo) return r
  if (mayor < 2 || mayor > 3000) r.push({ ok: false, texto: `Mide ${Math.round(mayor * 100) / 100} mm: ¿está en pulgadas o en otra unidad?` })
  else r.push({ ok: true, texto: "Las unidades se ven bien (mm)" })
  const [a, b] = [Math.max(g.largo, g.ancho), Math.min(g.largo, g.ancho)]
  const cabe = a <= CAMA.x && b <= CAMA.y && (g.tipo === "2d" || g.alto <= CAMA.z)
  r.push(cabe ? { ok: true, texto: "Cabe en una cama de 1220 × 2440 mm" } : { ok: false, texto: "Es más grande que una hoja de 1220 × 2440 mm: se hace en partes o en máquina grande" })
  if (menorXY > 0 && menorXY < 3) r.push({ ok: false, texto: "Tiene una medida menor a 3 mm: puede ser frágil de cortar" })
  if (g.tipo === "2d") {
    const rv = g.revision
    const abiertos = (rv?.casi_cerrados ?? 0) + (rv?.lineas_sueltas ?? 0)
    if (abiertos > 0) r.push({ ok: false, texto: `${abiertos} contorno(s) abierto(s) o línea(s) suelta(s): el taller tendrá que revisarlos` })
    else r.push({ ok: true, texto: `${g.contornos} contorno(s) cerrado(s)` })
    if (rv?.duplicados) r.push({ ok: false, texto: `${rv.duplicados} línea(s) duplicada(s): se cortarían dos veces` })
    if (rv?.agujeros_chicos) r.push({ ok: false, texto: `${rv.agujeros_chicos} agujero(s) de menos de 2 mm` })
  }
  return r
}

/** Texto que llega al taller con lo capturado */
export function textoSolicitud(o: { descripcion?: string; cantidad: number; plazo: Plazo; medidas?: string; archivo?: string }) {
  return [
    o.descripcion?.trim() || (o.archivo ? `Pieza del archivo ${o.archivo}` : "Pieza a fabricar"),
    `Cantidad: ${o.cantidad.toLocaleString("es-MX")} pieza(s)`,
    `Para: ${o.plazo.toLowerCase()}`,
    o.medidas ? `Medidas del archivo: ${o.medidas}` : "",
  ]
    .filter(Boolean)
    .join("\n")
}
