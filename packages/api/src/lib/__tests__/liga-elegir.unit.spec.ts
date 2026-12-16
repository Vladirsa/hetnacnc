import { ligaCotizarTaller, ligaElegir, ligaPropuestas } from "../licitacion"

describe("ligas directas de propuestas", () => {
  it("el aviso al cliente abre la confirmación de esa propuesta", () => {
    expect(ligaElegir("tok123", "prop_01ABC")).toBe(`${ligaPropuestas("tok123")}?elegir=prop_01ABC`)
  })

  it("sin id de propuesta cae a la comparación normal", () => {
    expect(ligaElegir("tok123")).toBe(ligaPropuestas("tok123"))
    expect(ligaElegir("tok123", null)).toBe(ligaPropuestas("tok123"))
  })

  it("escapa el id", () => {
    expect(ligaElegir("t", "a b&c")).toContain("?elegir=a%20b%26c")
  })

  it("el correo al taller abre el formulario de esa solicitud", () => {
    expect(ligaCotizarTaller("sol_9")).toMatch(/\/solicitudes\?cotizar=sol_9$/)
  })
})
