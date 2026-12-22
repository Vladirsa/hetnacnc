// Un DXF de mueble de HETNA que alguien sube a mano al CAM 2D. El dibujo trae sus capas
// (BARRENO_D8_P11_ARRIBA…), pero el CAM arranca con «corte, todas las capas»: cortaría todo pasado,
// barrenos incluidos. Aquí se reconoce y se separa en sus hojas, como salen de «Muebles».
//
// El DXF no dice el grosor del tablero: se saca del nombre del archivo si lo trae y, si no, se pregunta.
import { esCapaDeMueble } from "@/lib/cam/operaciones-de-capas"
import type { Trazo } from "@/lib/generador/geo2d"
import { esAnotacion } from "@/lib/generador/rotulo"

import type { HojaCam } from "./hojasCam"

type P = [number, number]
/** La hoja más larga que se vende; un dibujo mayor y sin orillas son piezas sueltas en fila. */
const HOJA_MAXIMA = 2850
const MARGEN = 10

export type HojaSinGrosor = Omit<HojaCam, "grosor"> & {
  /** el barreno o ranura más hondo por la cara de arriba: el tablero no puede ser más delgado */
  hondo: number
}
export type DxfDeMueble = {
  hojas: HojaSinGrosor[]
  /** grosor que dice el nombre del archivo («…-18-mm-hoja-1-de-4.dxf»); 0 si no lo dice */
  grosorNombre: number
  /** capas que no son de un mueble de HETNA: no llevan operación */
  otras: string[]
  /** las piezas vienen en fila, sin acomodar en hojas */
  sinAcomodar: boolean
}

const caja = (pts: P[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of pts) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y))
  return { x0, y0, x1, y1 }
}
type Caja = ReturnType<typeof caja>
const adentro = (a: Caja, b: Caja, eps = 0.5) => a.x0 >= b.x0 - eps && a.x1 <= b.x1 + eps && a.y0 >= b.y0 - eps && a.y1 <= b.y1 + eps
const conocida = (c: string) => c === "corte" || c === "hoja" || c === "ETIQUETA" || c.startsWith("CANTO_D") || esCapaDeMueble(c) || esAnotacion(c)

/** Cuántas piezas hay: los contornos de corte que no están dentro de otro. */
const contarPiezas = (trazos: Trazo[]) => {
  const cs = trazos.filter((t) => t.capa === "corte" && t.cerrado).map((t) => caja(t.pts as P[]))
  return cs.filter((c, i) => !cs.some((o, j) => j !== i && adentro(c, o, 0) && (o.x1 - o.x0) * (o.y1 - o.y0) > (c.x1 - c.x0) * (c.y1 - c.y0))).length
}

const profundidad = (capa: string) => Number((/^(?:BARRENO_D[\d_]+?|RANURA)_P(\d+(?:_\d+)?)_ARRIBA$/.exec(capa)?.[1] ?? "0").replace("_", "."))

export function grosorDelNombre(archivo: string): number {
  const g = Number((/(?:^|[^\d])(\d{1,2}(?:[-_.]\d)?)[-_ ]?mm(?![a-z])/i.exec(archivo)?.[1] ?? "0").replace(/[-_]/, "."))
  return g >= 2 && g <= 50 ? g : 0
}

/** Las hojas de un DXF de mueble, o null si el dibujo es de otra cosa. */
export function leerDxfDeMueble(trazos: Trazo[], archivo: string): DxfDeMueble | null {
  const todos = trazos.filter((t) => t.pts.length > 0).map((t) => ({ ...t, capa: (t.capa || "0").split("@")[0] }))
  const capas = [...new Set(todos.map((t) => t.capa))]
  const orillas = todos.filter((t) => t.capa === "hoja").map((t) => caja(t.pts as P[]))
  const deMueble = capas.some((c) => esCapaDeMueble(c) || c.startsWith("CANTO_D")) || (capas.includes("corte") && capas.includes("ETIQUETA")) // la hoja del fondo: sólo perfiles y sus números, que no se cortan
  if (!deMueble && !orillas.length) return null
  const util = todos.filter((t) => t.capa !== "hoja" && !esAnotacion(t.capa))
  if (!util.length) return null
  const base = { grosorNombre: grosorDelNombre(archivo), otras: capas.filter((c) => !conocida(c)) }
  const c = caja(util.flatMap((t) => t.pts as P[]))
  if (!orillas.length && Math.max(c.x1 - c.x0, c.y1 - c.y0) > HOJA_MAXIMA) return { ...base, hojas: [], sinAcomodar: true }
  // sin orilla (una hoja suelta o una pieza): se toma el dibujo con 10 mm alrededor
  const cajas = orillas.length ? orillas.sort((a, b) => b.y0 - a.y0 || a.x0 - b.x0) : [{ x0: c.x0 - MARGEN, y0: c.y0 - MARGEN, x1: c.x1 + MARGEN, y1: c.y1 + MARGEN }]
  const hojas = cajas.flatMap((o, i) => {
    const suyos = util.filter((t) => adentro(caja(t.pts as P[]), o)).map((t) => ({ ...t, pts: (t.pts as P[]).map(([x, y]) => [x - o.x0, y - o.y0] as P) }))
    if (!suyos.length) return []
    return [{ nombre: `Hoja ${i + 1} de ${cajas.length}`, clave: `hoja-${i + 1}-de-${cajas.length}`, largo: o.x1 - o.x0, ancho: o.y1 - o.y0, piezas: contarPiezas(suyos), trazos: suyos, hondo: Math.max(0, ...suyos.map((t) => profundidad(t.capa))) }]
  })
  return { ...base, hojas, sinAcomodar: false }
}
