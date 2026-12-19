// Reparador de vectores del Diseñar (como el de Vectric): elegir vectores por una característica,
// identificar problemas (puntos que se encimaN y cruces) y repararlos. Sin pantalla, para poder probarlo.
import { type Forma, type Nodo, type P, aplanar, areaPts, cajaDe, copiaForma, duplicados, largo } from "./geometria"

export type CriterioSeleccion =
  | { tipo: "abiertos" }
  | { tipo: "cerrados" }
  | { tipo: "duplicados" }
  | { tipo: "horario" }
  | { tipo: "antihorario" }
  /** área en mm² */
  | { tipo: "cerradosMenoresQue"; valor: number }
  | { tipo: "cerradosMayoresQue"; valor: number }
  /** largo del recorrido en mm */
  | { tipo: "masCortosQue"; valor: number }
  | { tipo: "masLargosQue"; valor: number }

const tolCurvaOk = (t: number) => (t > 0 ? Math.max(0.001, t) : 0.01)

/** Los ids de los vectores que cumplen el criterio. `tolCurva` es qué tan fina se mide una curva. */
export function seleccionarVectores(formas: Forma[], c: CriterioSeleccion, tolCurva = 0.01): string[] {
  const tc = tolCurvaOk(tolCurva)
  const area = (f: Forma) => Math.abs(areaPts(aplanar(f, tc)))
  switch (c.tipo) {
    case "abiertos":
      return formas.filter((f) => !f.cerrada).map((f) => f.id)
    case "cerrados":
      return formas.filter((f) => f.cerrada).map((f) => f.id)
    case "duplicados":
      return duplicados(formas)
    // en el plano de dibujo (Y hacia arriba) el área firmada positiva es antihoraria
    case "horario":
      return formas.filter((f) => f.cerrada && areaPts(aplanar(f, tc)) < 0).map((f) => f.id)
    case "antihorario":
      return formas.filter((f) => f.cerrada && areaPts(aplanar(f, tc)) > 0).map((f) => f.id)
    case "cerradosMenoresQue":
      return formas.filter((f) => f.cerrada && area(f) < c.valor).map((f) => f.id)
    case "cerradosMayoresQue":
      return formas.filter((f) => f.cerrada && area(f) > c.valor).map((f) => f.id)
    case "masCortosQue":
      return formas.filter((f) => largo(f) < c.valor).map((f) => f.id)
    case "masLargosQue":
      return formas.filter((f) => largo(f) > c.valor).map((f) => f.id)
  }
}

// ---------------------------------------------------------------------------
// Cruces
// ---------------------------------------------------------------------------
/** Punto donde se cruzan los segmentos ab y cd (sólo cruces de verdad, no los extremos que se tocan). */
export function cruce(a: P, b: P, c: P, d: P): P | null {
  const r: P = [b[0] - a[0], b[1] - a[1]]
  const s: P = [d[0] - c[0], d[1] - c[1]]
  const den = r[0] * s[1] - r[1] * s[0]
  if (Math.abs(den) < 1e-12) return null
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
  const e = 1e-9
  if (t <= e || t >= 1 - e || u <= e || u >= 1 - e) return null
  return [a[0] + t * r[0], a[1] + t * r[1]]
}

type Cruce = { i: number; j: number; p: P }

