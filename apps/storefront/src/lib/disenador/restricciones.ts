// Restricciones simples: relaciones que se mantienen solas (igual medida, alineado, centrado).
// "a" manda y "b" la sigue: cuando mueves o cambias a "a", "b" se acomoda.
import { cajaDe, centro, escalar, mover, type Alineacion, type Documento, type Forma, type Restriccion } from "./geometria"

const EPS = 1e-6

function resolverUna(formas: Forma[], r: Restriccion): Forma[] {
  const A = formas.filter((f) => r.a.includes(f.id))
  const B = formas.filter((f) => r.b.includes(f.id))
  const ca = A.length ? cajaDe(A) : null
  const cb = B.length ? cajaDe(B) : null
  if (!ca || !cb) return formas
  const ids = new Set(B.map((f) => f.id))
  const aplicar = (fn: (f: Forma) => Forma) => formas.map((f) => (ids.has(f.id) ? fn(f) : f))
  const wa = ca.x1 - ca.x0, ha = ca.y1 - ca.y0, wb = cb.x1 - cb.x0, hb = cb.y1 - cb.y0
  const cB = centro(cb), cA = centro(ca)
  switch (r.tipo) {
    case "igualAncho":
    case "igualAlto":
    case "igualTamano": {
      const kx = r.tipo !== "igualAlto" && wb > EPS && wa > EPS ? wa / wb : 1
      const ky = r.tipo !== "igualAncho" && hb > EPS && ha > EPS ? ha / hb : 1
      if (Math.abs(kx - 1) < EPS && Math.abs(ky - 1) < EPS) return formas
      return aplicar((f) => escalar(f, kx, ky, cB))
    }
    case "centrar": {
      const dx = cA[0] - cB[0], dy = cA[1] - cB[1]
      return Math.abs(dx) < EPS && Math.abs(dy) < EPS ? formas : aplicar((f) => mover(f, dx, dy))
    }
    case "alinear": {
      const m: Alineacion = r.modo ?? "izq"
      let dx = 0, dy = 0
      if (m === "izq") dx = ca.x0 - cb.x0
      else if (m === "der") dx = ca.x1 - cb.x1
      else if (m === "centroH") dx = cA[0] - cB[0]
      else if (m === "arriba") dy = ca.y1 - cb.y1
      else if (m === "abajo") dy = ca.y0 - cb.y0
      else dy = cA[1] - cB[1]
      return Math.abs(dx) < EPS && Math.abs(dy) < EPS ? formas : aplicar((f) => mover(f, dx, dy))
    }
  }
}

/** Acomoda las figuras para que se cumplan las restricciones (hasta 4 pasadas; si se contradicen, se queda con la última). */
export function resolverRestricciones(doc: Documento): Documento {
  const rs = doc.restricciones
  if (!rs?.length) return doc
  const existen = new Set(doc.formas.map((f) => f.id))
  const vivas = rs.filter((r) => r.a.some((i) => existen.has(i)) && r.b.some((i) => existen.has(i)))
  let formas = doc.formas
  for (let pasada = 0; pasada < 4; pasada++) {
    const antes = formas
    for (const r of vivas) formas = resolverUna(formas, r)
    if (formas === antes) break
  }
  if (formas === doc.formas && vivas.length === rs.length) return doc
  return { ...doc, formas, restricciones: vivas }
}

/** Agrega una restricción y la cumple de inmediato. La primera figura (y su grupo) manda; las demás la siguen. */
export function agregarRestriccion(doc: Documento, tipo: Restriccion["tipo"], ids: string[], modo?: Alineacion): Documento {
  if (ids.length < 2) return doc
  const ref = doc.formas.find((f) => f.id === ids[0])
  const a = ref?.grupo ? doc.formas.filter((f) => f.grupo === ref.grupo).map((f) => f.id) : [ids[0]]
  const b = ids.filter((i) => !a.includes(i))
  if (!b.length) return doc
  const r: Restriccion = { id: `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, tipo, a, b, ...(tipo === "alinear" ? { modo: modo ?? "izq" } : {}) }
  return resolverRestricciones({ ...doc, restricciones: [...(doc.restricciones ?? []), r] })
}

export const quitarRestriccion = (doc: Documento, id: string): Documento => ({ ...doc, restricciones: (doc.restricciones ?? []).filter((r) => r.id !== id) })
