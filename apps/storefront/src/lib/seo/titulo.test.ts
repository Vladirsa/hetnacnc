import { describe, expect, test } from "bun:test"

import { MAX_TITULO, sinMarcaSiNoCabe } from "./titulo"

describe("títulos que caben en Google", () => {
  test("si cabe con la marca, se queda igual (el layout le pega la marca)", () => {
    expect(sinMarcaSiNoCabe("Vectorizar imagen a DXF y SVG gratis", "HETNA CNC")).toBe("Vectorizar imagen a DXF y SVG gratis")
  })
  test("si con la marca pasa del límite, va sin marca y completo", () => {
    const largo = "Generador de letras y letreros para corte láser y CNC"
    expect(`${largo} | HETNA CNC`.length).toBeGreaterThan(MAX_TITULO)
    expect(sinMarcaSiNoCabe(largo, "HETNA CNC")).toEqual({ absolute: largo })
  })
  test("justo en el límite todavía lleva la marca", () => {
    const t = "x".repeat(MAX_TITULO - " | HETNA CNC".length)
    expect(sinMarcaSiNoCabe(t, "HETNA CNC")).toBe(t)
    expect(sinMarcaSiNoCabe(t + "x", "HETNA CNC")).toEqual({ absolute: t + "x" })
  })
  test("no toca títulos que ya vienen armados ni vacíos", () => {
    const armado = { absolute: "Talleres CNC en Puebla | HETNA" }
    expect(sinMarcaSiNoCabe(armado)).toBe(armado)
    expect(sinMarcaSiNoCabe(undefined)).toBeUndefined()
    expect(sinMarcaSiNoCabe("")).toBe("")
  })
})
