// FOTO EN V (líneas): convierte una foto en renglones de «cintas» de ancho variable. Donde la foto es
// oscura la cinta es ancha; donde es clara, delgada o se corta. Maquinar las talla con fresa en V
// siguiendo su centro (operación «Foto en V»): el surco baja lo que pide el ancho de la cinta.
import { nuevoId, type Forma } from "./geometria"

export type OpcionesFotoLineas = {
  /** ancho final en mm (el alto sale de la proporción de la foto) */
  ancho: number
  /** separación entre renglones, en mm */
  separacion: number
  /** ancho del surco más ancho, en mm (no mayor que la separación: los surcos no se enciman) */
  anchoMax: number
  /** donde el surco saldría más delgado que esto, no se talla (mm) */
  anchoMin: number
  /** false = se talla lo oscuro; true = se talla lo claro */
  invertir: boolean
}
export const FOTO_LINEAS_FABRICA: OpcionesFotoLineas = { ancho: 300, separacion: 3, anchoMax: 2.6, anchoMin: 0.25, invertir: false }
/** Tope de vértices: más que esto vuelve lento el dibujo y pesado el archivo. */
export const MAX_VERTICES_FOTO = 40000
/** Ancho en las puntas de cada cinta (mm): casi cero, pero sin juntar los dos lados en un mismo punto. */
const PUNTA = 0.05

/** Una cinta: su renglón (y, medido desde abajo) y sus estaciones [x, ancho]. */
export type CintaFoto = { y: number; pts: [number, number][] }
export type ResultadoFotoLineas = { cintas: CintaFoto[]; ancho: number; alto: number; renglones: number; vertices: number; demasiado: boolean }

/** Quita estaciones donde el ancho cambia en línea recta (Douglas-Peucker sobre x → ancho). */
function simplificar(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length <= 2) return pts
  const queda = new Uint8Array(pts.length)
  queda[0] = queda[pts.length - 1] = 1
  const pila: [number, number][] = [[0, pts.length - 1]]
  while (pila.length) {
    const [a, b] = pila.pop()!
    const [ax, aw] = pts[a], [bx, bw] = pts[b]
    let peor = 0, idx = -1
    for (let i = a + 1; i < b; i++) {
      const w = aw + ((bw - aw) * (pts[i][0] - ax)) / (bx - ax || 1e-9)
      const d = Math.abs(pts[i][1] - w)
      if (d > peor) { peor = d; idx = i }
    }
    if (idx >= 0 && peor > tol) { queda[idx] = 1; pila.push([a, idx], [idx, b]) }
  }
  return pts.filter((_, i) => queda[i])
}

/** g = gris 0–255 por pixel (0 negro), renglón 0 arriba. Coordenadas de salida en mm, Y hacia arriba. */
export function fotoLineas(g: Uint8Array, w: number, h: number, opciones: OpcionesFotoLineas): ResultadoFotoLineas {
  const o = { ...opciones, anchoMax: Math.min(opciones.anchoMax, opciones.separacion) }
  const alto = (o.ancho * h) / Math.max(1, w)
  const renglones = Math.max(1, Math.floor(alto / o.separacion))
  const vacio = { cintas: [], ancho: o.ancho, alto, renglones, vertices: 0 }
  if (!(w > 0 && h > 0 && o.ancho > 0 && o.separacion > 0 && o.anchoMax > 0) || g.length < w * h) return { ...vacio, demasiado: false }
  const pxPorMm = w / o.ancho
  // una estación cada milímetro, o cada pixel si la foto es más gruesa que eso
  const paso = Math.max(1, 1 / pxPorMm)
  const columnas = Math.max(2, Math.floor(o.ancho / paso) + 1)
  if (renglones * columnas > MAX_VERTICES_FOTO * 6) return { ...vacio, demasiado: true }
  const y0 = (alto - (renglones - 1) * o.separacion) / 2
  const mx = Math.max(0.5, (paso * pxPorMm) / 2), my = Math.max(0.5, (o.separacion * pxPorMm) / 2)
  const cintas: CintaFoto[] = []
  let vertices = 0
  for (let r = 0; r < renglones; r++) {
    const yArriba = y0 + r * o.separacion
    const cy = yArriba * pxPorMm
    const b0 = Math.max(0, Math.floor(cy - my)), b1 = Math.min(h, Math.ceil(cy + my))
    let tramo: [number, number][] = []
    const cerrar = () => {
      if (tramo.length >= 2) {
        const anchoMayor = Math.max(...tramo.map((q) => q[1]))
        const ini = Math.max(0, tramo[0][0] - paso / 2), fin = Math.min(o.ancho, tramo[tramo.length - 1][0] + paso / 2)
        // puntas afiladas, y sólo cintas claramente más largas que anchas (el motor las reconoce así)
        if (fin - ini >= 3 * anchoMayor + 1e-9) {
          const pts = simplificar([[ini, PUNTA], ...tramo.filter((q) => q[0] > ini + 1e-6 && q[0] < fin - 1e-6), [fin, PUNTA]], 0.04).map(([x, a]) => [+x.toFixed(3), +Math.max(PUNTA, a).toFixed(3)] as [number, number])
          cintas.push({ y: +(alto - yArriba).toFixed(3), pts })
          vertices += pts.length * 2
        }
      }
      tramo = []
    }
    for (let c = 0; c < columnas; c++) {
      const x = Math.min(o.ancho, c * paso)
      const cx = x * pxPorMm
      const a0 = Math.max(0, Math.floor(cx - mx)), a1 = Math.min(w, Math.ceil(cx + mx))
      let suma = 0, n = 0
      for (let py = b0; py < b1; py++) for (let px = a0; px < a1; px++) { suma += g[py * w + px]; n++ }
      const oscuro = n ? 1 - suma / n / 255 : 0
      // en líneas, el gris que se ve de lejos es ancho ÷ separación: el ancho va directo con el tono
      const ancho = o.anchoMax * (o.invertir ? 1 - oscuro : oscuro)
      if (ancho >= o.anchoMin) tramo.push([x, ancho])
      else cerrar()
    }
    cerrar()
    if (vertices > MAX_VERTICES_FOTO) return { ...vacio, demasiado: true }
  }
  return { cintas, ancho: o.ancho, alto, renglones, vertices, demasiado: false }
}

/** Las cintas como figuras cerradas del dibujo: una orilla de ida y la otra de regreso, en un solo grupo. */
export function formasDeFotoLineas(cintas: CintaFoto[], capa: string, grupo: string, dx = 0, dy = 0): Forma[] {
  return cintas.map((c) => ({
    id: nuevoId(),
    cerrada: true,
    capa,
    grupo,
    nodos: [...c.pts.map(([x, a]) => ({ p: [x + dx, c.y + a / 2 + dy] as [number, number] })), ...[...c.pts].reverse().map(([x, a]) => ({ p: [x + dx, c.y - a / 2 + dy] as [number, number] }))],
  }))
}
