// Herramientas de edición del diseñador de vectores (como el menú Vector de los
// programas de CAM): fraccionar, recortar en cruces, cortar por un límite,
// reparar, imagen a vectores, biblioteca de formas e imanes a puntos (estilo Rhino).
import type { Curva, Vector } from "@/lib/generador/trazado"

import {
  type Forma,
  type Nodo,
  type P,
  aplanar,
  cajaDe,
  copiaNodo,
  duplicados,
  estrella,
  linea,
  nuevoId,
  puntoCubica,
  puntoEnPoligono,
  tramos,
  unirAbiertas,
} from "./geometria"

// ---------------------------------------------------------------------
// Fraccionar: cada tramo queda como un vector suelto (con su curva)
// ---------------------------------------------------------------------
export function fraccionar(f: Forma): Forma[] {
  return tramos(f).map((t) => {
    const a: Nodo = { p: [t.p0[0], t.p0[1]] }, b: Nodo = { p: [t.p1[0], t.p1[1]] }
    if (t.c1 && t.c2) {
      a.b = [t.c1[0], t.c1[1]]
      b.a = [t.c2[0], t.c2[1]]
    }
    return { id: nuevoId(), nodos: [a, b], cerrada: false, capa: f.capa }
  })
}

// ---------------------------------------------------------------------
// Cruces de una polilínea con otras (para recortar y cortar por límites)
// ---------------------------------------------------------------------
function cruceSeg(a: P, b: P, c: P, d: P): number | null {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]]
  const den = r[0] * s[1] - r[1] * s[0]
  if (Math.abs(den) < 1e-12) return null
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
  return t >= -1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? Math.max(0, t) : null
}

type Polilinea = { pts: P[]; cerrada: boolean }
const segmentos = (p: Polilinea) => {
  const n = p.pts.length
  const out: [P, P][] = []
  for (let i = 0; i < n - 1 + (p.cerrada ? 1 : 0); i++) out.push([p.pts[i], p.pts[(i + 1) % n]])
  return out
}

/** Distancias (a lo largo de la polilínea) donde la cruzan las otras. */
function cruces(p: Polilinea, otras: Polilinea[]): number[] {
  const segs = segmentos(p)
  const res: number[] = []
  let acum = 0
  for (const [a, b] of segs) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (const o of otras)
      for (const [c, d] of segmentos(o)) {
        const t = cruceSeg(a, b, c, d)
        if (t !== null) res.push(acum + t * L)
      }
    acum += L
  }
  // sin repetir (un cruce justo en un vértice sale en los dos tramos)
  return res.sort((x, y) => x - y).filter((v, i, l) => i === 0 || v - l[i - 1] > 1e-6)
}

function largoTotal(p: Polilinea) {
  return segmentos(p).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0)
}

/** El tramo de la polilínea entre las distancias s0 y s1 (s1 puede pasar del final si es cerrada). */
function tramoEntre(p: Polilinea, s0: number, s1: number): P[] {
  const segs = segmentos(p)
  const L = largoTotal(p)
  const out: P[] = []
  const punto = (s: number): P => {
    let x = p.cerrada ? ((s % L) + L) % L : Math.max(0, Math.min(L, s))
    for (const [a, b] of segs) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (x <= l) return l ? [a[0] + ((b[0] - a[0]) * x) / l, a[1] + ((b[1] - a[1]) * x) / l] : [a[0], a[1]]
      x -= l
    }
    return segs[segs.length - 1][1]
  }
  out.push(punto(s0))
  // vértices intermedios (en una cerrada, también los de la vuelta siguiente)
  let acum = 0
  const dist: number[] = []
  for (const [a, b] of segs) {
    acum += Math.hypot(b[0] - a[0], b[1] - a[1])
    dist.push(acum)
  }
  for (let vuelta = 0; vuelta < 2; vuelta++)
    segs.forEach(([, b], i) => {
      const s = dist[i] + vuelta * L
      if (s > s0 + 1e-9 && s < s1 - 1e-9) out.push([b[0], b[1]])
    })
  out.push(punto(s1))
  return out
}

function aPolilinea(f: Forma): Polilinea {
  return { pts: aplanar(f, 0.05), cerrada: f.cerrada }
}

