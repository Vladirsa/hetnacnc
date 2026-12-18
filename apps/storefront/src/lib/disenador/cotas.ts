// Cotas del Diseñar: dónde se dibujan sus líneas y su texto (sin pantalla, para poder probarlo).
import type { Ancla, Caja, Cota, Forma, P } from "./geometria"
import { cajaDe, nuevoId } from "./geometria"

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

/** Dos cotas para una caja: el ancho (abajo) y el alto (a la izquierda). Con "ids" la cota queda pegada a esas formas y las sigue. */
export function acotarCaja(c: Caja, separacion = 10, ids?: string[]): Cota[] {
  const out: Cota[] = []
  const an = (x: 0 | 1, y: 0 | 1): { ra?: Ancla } => (ids?.length ? { ra: { c: ids, x, y } } : {})
  const bn = (x: 0 | 1, y: 0 | 1): { rb?: Ancla } => (ids?.length ? { rb: { c: ids, x, y } } : {})
  if (c.x1 - c.x0 > 1e-6) out.push({ id: nuevoId(), a: [c.x0, c.y0], b: [c.x1, c.y0], d: -separacion, ...an(0, 0), ...bn(1, 0) })
  if (c.y1 - c.y0 > 1e-6) out.push({ id: nuevoId(), a: [c.x0, c.y1], b: [c.x0, c.y0], d: -separacion, ...an(0, 1), ...bn(0, 0) })
  return out
}

/** Dónde está hoy el punto al que se pegó la cota (null si la forma ya no existe). */
export function resolverAncla(an: Ancla | undefined, formas: Forma[]): P | null {
  if (!an) return null
  if ("f" in an) {
    const n = formas.find((f) => f.id === an.f)?.nodos[an.n]
    return n ? [n.p[0], n.p[1]] : null
  }
  const lista = formas.filter((f) => an.c.includes(f.id))
  const caja = lista.length ? cajaDe(lista) : null
  return caja ? [an.x ? caja.x1 : caja.x0, an.y ? caja.y1 : caja.y0] : null
}

/** La cota con sus extremos al día: sigue a las formas a las que está pegada. Si una ya no existe, queda donde estaba. */
export function resolverCota(c: Cota, formas: Forma[]): Cota {
  if (!c.ra && !c.rb) return c
  return { ...c, a: resolverAncla(c.ra, formas) ?? c.a, b: resolverAncla(c.rb, formas) ?? c.b }
}

/** Si el punto cae justo en un nodo de alguna forma, devuelve el ancla de ese nodo. */
export function anclaEnPunto(formas: Forma[], p: P, tol = 1e-6): Ancla | undefined {
  for (const f of formas) {
    const i = f.nodos.findIndex((n) => Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) <= tol)
    if (i >= 0) return { f: f.id, n: i }
  }
  return undefined
}

/** Separación de la línea de cota para que pase por el punto q (lo que se toca en el tercer clic). */
export function separacionPor(a: P, b: P, q: P): number {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L < 1e-9) return 0
  return ((q[0] - a[0]) * -(b[1] - a[1]) + (q[1] - a[1]) * (b[0] - a[0])) / L
}
