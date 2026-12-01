import { receptorCfdi, tipoReceptor } from "../cotizador-cfdi"

describe("receptor de la factura", () => {
  const hoy = new Date("2026-12-01T03:00:00Z") // 30 nov 21:00 en México

  it("público en general: XAXX, 616, S01 y factura global del día (mes de México)", () => {
    const r = receptorCfdi({ tipo_receptor: "publico" }, hoy)
    expect(r.customer).toEqual({ legal_name: "PUBLICO EN GENERAL", tax_id: "XAXX010101000", tax_system: "616" })
    expect(r.customer).not.toHaveProperty("address")
    expect(r.uso).toBe("S01")
    expect(r.global).toEqual({ periodicity: "day", months: "11", year: 2026 })
  })

  it("público en general con el nombre del cliente: sin global", () => {
    const r = receptorCfdi({ rfc: "xaxx010101000", razon_social: "juan pérez", uso: "G03", regimen: "612" }, hoy)
    expect(r.tipo).toBe("publico")
    expect(r.customer.legal_name).toBe("JUAN PÉREZ")
    expect(r.uso).toBe("S01")
    expect(r.global).toBeNull()
  })

  it("extranjero: país ISO-3, id fiscal opcional, 616 y S01", () => {
    const r = receptorCfdi({ tipo_receptor: "extranjero", razon_social: "Acme Inc", pais: "usa", id_fiscal: "12-3456789", cp: "78501", correo: "A@B.COM" }, hoy)
    expect(r.customer).toEqual({
      legal_name: "ACME INC",
      tax_id: "12-3456789",
      tax_system: "616",
      address: { country: "USA", zip: "78501" },
      email: "a@b.com",
    })
    expect(r.uso).toBe("S01")
    expect(r.guardar.rfc).toBe("XEXX010101000")
    const sinId = receptorCfdi({ tipo_receptor: "extranjero", razon_social: "Acme", pais: "CAN" })
    expect(sinId.customer).not.toHaveProperty("tax_id")
    expect((sinId.customer as any).address).toEqual({ country: "CAN" })
  })

  it("extranjero sin nombre o con país México: error claro", () => {
    expect(() => receptorCfdi({ tipo_receptor: "extranjero", pais: "USA" })).toThrow(/nombre/)
    expect(() => receptorCfdi({ tipo_receptor: "extranjero", razon_social: "X", pais: "MEX" })).toThrow(/país/)
    expect(() => receptorCfdi({ tipo_receptor: "extranjero", razon_social: "X", pais: "" })).toThrow(/país/)
  })

  it("nacional: igual que antes", () => {
    const r = receptorCfdi({ rfc: "abc010101ab1", razon_social: "Taller SA", cp: "90300", regimen: "601", uso: "G03" })
    expect(r.customer).toEqual({ legal_name: "TALLER SA", tax_id: "ABC010101AB1", tax_system: "601", address: { zip: "90300" } })
    expect(r.uso).toBe("G03")
    expect(() => receptorCfdi({ rfc: "MAL", razon_social: "X", cp: "90300", regimen: "601" })).toThrow(/RFC/)
    expect(() => receptorCfdi({ rfc: "ABC010101AB1", razon_social: "X", cp: "903", regimen: "601" })).toThrow(/postal/)
  })

  it("tipo por RFC cuando la app vieja no manda tipo_receptor", () => {
    expect(tipoReceptor({ rfc: "XEXX010101000" })).toBe("extranjero")
    expect(tipoReceptor({ rfc: "ABC010101AB1" })).toBe("nacional")
  })
})
