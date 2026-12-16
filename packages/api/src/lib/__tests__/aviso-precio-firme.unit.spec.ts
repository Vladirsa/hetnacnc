import { correoPrecioFirme, haceServicioPF } from "../aviso-precio-firme"

describe("invitación al precio firme", () => {
  it("sólo talleres con servicios que tienen precio firme", () => {
    expect(haceServicioPF({ servicios: ["Corte láser CO2"] })).toBe(true)
    expect(haceServicioPF({ servicios: ["Impresión 3D"] })).toBe(true)
    expect(haceServicioPF({ servicios: ["Router CNC"] })).toBe(true)
    expect(haceServicioPF({ servicios: ["Herrería", "Pintura"] })).toBe(false)
    expect(haceServicioPF({})).toBe(false)
  })

  it("el correo lleva al panel y no promete descuentos", () => {
    const c = correoPrecioFirme("Taller <Uno>")
    expect(c.html).toContain("/precio-firme")
    expect(c.html).toContain("Taller &lt;Uno&gt;")
    expect(c.html).not.toMatch(/descuento|gratis por/i)
  })
})
