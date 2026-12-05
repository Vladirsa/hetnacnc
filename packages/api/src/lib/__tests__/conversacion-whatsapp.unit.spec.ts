import { pideLiga } from "../conversacion-whatsapp"
import { combinar, faltantes, llevaPersonalizacion } from "../solicitud-conversacion"

describe("conversación taller ↔ cliente por WhatsApp (demo HET-00009)", () => {
  it("reconoce cuando el cliente pide la liga o no puede entrar", () => {
    expect(pideLiga("me pasa la liga por favor")).toBe(true)
    expect(pideLiga("ya no puedo entrar")).toBe(true)
    expect(pideLiga("no me deja abrir")).toBe(true)
    expect(pideLiga("quiero ver mi solicitud")).toBe(true)
    expect(pideLiga("HET-00009")).toBe(true)
    // No confunde respuestas normales de la plática
    expect(pideLiga("mi pedido es de 20 piezas en MDF de 6 mm")).toBe(false)
    expect(pideLiga("sí, la quiero lijada")).toBe(false)
  })
  it("pide texto, letra y referencia cuando el trabajo lleva grabado", () => {
    const t = { descripcion: "Tabla de picar con grabado de nombre", medidas: "30x20 cm", material: "parota 2 cm", cantidad: "1", archivos: [{ nombre: "a.png" }], fecha: "15 dic", ciudad: "Puebla", acabado: "aceite" }
    expect(llevaPersonalizacion(t)).toBe(true)
    expect(faltantes(t)).toEqual(["personalizacion"])
    expect(faltantes({ ...t, personalizacion: "«Familia López», letra cursiva" })).toEqual([])
    expect(llevaPersonalizacion({ descripcion: "Placas de acero para base" })).toBe(false)
  })
  it("guarda la personalización que dio el cliente", () => {
    const { trabajo, cambios } = combinar({ descripcion: "Tabla" }, { personalizacion: "Texto: «Feliz Navidad», letra Great Vibes" })
    expect(trabajo.personalizacion).toContain("Feliz Navidad")
    expect(cambios.join(" ")).toContain("personalizacion")
  })
})
