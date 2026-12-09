import { describe, expect, it } from "bun:test"
import { comentariosAscii, comentariosEnIngles } from "./gcode-en"

describe("comentariosEnIngles", () => {
  it("traduce sólo comentarios", () => {
    const g = "(1. Corte de pieza)\n(Herramienta T1: fresa 3.175 mm)\nG1 X10 Y0 F1200"
    expect(comentariosEnIngles(g)).toBe("(1. Part cutout)\n(Tool T1: bit 3.175 mm)\nG1 X10 Y0 F1200")
  })
})

describe("comentariosAscii", () => {
  it("quita acentos sólo en comentarios", () => {
    const g = "(T4 Cónica de bola R0.8, 15°)\nG1 X1"
    expect(comentariosAscii(g)).toBe("(T4 Conica de bola R0.8, 15 deg)\nG1 X1")
  })
})
