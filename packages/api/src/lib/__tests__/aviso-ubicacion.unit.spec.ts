import { DESDE, correoUbicacion, faltaUbicacion, loteAvisoUbicacion } from "../aviso-ubicacion"
import { perfilInicial } from "../cuenta-taller"
import { faltantesPerfil } from "../datos-faltantes"
import { FUERA_DE_MEXICO, ubicacionRegistro } from "../estado-mx"

describe("ubicación obligatoria en el registro", () => {
  it("pide ciudad y un estado de México", () => {
    for (const b of [{}, { ciudad: "Apizaco" }, { estado_mx: "Tlaxcala" }, { ciudad: "  ", estado_mx: "Tlaxcala" }, { ciudad: "Austin", estado_mx: "Texas" }]) {
      expect(ubicacionRegistro(b)).toHaveProperty("error")
    }
    expect(ubicacionRegistro({ ciudad: " Apizaco ", estado_mx: "tlaxcala" })).toEqual({ ciudad: "Apizaco", estado_mx: "Tlaxcala" })
  })
  it("quien está fuera de México lo dice, sin estado inventado", () => {
    const r = ubicacionRegistro({ ciudad: "Medellín, Colombia", estado_mx: FUERA_DE_MEXICO }) as any
    expect(r).toEqual({ ciudad: "Medellín, Colombia", estado_mx: FUERA_DE_MEXICO })
    const perfil = perfilInicial({ email: "a@b.c", password: "x", nombre_taller: "T", ...r })
    expect(perfil).toMatchObject({ ciudad: "Medellín, Colombia", fuera_mx: true })
    expect(perfil).not.toHaveProperty("estado")
    expect(faltaUbicacion(perfil)).toBe(false)
    expect(faltantesPerfil(perfil)).not.toContain("estado y ciudad")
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