/** Cruces de un recorrido consigo mismo (los segmentos vecinos no cuentan). */
function crucesPropios(pts: P[], cerrada: boolean): Cruce[] {
  const n = pts.length
  const segs = cerrada ? n : n - 1
  const out: Cruce[] = []
  for (let i = 0; i < segs; i++) {
    for (let j = i + 2; j < segs; j++) {
      if (cerrada && i === 0 && j === segs - 1) continue // el primero y el último son vecinos
      const p = cruce(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])
      if (p) out.push({ i, j, p })
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Identificar
// ---------------------------------------------------------------------------
export type Marca = { tipo: "coincidente" | "cruce"; p: P; forma: string }
export type OpcionesIdentificar = { puntosCoincidentes: boolean; tolerancia: number; cruces: boolean; tolCurva: number }
export type ResultadoIdentificar = { marcas: Marca[]; /** true si no se compararon vectores distintos entre sí por ser demasiados */ limitado: boolean }

const MAX_SEGMENTOS_ENTRE_VECTORES = 6000

export function identificarProblemas(formas: Forma[], o: OpcionesIdentificar): ResultadoIdentificar {
  const marcas: Marca[] = []
  const tol = Math.max(1e-6, o.tolerancia)
  const tc = tolCurvaOk(o.tolCurva)
  if (o.puntosCoincidentes) {
    for (const f of formas) {
      const n = f.nodos.length
      const tope = f.cerrada ? n : n - 1
      for (let i = 0; i < tope; i++) {
        const a = f.nodos[i].p, b = f.nodos[(i + 1) % n].p
        if (n > 1 && Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol) marcas.push({ tipo: "coincidente", p: [b[0], b[1]], forma: f.id })
      }
    }
  }
  let limitado = false
  if (o.cruces) {
    const aplanadas = formas.map((f) => ({ f, pts: aplanar(f, tc), caja: cajaDe([f]) }))
    for (const { f, pts } of aplanadas) for (const c of crucesPropios(pts, f.cerrada)) marcas.push({ tipo: "cruce", p: c.p, forma: f.id })
    const total = aplanadas.reduce((a, x) => a + x.pts.length, 0)
    if (total > MAX_SEGMENTOS_ENTRE_VECTORES) limitado = formas.length > 1
    else {
      for (let a = 0; a < aplanadas.length; a++) {
        for (let b = a + 1; b < aplanadas.length; b++) {
          const A = aplanadas[a], B = aplanadas[b]
          if (!A.caja || !B.caja || A.caja.x1 < B.caja.x0 || B.caja.x1 < A.caja.x0 || A.caja.y1 < B.caja.y0 || B.caja.y1 < A.caja.y0) continue
          const na = A.pts.length, nb = B.pts.length
          const sa = A.f.cerrada ? na : na - 1, sb = B.f.cerrada ? nb : nb - 1
          for (let i = 0; i < sa; i++)
            for (let j = 0; j < sb; j++) {
              const p = cruce(A.pts[i], A.pts[(i + 1) % na], B.pts[j], B.pts[(j + 1) % nb])
              if (p) marcas.push({ tipo: "cruce", p, forma: A.f.id })
            }
        }
      }
    }
  }
  return { marcas, limitado }
}

// ---------------------------------------------------------------------------
// Reparar
// ---------------------------------------------------------------------------
export type OpcionesReparar = { tolerancia: number; quitarBucles: boolean; tolCurva: number }
export type ResultadoReparar = { formas: Forma[]; puntosQuitados: number; buclesQuitados: number; tocadas: number }

/** Junta los puntos que caen a menos de `tol` del anterior (conserva las manijas de la curva). */
function juntarPuntos(f: Forma, tol: number): { forma: Forma; quitados: number } {
  const nodos: Nodo[] = []
  let quitados = 0
  for (const n of f.nodos) {
    const ult = nodos[nodos.length - 1]
    if (ult && Math.hypot(ult.p[0] - n.p[0], ult.p[1] - n.p[1]) <= tol) {
      if (n.b) ult.b = [n.b[0], n.b[1]]
      quitados++
    } else nodos.push({ p: [n.p[0], n.p[1]], ...(n.a ? { a: [n.a[0], n.a[1]] as P } : {}), ...(n.b ? { b: [n.b[0], n.b[1]] as P } : {}) })
  }
  // en una forma cerrada el último punto puede ser el mismo que el primero
  if (f.cerrada && nodos.length > 2) {
    const a = nodos[0], z = nodos[nodos.length - 1]
    if (Math.hypot(a.p[0] - z.p[0], a.p[1] - z.p[1]) <= tol) {
      if (z.a) a.a = [z.a[0], z.a[1]]
      nodos.pop()
      quitados++
    }
  }
  return { forma: quitados ? { ...copiaForma(f), nodos } : f, quitados }
}

/** Quita los bucles de un recorrido; devuelve null si no tenía. Entre dos partes de una forma cerrada se queda la mayor. */
function sinBucles(pts: P[], cerrada: boolean): { pts: P[]; quitados: number } | null {
  let actual = pts
  let quitados = 0
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    const cs = crucesPropios(actual, cerrada)
    if (!cs.length) break
    const { i, j, p } = cs[0]
    const lazo = [p, ...actual.slice(i + 1, j + 1)] // lo que queda entre los dos pasos por el cruce
    if (cerrada) {
      const resto = [p, ...actual.slice(j + 1), ...actual.slice(0, i + 1)]
      actual = Math.abs(areaPts(lazo)) >= Math.abs(areaPts(resto)) ? lazo : resto
    } else actual = [...actual.slice(0, i + 1), p, ...actual.slice(j + 1)]
    quitados++
  }
  return quitados ? { pts: actual, quitados } : null
}

export function repararVectores(formas: Forma[], o: OpcionesReparar): ResultadoReparar {
  const tol = Math.max(1e-6, o.tolerancia)
  const tc = tolCurvaOk(o.tolCurva)
  let puntosQuitados = 0
  let buclesQuitados = 0
  let tocadas = 0
  const out = formas.map((orig) => {
    const j = juntarPuntos(orig, tol)
    let f = j.forma
    let cambio = j.quitados > 0
    puntosQuitados += j.quitados
    if (o.quitarBucles) {
      const r = sinBucles(aplanar(f, tc), f.cerrada)
      if (r && r.pts.length >= (f.cerrada ? 3 : 2)) {
        // el recorrido aplanado sustituye a la forma: se pierden las curvas de ESA forma, el resto no se toca
        f = { ...copiaForma(f), nodos: r.pts.map((p) => ({ p: [p[0], p[1]] as P })) }
        buclesQuitados += r.quitados
        cambio = true
      }
    }
    if (cambio) tocadas++
    return f
  })
  return { formas: out, puntosQuitados, buclesQuitados, tocadas }
}
