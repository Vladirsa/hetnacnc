// Cotas del Diseñar: dónde se dibujan sus líneas y su texto (sin pantalla, para poder probarlo).
import type { Ancla, Caja, Cota, Forma, P } from "./geometria"
import { aplanar, cajaDe, circuloPor3, nuevoId } from "./geometria"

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
  /** cotas de ángulo: el arco que se dibuja (en lugar de la línea de cota) */
  arco?: P[]
  sinLinea?: boolean
  /** lo que va antes del número ("R ", "⌀ ") y la unidad ("°" para los ángulos; si falta, la unidad del diseño) */
  prefijo?: string
  unidad?: string
}

/** Círculo (centro y radio) por el que pasa una forma, o null si no es un círculo o un arco de círculo. */
export function circuloDeForma(f: Forma, tolRel = 0.02): { c: P; r: number } | null {
  const pts = aplanar(f, 0.05)
  if (pts.length < 6) return null
  const m = (i: number) => pts[Math.floor((i * (pts.length - 1)) / 3)]
  const ci = circuloPor3(m(0), m(1), m(3))
  if (!ci || !(ci.r > 1e-6)) return null
  const ok = pts.every((p) => Math.abs(Math.hypot(p[0] - ci.c[0], p[1] - ci.c[1]) - ci.r) <= ci.r * tolRel + 0.02)
  return ok ? ci : null
}

export function geometriaCota(c: Cota, sobrepaso = 2): GeometriaCota | null {
  if (c.tipo === "radio" || c.tipo === "diametro") {
    const r = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1])
    if (r < 1e-9) return null
    const lejos: P = c.tipo === "diametro" ? [2 * c.a[0] - c.b[0], 2 * c.a[1] - c.b[1]] : c.a
    const mid: P = [(lejos[0] + c.b[0]) / 2, (lejos[1] + c.b[1]) / 2]
    let ang = (Math.atan2(c.b[1] - lejos[1], c.b[0] - lejos[0]) * 180) / Math.PI
    if (ang > 90) ang -= 180
    else if (ang <= -90) ang += 180
    return { longitud: c.tipo === "diametro" ? 2 * r : r, linea: [lejos, c.b], extension: [[c.b, c.b], [c.b, c.b]], texto: mid, angulo: ang, prefijo: c.tipo === "diametro" ? "⌀ " : "R " }
  }
  if (c.tipo === "angulo" && c.v) {
    const v = c.v
    const a1 = Math.atan2(c.a[1] - v[1], c.a[0] - v[0])
    const a2 = Math.atan2(c.b[1] - v[1], c.b[0] - v[0])
    let delta = a2 - a1
    while (delta > Math.PI) delta -= 2 * Math.PI
    while (delta <= -Math.PI) delta += 2 * Math.PI
    const R = Math.max(1e-6, Math.abs(c.d) || 10)
    if (Math.abs(delta) < 1e-6) return null
    const n = Math.max(6, Math.ceil(Math.abs(delta) / (Math.PI / 24)))
    const arco: P[] = Array.from({ length: n + 1 }, (_, i) => {
      const t = a1 + (delta * i) / n
      return [v[0] + R * Math.cos(t), v[1] + R * Math.sin(t)] as P
    })
    const tm = a1 + delta / 2
    const pata = (a: number): [P, P] => [v, [v[0] + (R + sobrepaso) * Math.cos(a), v[1] + (R + sobrepaso) * Math.sin(a)]]
    return { longitud: (Math.abs(delta) * 180) / Math.PI, linea: [arco[0], arco[n]], extension: [pata(a1), pata(a2)], texto: [v[0] + (R + 4 * sobrepaso) * Math.cos(tm), v[1] + (R + 4 * sobrepaso) * Math.sin(tm)], angulo: 0, arco, sinLinea: true, unidad: "°" }
  }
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
  // radio y diámetro: siguen al círculo o arco (si ya no es círculo, quedan donde estaban)
  if (c.rf && (c.tipo === "radio" || c.tipo === "diametro")) {
    const f = formas.find((x) => x.id === c.rf)
    const ci = f ? circuloDeForma(f) : null
    if (!ci) return c
    const ang = Math.atan2(c.b[1] - c.a[1], c.b[0] - c.a[0])
    return { ...c, a: ci.c, b: [ci.c[0] + ci.r * Math.cos(ang), ci.c[1] + ci.r * Math.sin(ang)] }
  }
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
