// Dónde va el ojo de la argolla en un llavero: en lo más alto (o en el costado izquierdo), pero lo
// más al centro que se pueda para que cuelgue derecho. Lo usan los llaveros 2D y los 3D.
import type { P } from "./geo2d"

/** Lo más alto del contorno en esa x (-Infinity si no pasa por ahí). */
export function altoEnX(p: P[][], x: number): number {
  let y = -Infinity
  for (const q of p) q.forEach(([a, b], i) => { const [e, f] = q[(i + 1) % q.length]; if (a !== e && (a - x) * (e - x) <= 0) y = Math.max(y, b + ((f - b) * (x - a)) / (e - a)) })
  return y
}
/** `r`: radio de la oreja. Regresa su x, `libre` (de ahí para arriba no topa con nada a los lados) y `pie` (donde se amarra). */
export function lugarArgolla(sil: P[][], r: number): { x: number; libre: number; pie: number } {
  const puntos = sil.flat(), xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]), W = Math.max(...xs) - Math.min(...xs), bajo = Math.min(...ys), tope = Math.max(...ys)
  const alto = (x: number) => Math.max(bajo, altoEnX(sil, x))
  let x = 0, mejor = Infinity
  for (let i = -20; i <= 20; i++) { const q = (i / 20) * W * 0.42, malo = tope - Math.min(alto(q - r * 0.6), alto(q), alto(q + r * 0.6)) + Math.abs(q) * 1.2; if (malo < mejor - 1e-6) { mejor = malo; x = q } }
  return { x, libre: Math.max(...[-1, -0.5, 0, 0.5, 1].map((f) => alto(x + f * r))), pie: alto(x) }
}
/** Lo mismo en el costado izquierdo: `y` de la argolla, `libre` (de ahí a la izquierda no topa con nada) y `pie`. */
export function ladoArgolla(sil: P[][], r: number): { y: number; libre: number; pie: number } {
  const ys = sil.flat().map((p) => p[1]), cy = (Math.min(...ys) + Math.max(...ys)) / 2, l = lugarArgolla(sil.map((q) => q.map(([x, y]): P => [y - cy, -x])), r)
  return { y: l.x + cy, libre: -l.libre, pie: -l.pie }
}
