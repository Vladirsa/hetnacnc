import { describe, expect, it } from "bun:test"
import { comentariosEnIngles } from "./gcode-en"

describe("comentariosEnIngles", () => {
  it("traduce sólo comentarios", () => {
    const g = "(1. Corte de pieza)\n(Herramienta T1: fresa 3.175 mm)\nG1 X10 Y0 F1200"
    expect(comentariosEnIngles(g)).toBe("(1. Part cutout)\n(Tool T1: bit 3.175 mm)\nG1 X10 Y0 F1200")
  })
})
