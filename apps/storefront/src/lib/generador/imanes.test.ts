import { describe, expect, it } from "bun:test"

import type { TableroC } from "./componentes"
import { pegar, textoPegado } from "./imanes"

const caja: TableroC[] = [
  { nombre: "Costado izquierdo", plano: "lateral", x0: 0, x1: 18, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Costado derecho", plano: "lateral", x0: 782, x1: 800, y0: 0, y1: 400, z0: 0, z1: 720 },
  { nombre: "Piso", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 400, z0: 0, z1: 18 },
  { nombre: "Techo", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 400, z0: 702, z1: 720 },
  { nombre: "Repisa", plano: "horizontal", x0: 18, x1: 782, y0: 0, y1: 380, z0: 200, z1: 218 },
]

describe("imán", () => {
  it("la repisa se queda al centro del hueco", () => {
    const p = pegar(caja, 4, 2, 1, 145, 12)!
    expect([p.delta, p.que]).toEqual([151, "centro"])
    expect(textoPegado(p)).toBe("al centro del hueco")
  })
  it("se pega al techo sin dejar rendija ni encimarse", () => {
    const p = pegar(caja, 4, 2, 1, 480, 12)!
    expect([218 + p.delta, p.con, p.que]).toEqual([702, "Techo", "pegada"])
  })
  it("el fondo de la repisa se pone al ras del costado", () => {
    const p = pegar(caja, 4, 1, 1, 15, 12)!
    expect([380 + p.delta, p.que]).toEqual([400, "ras"])
  })
  it("la orilla que no se jala no cuenta", () => {
    // se jala el frente (cara menor): el fondo a 20 mm del costado no la atrae
    expect(pegar(caja, 4, 1, 0, -30, 12)).toBeNull()
  })
  it("fuera de alcance, o para separarse de lo que ya toca, no estorba", () => {
    expect(pegar(caja, 4, 2, 1, 60, 12)).toBeNull()
    expect(pegar(caja, 3, 2, 1, 5, 12)).toBeNull()
    expect(pegar(caja, 4, 2, 1, 145, 0)).toBeNull()
  })
  it("lo que se mueve con ella no es referencia", () => {
    expect(pegar(caja, 3, 2, 0, -10, 12, [0, 1])).toBeNull()
  })
  it("nunca jala más de lo que alcanza ni al revés", () => {
    for (let d = -200; d <= 520; d += 5) {
      const p = pegar(caja, 4, 2, 1, d, 12)
      if (p) {
        expect(Math.abs(p.delta - d)).toBeLessThanOrEqual(12)
        expect(Math.sign(p.delta)).toBe(Math.sign(d))
      }
    }
  })
})