function distanciaSobre(p: Polilinea, q: P): number {
  let mejor = { d: Infinity, s: 0 }
  let acum = 0
  for (const [a, b] of segmentos(p)) {
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0
    const d = Math.hypot(q[0] - (a[0] + t * dx), q[1] - (a[1] + t * dy))
    if (d < mejor.d) mejor = { d, s: acum + t * Math.sqrt(l2) }
    acum += Math.sqrt(l2)
  }
  return mejor.s
}

/**
 * Recortar: quita el pedazo de la forma que está entre los dos cruces más
 * cercanos al punto tocado. Sin cruces no hace nada (devuelve null).
 */
export function recortar(f: Forma, otras: Forma[], toque: P): Forma[] | null {
  const p = aPolilinea(f)
  const cs = cruces(p, otras.filter((o) => o.id !== f.id).map(aPolilinea))
  if (!cs.length) return null
  const L = largoTotal(p)
  const s = distanciaSobre(p, toque)
  const antes = [...cs].reverse().find((c) => c < s)
  const despues = cs.find((c) => c > s)
  const nuevo = (pts: P[]): Forma => ({ ...linea(pts, false, f.capa), id: nuevoId() })
  if (p.cerrada) {
    if (cs.length < 2) return null
    const a = antes ?? cs[cs.length - 1] - L
    const b = despues ?? cs[0] + L
    return [nuevo(tramoEntre(p, b, a + L))]
  }
  const out: Forma[] = []
  if (antes !== undefined && antes > 1e-6) out.push(nuevo(tramoEntre(p, 0, antes)))
  if (despues !== undefined && despues < L - 1e-6) out.push(nuevo(tramoEntre(p, despues, L)))
  return out
}

/** Cortar por el límite: de cada forma se queda lo que está dentro de la forma cerrada "limite". */
export function cortarPorLimite(formas: Forma[], limite: Forma): Forma[] {
  const lim = aPolilinea(limite)
  const out: Forma[] = []
  for (const f of formas) {
    if (f.id === limite.id) continue
    const p = aPolilinea(f)
    const cs = cruces(p, [lim])
    const L = largoTotal(p)
    if (!cs.length) {
      if (puntoEnPoligono(p.pts[0], lim.pts)) out.push(f)
      continue
    }
    const cortes = p.cerrada ? cs : [0, ...cs, L]
    const pares: [number, number][] = []
    if (p.cerrada) for (let i = 0; i < cortes.length; i++) pares.push([cortes[i], i + 1 < cortes.length ? cortes[i + 1] : cortes[0] + L])
    else for (let i = 0; i + 1 < cortes.length; i++) pares.push([cortes[i], cortes[i + 1]])
    for (const [a, b] of pares) {
      if (b - a < 1e-6) continue
      const pts = tramoEntre(p, a, b)
      const medio = tramoEntre(p, (a + b) / 2, (a + b) / 2 + 1e-6)[0]
      if (puntoEnPoligono(medio, lim.pts)) out.push({ ...linea(pts, false, f.capa), id: nuevoId() })
    }
  }
  return out
}

/** Reparar: quita repetidos y une los extremos que casi se tocan (cierra lo que regresa al inicio). */
export function reparar(formas: Forma[], tol = 0.1): { formas: Forma[]; quitados: number; antes: number; despues: number } {
  const fuera = new Set(duplicados(formas))
  const limpias = formas.filter((f) => !fuera.has(f.id))
  const r = unirAbiertas(limpias, tol)
  return { formas: r, quitados: fuera.size, antes: formas.filter((f) => !f.cerrada).length, despues: r.filter((f) => !f.cerrada).length }
}

// ---------------------------------------------------------------------
// Imagen a vectores: las curvas del vectorizador (px, Y hacia abajo) → formas en mm
// ---------------------------------------------------------------------
export function formasDeVector(v: Vector, anchoMM: number, capa = "corte"): Forma[] {
  const k = anchoMM / Math.max(1, v.ancho)
  const a = (q: [number, number]): P => [q[0] * k, (v.alto - q[1]) * k]
  const out: Forma[] = []
  for (const c of v.capas)
    for (const cv of c.curvas as Curva[]) {
      const nodos: Nodo[] = [{ p: a(cv.inicio) }]
      for (const t of cv.tramos) {
        if ("c1" in t) {
          nodos[nodos.length - 1].b = a(t.c1)
          nodos.push({ p: a(t.p), a: a(t.c2) })
        } else nodos.push({ p: a(t.p) })
      }
      // la última vuelve al inicio: se cierra sin repetir el punto
      const ult = nodos[nodos.length - 1]
      if (nodos.length > 2 && Math.hypot(ult.p[0] - nodos[0].p[0], ult.p[1] - nodos[0].p[1]) < 1e-6) {
        nodos.pop()
        if (ult.a) nodos[0] = { ...nodos[0], a: ult.a }
      }
      if (nodos.length >= 3) out.push({ id: nuevoId(), nodos: nodos.map(copiaNodo), cerrada: true, capa })
    }
  return out
}

