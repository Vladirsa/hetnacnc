import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"

// El planeador vive en el laboratorio (script de navegador): aquí se carga su texto y se prueba contra la física.
const src = readFileSync(join(import.meta.dir, "../../../public/cam-lab/lab-02-estrategias.js"), "utf8")
const ini = src.indexOf("function tiempoTramo("), fin = src.indexOf("function annotateMoves(")
const { tiempoTramo, planearTiempos } = new Function(`${src.slice(ini, fin)}; return { tiempoTramo, planearTiempos }`)() as {
  tiempoTramo: (s: number, ve: number, vx: number, v: number, a: number) => number
  planearTiempos: (moves: { pm: number[]; ang: number[] }[], dur0: Float64Array, din: Record<string, number | boolean>, paro: Uint8Array) => Float64Array
}
const DIN = { vxy: 5500, axy: 450, vz: 3500, az: 400, va: 4500, aa: 450, cv: true, tol: 0.05, k: 1 }
/** Recorrido por puntos (mm) a un avance F (mm/min): devuelve [minutos reales, minutos de papel]. */
function correr(pts: number[][], F: number, din = DIN, ang?: number[][]) {
  const moves = pts.map((p, i) => ({ pm: p, ang: ang ? ang[i] : [] })), dur0 = new Float64Array(pts.length)
  for (let i = 1; i < pts.length; i++) dur0[i] = Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])) / F || (ang ? 1 / 60 : 0)
  const r = planearTiempos(moves, dur0, din, new Uint8Array(pts.length))
  return [r.reduce((a, b) => a + b, 0), dur0.reduce((a, b) => a + b, 0)]
}
const seg = (min: number) => min * 60

describe("tiempo real: un tramo", () => {
  test("tramo largo: crucero + una rampa completa de más (s/v + v/a)", () => {
    const v = 2300 / 60, a = 450 // mm/s, mm/s²
    expect(seg(correr([[0, 0, 0], [1000, 0, 0]], 2300)[0])).toBeCloseTo(1000 / v + v / a, 4)
  })
  test("tramo corto: nunca alcanza el avance (triángulo: 2·√(s/a))", () => {
    expect(seg(correr([[0, 0, 0], [1, 0, 0]], 2300)[0])).toBeCloseTo(2 * Math.sqrt(1 / 450), 4)
  })
  test("Z pura respeta el tope de Z aunque se pida más avance", () => {
    const v = 3500 / 60
    expect(seg(correr([[0, 0, 0], [0, 0, 500]], 6000)[0])).toBeCloseTo(500 / v + v / 400, 4)
  })
  test("diagonal X–Z: manda el eje que llega primero a su tope", () => {
    // 45°: Z tope 3500 → velocidad sobre la línea ≤ 3500·√2; aceleración ≤ 400·√2
    const v = (3500 * Math.SQRT2) / 60, a = 400 * Math.SQRT2, s = 300 * Math.SQRT2
    expect(seg(correr([[0, 0, 0], [300, 0, 300]], 9000)[0])).toBeCloseTo(s / v + v / a, 4)
  })
  test("tiempoTramo entrando y saliendo a velocidad de crucero = distancia ÷ velocidad", () => {
    expect(tiempoTramo(100, 2000, 2000, 2000, 1e6)).toBeCloseTo(100 / 2000, 9)
  })
})

describe("tiempo real: varios tramos", () => {
  test("una recta partida en 1000 pedacitos tarda lo mismo que entera", () => {
    const pts = Array.from({ length: 1001 }, (_, i) => [i * 0.5, 0, 0])
    expect(correr(pts, 2300)[0]).toBeCloseTo(correr([[0, 0, 0], [500, 0, 0]], 2300)[0], 6)
  })
  test("con parada exacta, un cuadrado es la suma de cuatro tramos que arrancan y frenan", () => {
    const cuadro = [[0, 0, 0], [50, 0, 0], [50, 50, 0], [0, 50, 0], [0, 0, 0]]
    const uno = correr([[0, 0, 0], [50, 0, 0]], 2300, { ...DIN, cv: false })[0]
    expect(correr(cuadro, 2300, { ...DIN, cv: false })[0]).toBeCloseTo(4 * uno, 6)
  })
  test("velocidad constante es más rápida que parada exacta, y nunca más rápida que el papel", () => {
    const zig = Array.from({ length: 200 }, (_, i) => [i * 2, i % 2 ? 2 : 0, 0])
    const [cv, papel] = correr(zig, 2300), [ex] = correr(zig, 2300, { ...DIN, cv: false })
    expect(cv).toBeLessThan(ex)
    expect(cv).toBeGreaterThan(papel)
  })
  test("ir y regresar por la misma línea obliga a frenar a cero en la vuelta", () => {
    const ida = correr([[0, 0, 0], [100, 0, 0]], 2300)[0]
    expect(correr([[0, 0, 0], [100, 0, 0], [0, 0, 0]], 2300)[0]).toBeCloseTo(2 * ida, 6)
  })
  test("relieve de tramos cortos en zigzag: el tiempo real supera con ganas al de papel", () => {
    const pts = Array.from({ length: 4000 }, (_, i) => [i * 0.3, 0, Math.sin(i * 0.9) * 0.6])
    const [real, papel] = correr(pts, 2300)
    expect(real / papel).toBeGreaterThan(1.3)
  })
  test("más aceleración = menos tiempo; el tiempo de papel no cambia", () => {
    const pts = Array.from({ length: 500 }, (_, i) => [i, (i % 7) * 0.8, 0])
    const a = correr(pts, 3000), b = correr(pts, 3000, { ...DIN, axy: 1500 })
    expect(b[0]).toBeLessThan(a[0])
    expect(b[1]).toBe(a[1])
  })
  test("giro puro del eje A respeta su tope (°/min)", () => {
    // 3600° pedidos en 0.1 min (36 000 °/min) con tope 4500 °/min y 450 °/s²
    const moves = [{ pm: [0, 0, 0], ang: [0] }, { pm: [0, 0, 0], ang: [3600] }]
    const r = planearTiempos(moves, Float64Array.from([0, 0.1]), DIN, new Uint8Array(2))
    const v = 4500 / 60
    expect(seg(r[1])).toBeCloseTo(3600 / v + v / 450, 4)
  })
  test("el cambio de fresa es un paro: conserva su tiempo y corta el enlace", () => {
    const moves = [[0, 0, 0], [100, 0, 0], [100, 0, 0], [200, 0, 0]].map((pm) => ({ pm, ang: [] }))
    const paro = Uint8Array.from([0, 0, 1, 0]), r = planearTiempos(moves, Float64Array.from([0, 100 / 2300, 0.5, 100 / 2300]), DIN, paro)
    const uno = correr([[0, 0, 0], [100, 0, 0]], 2300)[0]
    expect(r[2]).toBe(0.5)
    expect(r[1]).toBeCloseTo(uno, 6)
    expect(r[3]).toBeCloseTo(uno, 6)
  })
})
