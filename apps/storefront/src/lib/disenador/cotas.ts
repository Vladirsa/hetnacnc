// Cotas del Diseñar: dónde se dibujan sus líneas y su texto (sin pantalla, para poder probarlo).
import type { Caja, Cota, P } from "./geometria"
import { nuevoId } from "./geometria"

export type GeometriaCota = {
  longitud: number
  /** línea de cota, de un extremo al otro */
  linea: [P, P]
  /** líneas de extensión: del punto medido hasta pasar un poco la línea de cota */
  extension: [[P, P], [P, P]]
  /** dónde va el texto (centro de la línea de cota) */
  texto: P
  /** ángulo del texto en grados, siempre legible (de -90 a 90) */
  angulo: number
}

export function geometriaCota(c: Cota, sobrepaso = 2): GeometriaCota | null {
  const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1])
  if (L < 1e-9) return null
  const ux = (c.b[0] - c.a[0]) / L, uy = (c.b[1] - c.a[1]) / L
  const nx = -uy, ny = ux
  const a2: P = [c.a[0] + nx * c.d, c.a[1] + ny * c.d]
  const b2: P = [c.b[0] + nx * c.d, c.b[1] + ny * c.d]
  const signo = c.d >= 0 ? 1 : -1
  const mas = (p: P): P => [p[0] + nx * signo * sobrepaso, p[1] + ny * signo * sobrepaso]
  let ang = (Math.atan2(uy, ux) * 180) / Math.PI
  if (ang > 90) ang -= 180
  else if (ang <= -90) ang += 180
  return {
    longitud: L,
    linea: [a2, b2],
    extension: [[c.a, mas(a2)], [c.b, mas(b2)]],
    texto: [(a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2],
    angulo: ang,
  }
}

/** Dos cotas para una caja: el ancho (abajo) y el alto (a la izquierda). */
export function acotarCaja(c: Caja, separacion = 10): Cota[] {
  const out: Cota[] = []
  if (c.x1 - c.x0 > 1e-6) out.push({ id: nuevoId(), a: [c.x0, c.y0], b: [c.x1, c.y0], d: -separacion })
  if (c.y1 - c.y0 > 1e-6) out.push({ id: nuevoId(), a: [c.x0, c.y1], b: [c.x0, c.y0], d: -separacion })
  return out
}

/** Separación de la línea de cota para que pase por el punto q (lo que se toca en el tercer clic). */
export function separacionPor(a: P, b: P, q: P): number {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L < 1e-9) return 0
  return ((q[0] - a[0]) * -(b[1] - a[1]) + (q[1] - a[1]) * (b[0] - a[0])) / L
}
