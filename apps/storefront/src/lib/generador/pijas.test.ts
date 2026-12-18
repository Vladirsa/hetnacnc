import { describe, expect, test } from "bun:test"
import { pijaHerrajes } from "./componentes"

describe("pijas para los herrajes", () => {
  test("con melamina de 16 mm pide 3.5 × 13 para no traspasar, con 10 % extra", () => {
    const p = pijaHerrajes([16, 16], { bisagras: 2, paresCorredera: 1, escuadras: 0, patas: 4, soportesTubo: 0 })!
    expect(p.nombre).toContain("3.5 × 13 mm")
    expect(p.cantidad).toBe(Math.ceil((8 + 12 + 16) * 1.1))
    expect(p.nota).toContain("2 bisagras × 4")
    expect(p.nota).toContain("1 par de correderas × 12")
  })
  test("con tableros de 18 mm o más pide 3.5 × 16", () => {
    expect(pijaHerrajes([18, 19], { bisagras: 1, paresCorredera: 0, escuadras: 0, patas: 0, soportesTubo: 0 })!.nombre).toContain("3.5 × 16 mm")
  })
  test("con cajones de 12 mm baja a 3.5 × 10 y con tableros más delgados avisa", () => {
    expect(pijaHerrajes([16, 12], { bisagras: 0, paresCorredera: 1, escuadras: 0, patas: 0, soportesTubo: 0 })!.nombre).toContain("3.5 × 10 mm")
    expect(pijaHerrajes([16, 9], { bisagras: 0, paresCorredera: 1, escuadras: 0, patas: 0, soportesTubo: 0 })!.nota).toContain("Ojo")
  })
  test("sin herrajes que atornillar no pide pijas", () => {
    expect(pijaHerrajes([16], { bisagras: 0, paresCorredera: 0, escuadras: 0, patas: 0, soportesTubo: 0 })).toBeNull()
  })
})
