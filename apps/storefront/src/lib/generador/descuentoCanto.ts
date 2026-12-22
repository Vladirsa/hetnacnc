// Descuento del canto: si el canto es grueso (1 o 2 mm), el tablero se corta más chico en cada
// orilla que lo lleva, para que la pieza ya enchapada quede a su medida final.
// Sólo se recorre el contorno: barrenos y ranuras se quedan donde van en la pieza terminada.
type Punto = [number, number]
type ConCanto = {
  contorno: Punto[]
  cantoLados?: string[]
  ranuras?: { u0: number; v0: number; u1: number; v1: number }[]
  cantos?: { u: number; v: number }[]
}

/** Regla «Grueso del canto» del taller. 0 = no descontar (canto delgado, de 0.4 mm). */
export const GRUESO_CANTO = { inicio: 0, min: 0, max: 2, paso: 0.5 }

/** La pieza como se corta, sin el canto. Con `grueso` 0 o sin orillas con canto es la misma pieza. */
export function piezaSinCanto<T extends ConCanto>(p: T, grueso = 0): T {
  const lados = p.cantoLados || []
  if (!(grueso > 0) || !lados.length) return p
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  const u0 = Math.min(...us) + (lados.includes("u0") ? grueso : 0), u1 = Math.max(...us) - (lados.includes("u1") ? grueso : 0)
  const v0 = Math.min(...vs) + (lados.includes("v0") ? grueso : 0), v1 = Math.max(...vs) - (lados.includes("v1") ? grueso : 0)
  // una tira más angosta que sus dos cantos no se puede: se deja como estaba
  if (u1 - u0 < 1 || v1 - v0 < 1) return p
  const U = (u: number) => Math.max(u0, Math.min(u1, u)), V = (v: number) => Math.max(v0, Math.min(v1, v))
  const contorno: Punto[] = []
  for (const [u, v] of p.contorno) {
    const q: Punto = [U(u), V(v)], a = contorno[contorno.length - 1]
    // en una esquina redonda varios puntos caen en el mismo lugar
    if (!a || Math.hypot(a[0] - q[0], a[1] - q[1]) > 1e-6) contorno.push(q)
  }
  return {
    ...p,
    contorno,
    ranuras: p.ranuras?.map((r) => ({ ...r, u0: U(r.u0), u1: U(r.u1), v0: V(r.v0), v1: V(r.v1) })),
    cantos: p.cantos?.map((c) => ({ ...c, u: U(c.u), v: V(c.v) })),
  }
}

/** El mueble con sus piezas a la medida de corte. */
export const muebleSinCanto = <M extends { piezas: ConCanto[] }>(m: M, grueso = 0): M => (grueso > 0 ? { ...m, piezas: m.piezas.map((p) => piezaSinCanto(p, grueso)) } : m)
