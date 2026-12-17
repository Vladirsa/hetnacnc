import { textoEtapaWhatsapp, textoNotaWhatsapp } from "../aviso-pedido-whatsapp"

const s = { folio: 11, token: "tok", propuesta_elegida: null as string | null }

describe("avisos del pedido por WhatsApp", () => {
  it("cada etapa que le importa al cliente lleva su liga", () => {
    for (const e of ["en_revision", "enviada_talleres", "aceptada", "en_produccion", "entregada", "cancelada"] as const) {
      const t = textoEtapaWhatsapp(s, e)
      expect(t).toContain("HET-00011")
      expect(t).toContain("/mx/cotizar/propuestas/tok")
    }
  })
  it("nueva y cotizada no se avisan aquí (ya las cubren otros mensajes)", () => {
    expect(textoEtapaWhatsapp(s, "nueva")).toBe("")
    expect(textoEtapaWhatsapp(s, "cotizada")).toBe("")
  })
  it("la entrega dice paquetería y guía", () => {
    const t = textoEtapaWhatsapp(s, "entregada", { extra: { paqueteria: "DHL", guia: "123" } })
    expect(t).toContain("Paquetería: DHL")
    expect(t).toContain("Guía: 123")
  })
  it("no le repite al cliente lo que él mismo hizo", () => {
    expect(textoEtapaWhatsapp(s, "aceptada", { nota: "Elegiste la propuesta de X.", actor: "cliente" })).not.toContain("Elegiste")
  })
  it("la opinión en Google sólo al cerrar con un taller elegido", () => {
    process.env.SOLICITUD_RESENA_GOOGLE = "https://g.page/r/hetna/review"
    expect(textoEtapaWhatsapp(s, "entregada")).not.toContain("g.page")
    expect(textoEtapaWhatsapp(s, "cerrada")).not.toContain("g.page")
    const c = textoEtapaWhatsapp({ ...s, propuesta_elegida: "p1" }, "cerrada")
    expect(c).toContain("g.page")
    // La liga de HETNA va antes que la de Google (WhatsApp arma la vista previa con la primera)
    expect(c.indexOf("/mx/cotizar/propuestas/tok")).toBeLessThan(c.indexOf("g.page"))
    delete process.env.SOLICITUD_RESENA_GOOGLE
  })
  it("los avances del taller llegan con su liga", () => {
    const t = textoNotaWhatsapp(s, "taller", "Ya cortamos las piezas")
    expect(t).toContain("El taller le manda un avance")
    expect(t).toContain("Ya cortamos las piezas")
  })
})
