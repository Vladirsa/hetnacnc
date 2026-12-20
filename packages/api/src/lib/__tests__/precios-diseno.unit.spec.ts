import { CREDITOS_BIENVENIDA, CREDITOS_MUEBLE, creditosDescarga, herramientaConPlan, planIncluyeDescargas } from "../precios-diseno"
import { PRECIO_CREDITO_MXN } from "../creditos-compra"

describe("precio de bajar un diseño (B4)", () => {
  it("cada diseño (mueble suelto, proyecto o cocina) $50, sin importar las piezas", () => {
    expect(creditosDescarga("mueble", 12) * PRECIO_CREDITO_MXN).toBe(50)
    expect(creditosDescarga("mueble", 400) * PRECIO_CREDITO_MXN).toBe(50)
    expect(creditosDescarga("cocina", 30) * PRECIO_CREDITO_MXN).toBe(50)
    expect(creditosDescarga("cocina", 900) * PRECIO_CREDITO_MXN).toBe(50)
  })
  it("molduras y tallados no cambian", () => {
    expect(creditosDescarga("moldura", 1)).toBe(1)
    expect(creditosDescarga("tallado", 1)).toBe(2)
  })
  it("sólo los planes de pago incluyen la descarga", () => {
    for (const p of ["taller", "pro", "industrial", "Pro"]) expect(planIncluyeDescargas(p)).toBe(true)
    for (const p of ["gratis", "prueba", "", null, undefined]) expect(planIncluyeDescargas(p)).toBe(false)
  })
  it("el plan sólo cubre muebles y cocinas, no molduras ni tallados", () => {
    expect(herramientaConPlan("mueble")).toBe(true)
    expect(herramientaConPlan("cocina")).toBe(true)
    expect(herramientaConPlan("moldura")).toBe(false)
    expect(herramientaConPlan("tallado")).toBe(false)
  })
})

describe("regalo de bienvenida", () => {
  it("alcanza para bajar un diseño", () => {
    if (process.env.CREDITOS_BIENVENIDA === undefined) {
      expect(CREDITOS_BIENVENIDA).toBeGreaterThanOrEqual(CREDITOS_MUEBLE)
    }
  })
})
