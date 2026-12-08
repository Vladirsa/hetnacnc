import { textoResenaWhatsapp } from "../resena-whatsapp"

describe("textoResenaWhatsapp", () => {
  it("lista hasta 3 productos con su liga y ofrece BAJA", () => {
    const p = [1, 2, 3, 4].map((n) => ({ titulo: `Fresa ${n}`, url: `https://hetnacnc.com/mx/products/f${n}` }))
    const t = textoResenaWhatsapp(p)
    expect(t).toContain("• Fresa 1: https://hetnacnc.com/mx/products/f1")
    expect(t).toContain("Fresa 3")
    expect(t).not.toContain("Fresa 4")
    expect(t).toContain("BAJA")
  })
})
