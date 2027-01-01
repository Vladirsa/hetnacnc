import { detectarContacto, nombrarContacto } from "../pdf-contacto"

describe("datos de contacto en el PDF del taller", () => {
  it("encuentra teléfono, correo, WhatsApp, redes y página", () => {
    expect(detectarContacto("WhatsApp 81 1234 5678")).toEqual(["telefono", "whatsapp"])
    expect(detectarContacto("Tel. (222) 707-6014")).toEqual(["telefono"])
    expect(detectarContacto("+52 1 55 1234 5678")).toEqual(["telefono"])
    expect(detectarContacto("ventas@taller.mx")).toEqual(["correo"])
    expect(detectarContacto("Instagram @taller")).toEqual(["redes"])
    expect(detectarContacto("www.taller.mx")).toEqual(["pagina"])
  })

  it("no confunde precios, medidas, folios ni fechas con teléfonos", () => {
    expect(detectarContacto("Cotización HET-00014 Total $5,436.68")).toEqual([])
    expect(detectarContacto("Medidas 1,257 × 345 × 397 mm")).toEqual([])
    expect(detectarContacto("Pieza 39.7 x 39.7 cm, pared 5 mm, 10% relleno")).toEqual([])
    expect(detectarContacto("Folio 20261231, fecha 2026-12-31")).toEqual([])
  })

  it("nombra lo que encontró", () => {
    expect(nombrarContacto(["telefono", "correo", "whatsapp"])).toBe("teléfono, correo y WhatsApp")
    expect(nombrarContacto(["telefono"])).toBe("teléfono")
  })
})
