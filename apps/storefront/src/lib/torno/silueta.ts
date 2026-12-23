// TORNEADO DESDE UNA SILUETA DIBUJADA: convierte media silueta (una línea dibujada en Diseñar) en los
// tramos que entiende el Torno. Regla del dibujo: X es el largo de la pieza y la ALTURA sobre el eje
// es el radio. El eje de giro es la orilla de abajo de la hoja (Y = 0) o la altura que se indique.
//
// El resultado son tramos «cono» (rectas): así todo lo demás del Torno (vista 3D, desbaste, acabado,
// verificación y G-code) trabaja igual que con una pieza hecha a mano.
import type { Segmento } from "./pieza"

// Los mismos topes del generador del Torno (lib/torno/gcode.ts → LIMITES); una prueba cuida que no se separen.
export const LIMITES_SILUETA = { maxSegmentos: 60, maxLargoMm: 3000, maxRadioMm: 300 }
const LIMITES = LIMITES_SILUETA

export type PuntoSilueta = [number, number]
export type ResultadoSilueta =
  | { ok: true; segmentos: Segmento[]; largo: number; radioMax: number; radioMin: number; desviacion: number; avisos: string[] }
  | { ok: false; error: string }

/** Distancia vertical máxima entre la silueta original y la simplificada (mm), muestreada. */
function desviacionMaxima(original: PuntoSilueta[], simple: PuntoSilueta[]): number {
  const en = (pts: PuntoSilueta[], x: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
      if (x >= x0 && x <= x1 && x1 > x0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
    }
    return pts[pts.length - 1][1]
  }
  let max = 0
  const x0 = original[0][0], x1 = original[original.length - 1][0]
  const n = 400
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    max = Math.max(max, Math.abs(en(original, x) - en(simple, x)))
  }
  return max
}

/** Douglas-Peucker: quita puntos que se apartan menos que la tolerancia. */
function simplificar(pts: PuntoSilueta[], tol: number): PuntoSilueta[] {
  if (pts.length <= 2) return pts
  const conservar = new Uint8Array(pts.length)
  conservar[0] = conservar[pts.length - 1] = 1
  const pila: [number, number][] = [[0, pts.length - 1]]
  while (pila.length) {
    const [a, b] = pila.pop()!
    const [ax, ay] = pts[a], [bx, by] = pts[b]
    const largo = Math.hypot(bx - ax, by - ay) || 1e-9
    let peor = 0, idx = -1
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((by - ay) * pts[i][0] - (bx - ax) * pts[i][1] + bx * ay - by * ax) / largo
      if (d > peor) { peor = d; idx = i }
    }
    if (idx >= 0 && peor > tol) { conservar[idx] = 1; pila.push([a, idx], [idx, b]) }
  }
  return pts.filter((_, i) => conservar[i])
}

/**
 * pts: los puntos de la línea dibujada, en mm del dibujo. ejeY: altura del eje de giro en el dibujo.
 * maxTramos: tope de tramos (el del Torno).
 */
