import { describe, expect, test } from "bun:test"
import { aviso3d, datos3d, linea3d } from "./datos-3d"

describe("datos-3d (ronda 13)", () => {
  test("lee gramos y volumen válidos", () => {
    expect(datos3d({ gramos: "12.5", volumen_cm3: "10,2" })).toEqual({ gramos: 12.5, volumenCm3: 10.2 })
  })
  test("ignora basura y negativos", () => {
    expect(datos3d({ gramos: "abc", volumen_cm3: "-3" })).toEqual({})
  })
  test("línea y aviso", () => {
    expect(linea3d({ gramos: 12.4 })).toBe("Dato del generador: ≈ 12 g de material.")
    expect(linea3d({})).toBe("")
    expect(aviso3d({})).toContain("Precio a confirmar")
    expect(aviso3d({ gramos: 5 })).toContain("peso real")
  })
})