// ---------------------------------------------------------------------
// Biblioteca de formas (100 mm de alto, centradas en 0,0)
// ---------------------------------------------------------------------
const K = 0.5523
export const BIBLIOTECA: { id: string; nombre: string; crear: () => Forma }[] = [
  {
    id: "corazon",
    nombre: "Corazón",
    crear: () => ({
      id: nuevoId(),
      cerrada: true,
      capa: "corte",
      nodos: [
        { p: [0, -50], a: [15, -30], b: [-15, -30] },
        { p: [-50, 20], a: [-50, 0], b: [-50, 40] },
        { p: [-25, 50], a: [-45, 50], b: [-10, 50] },
        { p: [0, 35], a: [-2, 45], b: [2, 45] },
        { p: [25, 50], a: [10, 50], b: [45, 50] },
        { p: [50, 20], a: [50, 40], b: [50, 0] },
      ],
    }),
  },
  { id: "flecha", nombre: "Flecha", crear: () => linea([[-50, -12], [10, -12], [10, -30], [50, 0], [10, 30], [10, 12], [-50, 12]], true) },
  { id: "cruz", nombre: "Cruz", crear: () => linea([[-15, -50], [15, -50], [15, -15], [50, -15], [50, 15], [15, 15], [15, 50], [-15, 50], [-15, 15], [-50, 15], [-50, -15], [-15, -15]], true) },
  { id: "rombo", nombre: "Rombo", crear: () => linea([[0, -50], [35, 0], [0, 50], [-35, 0]], true) },
  { id: "estrella6", nombre: "Estrella de 6", crear: () => estrella(0, 0, 50, 29, 6) },
  { id: "gota", nombre: "Gota", crear: () => ({ id: nuevoId(), cerrada: true, capa: "corte", nodos: [{ p: [0, 50] }, { p: [30, -10], a: [12, 30], b: [40, -30] }, { p: [0, -50], a: [30 * K + 12, -50], b: [-30 * K - 12, -50] }, { p: [-30, -10], a: [-40, -30], b: [-12, 30] }] }) },
  { id: "escudo", nombre: "Escudo", crear: () => ({ id: nuevoId(), cerrada: true, capa: "corte", nodos: [{ p: [-40, 50] }, { p: [40, 50] }, { p: [40, 0], b: [40, -30] }, { p: [0, -50], a: [25, -40], b: [-25, -40] }, { p: [-40, 0], a: [-40, -30] }] }) },
  { id: "nube", nombre: "Nube", crear: () => ({ id: nuevoId(), cerrada: true, capa: "corte", nodos: [{ p: [-45, -20], a: [-35, -20], b: [-60, -20] }, { p: [-40, 10], a: [-60, 5], b: [-35, 30] }, { p: [0, 30], a: [-20, 45], b: [10, 50] }, { p: [35, 15], a: [25, 40], b: [55, 15] }, { p: [40, -20], a: [60, -15], b: [30, -20] }] }) },
  { id: "hexagono", nombre: "Hexágono", crear: () => linea(Array.from({ length: 6 }, (_, i) => [50 * Math.cos((i * Math.PI) / 3), 50 * Math.sin((i * Math.PI) / 3)] as P), true) },
  { id: "llave", nombre: "Ojo de cerradura", crear: () => ({ id: nuevoId(), cerrada: true, capa: "corte", nodos: [{ p: [-12, -50] }, { p: [12, -50] }, { p: [8, 5] }, { p: [20, 25], a: [20, 10], b: [20, 40] }, { p: [0, 50], a: [20 * K + 10, 50], b: [-20 * K - 10, 50] }, { p: [-20, 25], a: [-20, 40], b: [-20, 10] }, { p: [-8, 5] }] }) },
]

