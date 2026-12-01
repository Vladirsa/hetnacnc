import { textoSeguimiento } from "../seguimiento-cotizacion"

const s = { folio: 7, token: "tok123", contacto: { nombre: "Eréndira López", whatsapp: "522221234567" }, trabajo: { descripcion: "Barras de aluminio cortadas a 30 cm para un proyecto de muebles de exterior con acabado" } }

describe("seguimiento de cotizaciones por WhatsApp", () => {
  it("saluda, da el folio y pregunta si ya le resolvieron", () => {
    const t = textoSeguimiento(s, 0)
    expect(t).toMatch(/^Hola Eréndira, ¿qué tal\? ¿Cómo está\? Soy del equipo de HETNA CNC/)
    expect(t).toContain("HET-")
    expect(t).toMatch(/¿Ya le resolvieron\?/)
    expect(t).toMatch(/talleres cercanos/)
    expect(t).not.toContain("propuesta")
  })
  it("si ya tiene propuestas, se las recuerda con su liga", () => {
    const t = textoSeguimiento(s, 2)
    expect(t).toContain("2 propuestas")
    expect(t).toContain("tok123")
  })
})
