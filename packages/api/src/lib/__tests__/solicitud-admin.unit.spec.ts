jest.mock("../difusion", () => ({ difundirSolicitud: jest.fn(async () => 7) }))
jest.mock("../resend", () => ({ sendEmail: jest.fn(async () => ({ sent: true })) }))
jest.mock("../seguimiento", () => ({ asegurarSeguimiento: jest.fn(), cambiarEtapa: jest.fn() }))
jest.mock("../licitacion-privacidad", () => ({ asegurarPrivacidad: jest.fn(), leerPrivacidad: () => ({}) }))
jest.mock("../licitacion-propuesta", () => ({ asegurarPropuestaFormal: jest.fn() }))
jest.mock("../solicitud-whatsapp", () => ({ confirmarSolicitudWhatsapp: jest.fn(async () => true) }))

import { crearSolicitudAdmin, faltantes, numeroWa } from "../solicitud-admin"
const { sendEmail } = require("../resend")
const { confirmarSolicitudWhatsapp } = require("../solicitud-whatsapp")

function knexFalso() {
  const insertados: any[] = []
  const k: any = () => ({
    insert: (fila: any) => ({ returning: async () => { const f = { ...fila, folio: 123 }; insertados.push(f); return [f] } }),
  })
  k.schema = { hasColumn: async () => true }
  k.insertados = insertados
  return k
}

describe("solicitud capturada en el dashboard", () => {
  beforeEach(() => jest.clearAllMocks())

  it("pide nombre, un medio de contacto y qué necesita", () => {
    expect(faltantes({ nombre: "", descripcion: "" })).toEqual(["el nombre del cliente", "su correo o su WhatsApp (10 dígitos)", "qué necesita (al menos una frase)"])
    expect(faltantes({ nombre: "Ana", whatsapp: "222 123 4567", descripcion: "Celosía de acero 90x200" })).toEqual([])
    expect(faltantes({ nombre: "Ana", email: "mal", descripcion: "Celosía de acero 90x200" })).toEqual(["un correo válido"])
  })

  it("completa el número de México con 52", () => {
    expect(numeroWa("222 123 4567")).toBe("522221234567")
    expect(numeroWa("+52 1 222 123 4567")).toBe("522221234567")
    expect(numeroWa("123")).toBe("")
  })

  it("la registra abierta, la manda a talleres y avisa al cliente", async () => {
    const knex = knexFalso()
    const r: any = await crearSolicitudAdmin(knex, null, { nombre: "Ana", email: "ana@ejemplo.com", whatsapp: "2221234567", estado_mx: "Puebla", descripcion: "Celosía de acero 90x200", avisar_whatsapp: true })
    expect(r.ok).toBe(true)
    expect(r.avisados).toBe(7)
    expect(r.correo).toBe(true)
    expect(r.whatsapp).toBe(true)
    const f = knex.insertados[0]
    expect(f.estado).toBe("abierta")
    expect(f.contacto.whatsapp).toBe("522221234567")
    expect(f.trabajo.estado_mx).toBe("Puebla")
    expect(f.wa_confirmada_en).toBeNull()
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it("sin palomita de WhatsApp no le escribe (ni el job después)", async () => {
    const knex = knexFalso()
    const r: any = await crearSolicitudAdmin(knex, null, { nombre: "Ana", whatsapp: "2221234567", descripcion: "Celosía de acero 90x200", avisar_whatsapp: false })
    expect(r.whatsapp).toBe(false)
    expect(confirmarSolicitudWhatsapp).not.toHaveBeenCalled()
    expect(knex.insertados[0].wa_confirmada_en).toBeInstanceOf(Date)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it("con datos incompletos no registra nada", async () => {
    const knex = knexFalso()
    const r: any = await crearSolicitudAdmin(knex, null, { nombre: "", descripcion: "x" })
    expect(r.ok).toBe(false)
    expect(knex.insertados).toHaveLength(0)
  })
})
