import { describe, expect, test } from "bun:test"
import { estimarLed, estimarMaquinado, metalDeNombre } from "./referencias-dueno"

describe("referencias del dueño", () => {
  test("LED de un letrero de 600×300 mm", () => {
    const r = estimarLed(600, 300, 1)!
    // 1.8 m: 108–216 + 250–600 + 300–800
    expect(Math.round(r.min)).toBe(658)
    expect(Math.round(r.max)).toBe(1616)
  })
  test("maquinado de aluminio 100×50×20 mm, 1 pieza", () => {
    const r = estimarMaquinado(100, 50, 20, "aluminio", 1)!
    expect(r.min).toBeGreaterThan(500)
    expect(r.max).toBeGreaterThan(r.min)
  })
  test("metal", () => {
    expect(metalDeNombre("Aluminio 6061")).toBe("aluminio")
    expect(metalDeNombre("Acero inoxidable")).toBe(null)
    expect(metalDeNombre("Acero 1018")).toBe("acero")
  })
})
