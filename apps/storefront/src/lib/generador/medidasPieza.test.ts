import { describe, expect, test } from "bun:test"
import { areaDe, gramosAprox, medidasDe, piezaPrincipal, volumenDe } from "./medidasPieza"

// cubo de lado s con esquina en (x,0,0), 12 triángulos con caras hacia afuera
function cubo(s: number, x = 0): number[] {
  const v = (a: number, b: number, c: number) => [x + a * s, b * s, c * s]
  const q = (p: number[][]) => [...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]]
  return [
    ...q([v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)]),
    ...q([v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)]),
    ...q([v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)]),
    ...q([v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)]),
    ...q([v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)]),
    ...q([v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)]),
  ]
}

describe("medidas de la pieza sin la tapa", () => {
  test("caja, volumen y área de un cubo", () => {
    const c = cubo(10)
    expect(medidasDe(c)).toEqual([10, 10, 10])
    expect(volumenDe(c)).toBeCloseTo(1000, 3)
    expect(areaDe(c)).toBeCloseTo(600, 3)
  })
  test("la pieza principal deja fuera la tapa acomodada al lado", () => {
    const pieza = cubo(70), tapa = cubo(20, 90)
    expect(medidasDe([...pieza, ...tapa])[0]).toBe(110)
    expect(medidasDe(piezaPrincipal([tapa, pieza]))).toEqual([70, 70, 70])
  })
  test("en modo espiral pesa mucho menos que sólida", () => {
    const c = cubo(70)
    expect(gramosAprox(c, true)).toBeLessThan(gramosAprox(c, false) / 10)
    expect(gramosAprox(c, true)).toBeCloseTo((29400 / 2) * 0.5 / 1000 * 1.24, 3)
  })
})
