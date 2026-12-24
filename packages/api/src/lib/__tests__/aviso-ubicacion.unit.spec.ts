import { DESDE, correoUbicacion, faltaUbicacion, loteAvisoUbicacion } from "../aviso-ubicacion"
import { ubicacionRegistro } from "../estado-mx"

describe("ubicación obligatoria en el registro", () => {
  it("pide ciudad y un estado de México", () => {
    for (const b of [{}, { ciudad: "Apizaco" }, { estado_mx: "Tlaxcala" }, { ciudad: "  ", estado_mx: "Tlaxcala" }, { ciudad: "Austin", estado_mx: "Texas" }]) {
      expect(ubicacionRegistro(b)).toHaveProperty("error")
    }
    expect(ubicacionRegistro({ ciudad: " Apizaco ", estado_mx: "tlaxcala" })).toEqual({ ciudad: "Apizaco", estado_mx: "Tlaxcala" })
  })
  it("al proveedor de otro país no se le pide estado", () => {
    expect(ubicacionRegistro({ ciudad: "Shenzhen, China", servicios: ["proveedor_extranjero"] })).toEqual({ ciudad: "Shenzhen, China", estado_mx: "" })
  })
})

describe("aviso: pon tu ubicación", () => {
  afterEach(() => { delete process.env.AVISO_UBICACION })
  it("sólo a quien no sale en el mapa", () => {
    expect(faltaUbicacion(null)).toBe(true)
    expect(faltaUbicacion({ ciudad: "Apizaco" })).toBe(true)
    expect(faltaUbicacion({ estado: "nuevo leon" })).toBe(false)
    expect(faltaUbicacion({ importacion: { pais: "China" } })).toBe(false)
  })
  it("lleva directo a «Ubicación» y escapa el nombre", () => {
    const html = correoUbicacion("Taller <Uno>")
    expect(html).toContain("/perfil-taller#ubicacion")
    expect(html).not.toContain("<Uno>")
  })
  it("no manda nada antes de la fecha ni apagado", async () => {
    const knex: any = () => { throw new Error("no debía consultar") }
    expect(await loteAvisoUbicacion(knex, null, { ahora: new Date(DESDE.getTime() - 1000) })).toEqual({ enviados: 0 })
    process.env.AVISO_UBICACION = "off"
    expect(await loteAvisoUbicacion(knex, null, { ahora: DESDE })).toEqual({ enviados: 0 })
  })
})
