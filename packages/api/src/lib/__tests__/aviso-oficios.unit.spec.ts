import { correoOficios, SERVICIOS_OFICIO, tieneOficios } from "../aviso-oficios"

describe("aviso para marcar oficios", () => {
  it("cuenta como marcado un oficio o un servicio de oficio", () => {
    expect(tieneOficios(null)).toBe(false)
    expect(tieneOficios({ servicios: ["Corte láser"] })).toBe(false)
    expect(tieneOficios({ oficios: ["Herrero"] })).toBe(true)
    expect(tieneOficios({ servicios: ["Diseño gráfico y vectores"] })).toBe(true)
  })
  it("la lista coincide con la de la tienda", () => {
    const { readFileSync } = require("fs")
    const tienda = readFileSync(require("path").join(__dirname, "../../../../../apps/storefront/src/lib/hetna/oficios.ts"), "utf8")
    for (const s of SERVICIOS_OFICIO) expect(tienda).toContain(`"${s}"`)
  })
  it("el correo lleva al panel y al directorio, sin HTML del nombre", () => {
    const html = correoOficios("Taller <Uno>")
    expect(html).toContain("/perfil-taller")
    expect(html).toContain("/mx/artesanos")
    expect(html).not.toContain("<Uno>")
  })
})
