// DOBLE CARA: la pieza se maquina por arriba (cara A), se voltea y se maquina por abajo (cara B).
// Todo se dibuja visto desde la cara A, como una radiografía. Para la cara B el programa refleja el
// dibujo según cómo se voltea el tablero, así lo que quedó a la derecha aparece a la izquierda y los
// cortes de las dos caras coinciden.
import type { Dibujo } from "@/lib/generador/vectores"

import type { CeroZ, ProyectoCam } from "./proyecto-campos"

export type Cara = "A" | "B"
/** horizontal = como pasar la página de un libro (izquierda ↔ derecha). vertical = de abajo hacia arriba. */
export type Volteo = "horizontal" | "vertical"

export const VOLTEOS: readonly Volteo[] = ["horizontal", "vertical"]
export const NOMBRE_VOLTEO: Record<Volteo, string> = {
  horizontal: "Como página de libro (izquierda ↔ derecha)",
  vertical: "De abajo hacia arriba",
}

type Caja = { x0: number; y0: number; ancho: number; alto: number }

export function cajaDe(d: Dibujo): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of d.trazos) for (const [x, y] of t.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return Number.isFinite(x0) ? { x0, y0, ancho: x1 - x0, alto: y1 - y0 } : null
}

/**
 * El dibujo tal como se ve al voltear el tablero: reflejado sobre el centro de su propia caja, que no
 * cambia de lugar ni de tamaño. Volteo horizontal invierte X; vertical invierte Y. Los puntos de cada
 * trazo se dan vuelta para que conserve su sentido de giro (el reflejo lo invierte).
 */
export function reflejarDibujo(d: Dibujo, volteo: Volteo): Dibujo {
  const c = cajaDe(d)
  if (!c) return d
  const sx = 2 * c.x0 + c.ancho
  const sy = 2 * c.y0 + c.alto
  return {
    ...d,
    trazos: d.trazos.map((t) => ({
      ...t,
      pts: t.pts.map(([x, y]) => (volteo === "horizontal" ? [sx - x, y] : [x, sy - y]) as [number, number]).reverse(),
    })),
  }
}

/**
 * Dónde queda la pieza sobre el tablero ya volteado (cuando el origen se mide sobre el tablero): la
 * distancia a la orilla izquierda pasa a ser la que había a la derecha (o abajo ↔ arriba).
 */
export function proyectoDeCaraB(p: ProyectoCam, caja: { ancho: number; alto: number }, volteo: Volteo): ProyectoCam {
  const W = Number(p.ancho), H = Number(p.alto)
  if (p.origenSobre !== "tablero" || !(W > 0 && H > 0)) return p
  const px = Number(p.piezaX) || 0, py = Number(p.piezaY) || 0
  return volteo === "horizontal" ? { ...p, piezaX: Math.max(0, W - px - caja.ancho) } : { ...p, piezaY: Math.max(0, H - py - caja.alto) }
}

/** Cero Z de la cara que se va a maquinar. La cara B usa el suyo; si no se eligió, el mismo criterio que la A. */
export function ceroZDeCara(p: ProyectoCam, cara: Cara): CeroZ {
  const a = p.ceroZ ?? "superficie"
  return cara === "B" ? (p.ceroZB ?? a) : a
}

/** Las operaciones de una cara (sin cara anotada = cara A). */
export function opsDeCara<T extends { cara?: Cara }>(ops: T[], cara: Cara): T[] {
  return ops.filter((o) => (o.cara ?? "A") === cara)
}

/** Avisos para que las dos caras coincidan. Vacío si no hay nada que advertir. */
export function avisosDobleCara(p: ProyectoCam): string[] {
  const r: string[] = []
  const sobreTablero = p.origenSobre === "tablero" && Number(p.ancho) > 0 && Number(p.alto) > 0
  if (!sobreTablero) r.push("Para que las dos caras coincidan, mide el origen sobre el tablero: captura su ancho y alto en «Configuración del material» y elige «tablero». Con el origen sobre la pieza, al voltear no hay una esquina de la pieza donde volver a poner el cero.")
  if ((p.ceroZ ?? "superficie") !== (p.ceroZB ?? p.ceroZ ?? "superficie")) r.push("El cero Z cambia entre la cara A y la B: vuelve a poner el cero Z después de voltear.")
  return r
}
