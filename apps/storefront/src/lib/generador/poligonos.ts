// Operaciones con polígonos en mm (P[][]: contornos cerrados, exteriores en sentido
// contrario a las manecillas y huecos al revés) que comparten los generadores de
// temporada (navidad2d, adornosApellido, fiestas). Unir, restar y desplazar con clipper.
import ClipperLib from "clipper-lib"

import { areaPts, cajaDe, circuloPts, rectPts } from "./contornos"
import type { P } from "./geo2d"

export { areaPts as area, cajaDe as caja, rectPts as rect }
/** Ancho de los contornos a la altura `y`: de la orilla más a la izquierda a la más a la derecha (0 si no los corta). */
export function anchoEnY(cs: P[][], y: number): number {
  let x0 = Infinity, x1 = -Infinity
  for (const c of cs) for (let i = 0; i < c.length; i++) {
    const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length]
    if ((ay - y) * (by - y) <= 0 && ay !== by) { const x = ax + ((y - ay) / (by - ay)) * (bx - ax); x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
  }
  return x1 > x0 ? x1 - x0 : 0
}
/** Círculo de 64 lados (los aros y argollas se ven redondos al cortar). */
export const circulo = (cx: number, cy: number, r: number, m = 64): P[] => circuloPts(cx, cy, r, m)
export { dentro } from "./geo2d"

const ESC = 1000
type C = { X: number; Y: number }[]
const aC = (p: P[]): C => p.map(([x, y]) => ({ X: Math.round(x * ESC), Y: Math.round(y * ESC) }))
const deC = (p: C): P[] => p.map((q) => [q.X / ESC, q.Y / ESC] as P)

/** En sentido contrario a las manecillas (lo que la unión cuenta como lleno). */
export const ccw = (p: P[]): P[] => (areaPts(p) < 0 ? [...p].reverse() : p)

function operar(tipo: number, a: P[][], b: P[][] = [], regla = ClipperLib.PolyFillType.pftNonZero): P[][] {
  const cl = new ClipperLib.Clipper()
  cl.AddPaths(a.map(aC), ClipperLib.PolyType.ptSubject, true)
  if (b.length) cl.AddPaths(b.map(aC), ClipperLib.PolyType.ptClip, true)
  const sol: C[] = []
  cl.Execute(tipo, sol, regla, ClipperLib.PolyFillType.pftNonZero)
  return sol.filter((p) => p.length >= 3).map(deC)
}
/** Une contornos respetando su sentido (los huecos de un resultado anterior siguen siendo huecos). */
export const unirC = (a: P[][]) => operar(ClipperLib.ClipType.ctUnion, a)
/** Une figuras sueltas (sin huecos): cada una se pone en sentido contrario a las manecillas antes,
 *  porque una figura al revés restaría donde se enciman en vez de sumar. */
export const unirFiguras = (a: P[][]) => operar(ClipperLib.ClipType.ctUnion, a.map(ccw))
/** Contornos de letras (cada tipografía los trae en su propio sentido): par-impar, así los huecos
 *  de la a, la o y la e siguen siendo huecos. */
export const unirTexto = (a: P[][]) => operar(ClipperLib.ClipType.ctUnion, a, [], ClipperLib.PolyFillType.pftEvenOdd)
export const restarC = (a: P[][], b: P[][]) => (b.length ? operar(ClipperLib.ClipType.ctDifference, a, b) : a)

/** Agranda (o achica, con d < 0) los contornos d mm, con esquinas redondas. */
export function desplazarC(a: P[][], d: number): P[][] {
  const o = new ClipperLib.ClipperOffset(2, 0.02 * ESC)
  o.AddPaths(a.map(aC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon)
  const sol: C[] = []
  o.Execute(sol, d * ESC)
  return sol.filter((p) => p.length >= 3).map(deC)
}

/** Líneas abiertas engrosadas a `ancho` mm con puntas redondas, ya unidas. */
export function engrosar(lineas: P[][], ancho: number): P[][] {
  const o = new ClipperLib.ClipperOffset(2, 0.02 * ESC)
  o.AddPaths(lineas.filter((l) => l.length >= 2).map(aC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound)
  const sol: C[] = []
  o.Execute(sol, (ancho / 2) * ESC)
  return unirC(sol.filter((p) => p.length >= 3).map(deC))
}

/** Contornos exteriores (área positiva) de un resultado de clipper. */
export const exteriores = (c: P[][]) => c.filter((p) => areaPts(p) > 0)

export const estrella = (cx: number, cy: number, R: number, Ri: number, n: number, giro = Math.PI / 2): P[] =>
  Array.from({ length: 2 * n }, (_, i) => {
    const t = giro + (i * Math.PI) / n
    const r = i % 2 ? Ri : R
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as P
  })
export const girar = (p: P[], a: number, cx = 0, cy = 0): P[] =>
  p.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)] as P)
export const moverC = (c: P[][], dx: number, dy: number): P[][] => c.map((p) => p.map(([x, y]) => [x + dx, y + dy] as P))
/** Curva de Bézier cúbica muestreada. */
export function bez(a: P, b: P, c: P, d: P, n = 16): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t
    return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]] as P
  })
}
/** Corazón (geometría propia) de ancho `w` centrado en (cx, cy). */
export function corazon(cx: number, cy: number, w: number, n = 12): P[] {
  const R = w / 2
  const lado = [...bez([0, R * 0.62], [R * 0.25, R * 1.08], [R * 1.08, R * 0.95], [R * 0.98, R * 0.25], n), ...bez([R * 0.98, R * 0.25], [R * 0.9, -R * 0.25], [R * 0.4, -R * 0.6], [0, -R], n).slice(1)]
  const todo = [...lado, ...[...lado].reverse().slice(1, -1).map(([x, y]) => [-x, y] as P)]
  return ccw(todo.map(([x, y]) => [cx + x, cy + y * 0.9] as P))
}
