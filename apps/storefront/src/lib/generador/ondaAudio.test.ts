import { describe, expect, it } from "bun:test"

import { PICOS_ONDA, aBarras, codificarPicos, leerPicos, ondaDeMuestra, picosDeAudio } from "./ondaAudio"

/** Un audio de prueba: silencio, un tono fuerte, un tono bajito y silencio. */
function audio(hz = 8000): Float32Array {
  const a = new Float32Array(hz * 4)
  for (let i = hz; i < 2 * hz; i++) a[i] = 0.8 * Math.sin(i * 0.3)
  for (let i = 2 * hz; i < 3 * hz; i++) a[i] = 0.2 * Math.sin(i * 0.3)
  return a
}

describe("onda de un audio", () => {
  it("quita el silencio de las orillas y deja el pico más alto en 1", () => {
    const p = picosDeAudio([audio()])
    expect(p).toHaveLength(PICOS_ONDA)
    expect(Math.max(...p)).toBeCloseTo(1, 5)
    // sin el silencio, la primera mitad es el tono fuerte y la segunda el bajito
    expect(p[10]).toBeGreaterThan(0.9)
    expect(p[PICOS_ONDA - 10]).toBeGreaterThan(0.4)
    expect(p[PICOS_ONDA - 10]).toBeLessThan(0.6)
    expect(p.every((x) => x >= 0 && x <= 1)).toBe(true)
  })

  it("con dos canales mide los dos, y aguanta que uno sea más corto", () => {
    const a = audio(), p = picosDeAudio([a, a.subarray(0, a.length - 100)])
    expect(p).toHaveLength(PICOS_ONDA)
    expect(Math.max(...p)).toBeCloseTo(1, 5)
  })

  it("un audio vacío o en silencio no da onda", () => {
    expect(picosDeAudio([])).toEqual([])
    expect(picosDeAudio([new Float32Array(0)])).toEqual([])
    expect(picosDeAudio([new Float32Array(5000)])).toEqual([])
  })

  it("los picos se guardan como texto y se leen de vuelta", () => {
    const p = picosDeAudio([audio()]), s = codificarPicos(p), q = leerPicos(s)
    expect(s).toMatch(/^\d+$/)
    expect(s).toHaveLength(2 * PICOS_ONDA)
    expect(q).toHaveLength(PICOS_ONDA)
    q.forEach((x, i) => expect(Math.abs(x - p[i])).toBeLessThan(0.006))
  })

  it("lo que no son picos se ignora, y nunca se leen más de la cuenta", () => {
    expect(leerPicos("")).toEqual([])
    expect(leerPicos("hola")).toEqual([])
    expect(leerPicos("9".repeat(5000))).toHaveLength(PICOS_ONDA)
    expect(codificarPicos([NaN, -3, 7])).toBe("000099")
  })

  it("las barras toman lo más alto de su tramo", () => {
    expect(aBarras([0.1, 0.9, 0.2, 0.3], 2)).toEqual([0.9, 0.3])
    expect(aBarras([], 12)).toEqual([])
    const m = ondaDeMuestra()
    expect(m).toHaveLength(PICOS_ONDA)
    expect(aBarras(m, 40)).toHaveLength(40)
    expect(ondaDeMuestra()).toEqual(m)
  })
})
