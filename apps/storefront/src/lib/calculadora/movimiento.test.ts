import { describe, expect, test } from "bun:test"

import { contarEsquinas, tiempoRecorrido, tiempoTramo } from "./movimiento"

describe("tiempo real de un recorrido (perfil trapezoidal)", () => {
  test("con aceleración infinita es distancia ÷ velocidad", () => {
    expect(tiempoTramo(1000, 100, Infinity)).toBeCloseTo(10, 9)
    expect(tiempoTramo(1000, 100, 0)).toBeCloseTo(10, 9)
  })
  test("tramo largo desde parado: L/v + v/a (resultado de libro)", () => {
    // 1 m a 100 mm/s con 1000 mm/s²: 10 s de crucero + 0.1 s de acelerar y frenar
    expect(tiempoTramo(1000, 100, 1000)).toBeCloseTo(10.1, 9)
  })
  test("tramo corto: nunca alcanza el avance (perfil triangular, t = 2·√(L/a))", () => {
    // 4 mm con 1000 mm/s²: pico de 63 mm/s, 0.1265 s
    expect(tiempoTramo(4, 200, 1000)).toBeCloseTo(2 * Math.sqrt(4 / 1000), 9)
  })
  test("los dos casos coinciden justo en el límite", () => {
    const v = 120, a = 900, d = (v * v) / (2 * a)
    expect(tiempoTramo(2 * d - 1e-9, v, a)).toBeCloseTo(tiempoTramo(2 * d + 1e-9, v, a), 6)
  })
  test("la distancia recorrida cuadra: integrar el perfil devuelve el largo", () => {
    const v = 150, a = 800, ve = 10, L = 60
    const d = (v * v - ve * ve) / (2 * a)
    const tAcel = (v - ve) / a
    const crucero = L - 2 * d
    expect(crucero).toBeGreaterThan(0)
    expect(2 * tAcel + crucero / v).toBeCloseTo(tiempoTramo(L, v, a, ve), 9)
  })
  test("nunca es más rápido que distancia ÷ velocidad, y más esquinas = más tiempo", () => {
    let antes = 0
    for (const esquinas of [1, 4, 20, 100, 500]) {
      const r = tiempoRecorrido({ longitud: 2000, esquinas, avance: 6000, aceleracion: 1000, velEsquina: 8 })
      expect(r.segundos).toBeGreaterThanOrEqual(2000 / 100)
      expect(r.segundos).toBeGreaterThan(antes)
      expect(r.factor).toBeGreaterThanOrEqual(1)
      antes = r.segundos
    }
  })
  test("más aceleración = menos tiempo", () => {
    const lento = tiempoRecorrido({ longitud: 1000, esquinas: 40, avance: 8000, aceleracion: 400 })
    const rapido = tiempoRecorrido({ longitud: 1000, esquinas: 40, avance: 8000, aceleracion: 2500 })
    expect(rapido.segundos).toBeLessThan(lento.segundos)
  })
  test("cuadrado de 100 mm: 4 tramos de 100 mm", () => {
    const r = tiempoRecorrido({ longitud: 400, esquinas: 4, avance: 6000, aceleracion: 1000 })
    expect(r.segundos).toBeCloseTo(4 * (100 / 100 + 100 / 1000), 9)
    expect(r.alcanzaAvance).toBe(true)
  })
})

describe("esquinas de un contorno", () => {
  test("un cuadrado tiene 4", () => {
    expect(contarEsquinas([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])).toBe(4)
  })
  test("un círculo de 72 tramitos no tiene esquinas: sólo su arranque", () => {
    const c = Array.from({ length: 72 }, (_, i) => ({ x: Math.cos((i * 2 * Math.PI) / 72), y: Math.sin((i * 2 * Math.PI) / 72) }))
    expect(contarEsquinas(c)).toBe(1)
  })
  test("una L abierta tiene 1", () => {
    expect(contarEsquinas([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], false)).toBe(1)
  })
})