// ---------------------------------------------------------------------
// Imanes a puntos (estilo Rhino): fin, medio, centro, cuadrante, intersección, cerca
// ---------------------------------------------------------------------
export type TipoIman = "fin" | "medio" | "centro" | "cuadrante" | "interseccion" | "perpendicular" | "tangente" | "cerca"
export const IMANES: { id: TipoIman; nombre: string }[] = [
  { id: "fin", nombre: "Fin" },
  { id: "medio", nombre: "Med" },
  { id: "centro", nombre: "Cen" },
  { id: "cuadrante", nombre: "Cuad" },
  { id: "interseccion", nombre: "Int" },
  { id: "perpendicular", nombre: "Perp" },
  { id: "tangente", nombre: "Tan" },
  { id: "cerca", nombre: "Cerca" },
]

/**
 * El punto imantado más cercano a p (a menos de tol), con su tipo.
 * desde: el punto anterior del trazo (para Perp y Tan, como en Rhino).
 */
export function imanEn(p: P, formas: Forma[], activos: Set<TipoIman>, tol: number, desde?: P | null): { p: P; tipo: TipoIman } | null {
  let mejor: { p: P; tipo: TipoIman; d: number } | null = null
  const probar = (q: P, tipo: TipoIman) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (d <= tol && (!mejor || d < mejor.d - 1e-9)) mejor = { p: [q[0], q[1]], tipo, d }
  }
  // sólo las formas cerca del cursor
  const cerca = formas.filter((f) => {
    const c = cajaDe([f])
    return c && p[0] >= c.x0 - tol && p[0] <= c.x1 + tol && p[1] >= c.y0 - tol && p[1] <= c.y1 + tol
  })
  for (const f of cerca) {
    if (activos.has("fin")) for (const n of f.nodos) probar(n.p, "fin")
    if (activos.has("medio")) for (const t of tramos(f)) probar(puntoCubica(t, 0.5), "medio")
    if ((activos.has("centro") || activos.has("cuadrante")) && f.cerrada) {
      const c = cajaDe([f])!
      const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2
      if (activos.has("centro")) probar([cx, cy], "centro")
      if (activos.has("cuadrante"))
        for (const q of [[c.x1, cy], [cx, c.y1], [c.x0, cy], [cx, c.y0]] as P[]) probar(q, "cuadrante")
    }
  }
  if (activos.has("interseccion") && cerca.length > 1) {
    const ps = cerca.map(aPolilinea)
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++)
        for (const [a, b] of segmentos(ps[i]))
          for (const [c, d] of segmentos(ps[j])) {
            const t = cruceSeg(a, b, c, d)
            if (t !== null) probar([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], "interseccion")
          }
  }
  if (desde && (activos.has("perpendicular") || activos.has("tangente")))
    for (const f of cerca) {
      const pl = aPolilinea(f)
      if (activos.has("perpendicular"))
        for (const [a, b] of segmentos(pl)) {
          // pie de la perpendicular desde el punto anterior, si cae dentro del tramo
          const dx = b[0] - a[0], dy = b[1] - a[1]
          const l2 = dx * dx + dy * dy
          if (!l2) continue
          const t = ((desde[0] - a[0]) * dx + (desde[1] - a[1]) * dy) / l2
          if (t >= 0 && t <= 1) probar([a[0] + t * dx, a[1] + t * dy], "perpendicular")
        }
      if (activos.has("tangente") && pl.pts.length >= 3) {
        // un vértice es tangente si sus dos vecinos quedan del mismo lado de la recta desde→vértice
        const ps = pl.pts, n = ps.length
        for (let i = 0; i < n; i++) {
          if (!f.cerrada && (i === 0 || i === n - 1)) continue
          const v = ps[i], u = ps[(i - 1 + n) % n], w = ps[(i + 1) % n]
          const ex = v[0] - desde[0], ey = v[1] - desde[1]
          if (Math.hypot(ex, ey) < 1e-9) continue
          const lado = (q: P) => ex * (q[1] - desde[1]) - ey * (q[0] - desde[0])
          if (lado(u) * lado(w) > 0) probar(v, "tangente")
        }
      }
    }
  if (!mejor && activos.has("cerca"))
    for (const f of cerca) {
      const pl = aPolilinea(f)
      for (const [a, b] of segmentos(pl)) {
        const dx = b[0] - a[0], dy = b[1] - a[1]
        const l2 = dx * dx + dy * dy
        const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0
        probar([a[0] + t * dx, a[1] + t * dy], "cerca")
      }
    }
  const m = mejor as { p: P; tipo: TipoIman } | null
  return m ? { p: m.p, tipo: m.tipo } : null
}