export function siluetaASegmentos(pts: PuntoSilueta[], ejeY = 0, maxTramos = LIMITES.maxSegmentos): ResultadoSilueta {
  const limpio = pts.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
  if (limpio.length < 2) return { ok: false, error: "La silueta necesita al menos dos puntos." }
  let p = limpio.map(([x, y]) => [x, y - ejeY] as PuntoSilueta)
  if (p[0][0] > p[p.length - 1][0]) p = p.reverse()
  const xIni = Math.min(...p.map((q) => q[0])), xFin = Math.max(...p.map((q) => q[0]))
  const largo = xFin - xIni
  if (largo < 5) return { ok: false, error: "La silueta mide menos de 5 mm de largo. Dibújala acostada: el largo de la pieza va de izquierda a derecha." }
  if (largo > LIMITES.maxLargoMm) return { ok: false, error: `La silueta mide más de ${LIMITES.maxLargoMm} mm de largo.` }
  const rMinCrudo = Math.min(...p.map((q) => q[1]))
  if (rMinCrudo < 1)
    return { ok: false, error: "La silueta toca o cruza el eje de giro (radio menor a 1 mm). Súbela en la hoja o cambia la altura del eje: cada punto debe quedar arriba del eje." }
  const avisos: string[] = []
  p = p.map(([x, y]) => [x - xIni, y] as PuntoSilueta)

  // ¿La línea regresa sobre sí misma en X? Una fresa que baja en vertical no puede cortar por debajo de
  // un saliente: se toma el contorno de afuera (el radio mayor en cada posición).
  const regresa = p.some((q, i) => i > 0 && q[0] < p[i - 1][0] - 1e-6)
  if (regresa) {
    const n = Math.min(600, Math.max(100, Math.round(largo)))
    const env: PuntoSilueta[] = []
    for (let i = 0; i <= n; i++) {
      const x = (largo * i) / n
      let r = -Infinity
      for (let k = 0; k < p.length - 1; k++) {
        const [x0, y0] = p[k], [x1, y1] = p[k + 1]
        const lo = Math.min(x0, x1), hi = Math.max(x0, x1)
        if (x < lo - 1e-9 || x > hi + 1e-9) continue
        r = Math.max(r, hi - lo < 1e-9 ? Math.max(y0, y1) : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0))
      }
      if (r > -Infinity) env.push([x, r])
    }
    p = env
    avisos.push("La silueta regresa sobre sí misma (tiene un saliente con hueco debajo): la fresa no puede cortar por debajo, así que se tomó el contorno de afuera.")
  }

  // Simplificar hasta que quepa en el tope de tramos
  const original = p
  let tol = 0.02
  let simple = simplificar(p, tol)
  while (simple.length - 1 > maxTramos && tol < 50) {
    tol *= 1.5
    simple = simplificar(p, tol)
  }
  if (simple.length - 1 > maxTramos) return { ok: false, error: "La silueta tiene demasiado detalle para el torno. Suavízala en Diseñar (menos nodos)." }

  const segmentos: Segmento[] = []
  const r2 = (v: number) => Math.round(v * 100) / 100
  for (let i = 0; i < simple.length - 1; i++) {
    const [x0, y0] = simple[i], [x1, y1] = simple[i + 1]
    if (x1 - x0 < 0.01) continue // escalón vertical: el siguiente tramo arranca con el radio nuevo
    const inicio = segmentos.length ? segmentos[segmentos.length - 1].finY : 0
    const fin = r2(x1)
    if (fin - inicio < 0.01) continue
    segmentos.push({ id: `silueta-${segmentos.length + 1}`, tipo: Math.abs(y1 - y0) < 0.005 ? "cilindro" : "cono", inicioY: inicio, finY: fin, radioInicio: r2(y0), radioFin: r2(y1) })
  }
  if (!segmentos.length) return { ok: false, error: "La silueta no tiene largo: es una línea vertical." }
  const radioMax = Math.max(...segmentos.flatMap((s) => [s.radioInicio, s.radioFin]))
  const radioMin = Math.min(...segmentos.flatMap((s) => [s.radioInicio, s.radioFin]))
  if (radioMax > LIMITES.maxRadioMm) return { ok: false, error: `La silueta pide un radio de ${radioMax.toFixed(0)} mm: el tope es ${LIMITES.maxRadioMm} mm. Revisa la altura del eje.` }
  const desviacion = desviacionMaxima(original, simple)
  if (desviacion > 0.3) avisos.push(`Para caber en ${maxTramos} tramos la silueta se simplificó: se aparta hasta ${desviacion.toFixed(1)} mm del dibujo.`)
  if (radioMin < 4) avisos.push(`La parte más delgada queda de Ø${(radioMin * 2).toFixed(1)} mm: puede romperse o vibrar al tornear.`)
  return { ok: true, segmentos, largo: segmentos[segmentos.length - 1].finY, radioMax, radioMin, desviacion, avisos }
}

/** De un dibujo, la línea que sirve de silueta: la abierta más larga (medida a lo ancho). */
export function elegirSilueta(lineas: { pts: PuntoSilueta[]; cerrada: boolean }[]): PuntoSilueta[] | null {
  const ancho = (pts: PuntoSilueta[]) => Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]))
  const abiertas = lineas.filter((l) => !l.cerrada && l.pts.length >= 2)
  if (!abiertas.length) return null
  return abiertas.reduce((a, b) => (ancho(b.pts) > ancho(a.pts) ? b : a)).pts
}
