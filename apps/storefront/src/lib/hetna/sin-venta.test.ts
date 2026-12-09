import { describe, expect, test } from "bun:test"
import { sinVenta } from "./sin-venta"

describe("sinVenta", () => {
  test("fresa sin fresas reales en los títulos", () => {
    expect(sinVenta("fresa para acrílico", ["Organizador de fresas y brocas", "Cortador de galletas"])).toBe("fresas ni herramienta de corte")
  })
  test("si hay un producto que es fresa, no avisa", () => {
    expect(sinVenta("fresa", ["Fresa recta 1/8"])).toBeNull()
  })
  test("router cnc y hoja mdf", () => {
    expect(sinVenta("router cnc", [])).toBe("máquinas CNC")
    expect(sinVenta("hoja mdf", ["Plantilla DXF"])).toContain("material en hoja")
  })
  test("búsquedas normales no avisan", () => {
    expect(sinVenta("llavero", [])).toBeNull()
  })
})
