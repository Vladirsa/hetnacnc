// Una solicitud con taller elegido no se reabre por WhatsApp (falla 28, auditoría del 25 dic 2026).
import { knexFalso } from "./bases-falsas"

let resultado = "no_resuelto"
let mientrasPiensa: () => void = () => undefined
const enviados: string[] = []
const difundidas: any[] = []
jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: class {
    beta = {
      messages: {
        create: async () => {
          mientrasPiensa()
          return { content: [{ type: "text", text: JSON.stringify({ resultado, respuesta: "Ya la comparto con más talleres." }) }] }
        },
      },
    }
  },
}))
jest.mock("../whatsapp", () => ({ normalizarNumero: (n: string) => n, enviarTexto: async (_n: string, t: string) => void enviados.push(t) }))
jest.mock("../whatsapp-bot", () => ({ asegurar: async () => undefined, guardarMsg: async () => undefined }))
jest.mock("../difusion", () => ({ difundirSolicitud: async (_k: any, _l: any, s: any) => (difundidas.push(s), 3), publicarSolicitudEnRedes: async () => undefined, sePuedeDifundir: () => false }))
jest.mock("../licitacion-ampliar", () => ({ talleresDeRonda: async () => ["a", "b", "c"] }))
jest.mock("../seguimiento", () => ({ anotar: async () => undefined }))
jest.mock("../social-telegram", () => ({ mandarPrivado: async () => undefined }))

import { T_SOLICITUD } from "../licitacion"
import { atenderRespuestaSeguimiento, sePuedeEscalar } from "../seguimiento-cotizacion"

const N = "5212461234567"
const sol = (x: any = {}) => ({
  id: "s1", folio: 12, token: "t", modo: "abierta", estado: "abierta", etapa: "cotizada", propuesta_elegida: null, contacto: { whatsapp: N }, trabajo: {},
  seg_wa_en: new Date(Date.now() - 3600e3), seg_wa_respuesta_en: null, ...x,
})
const correr = async (s: any) => {
  const b = knexFalso({ [T_SOLICITUD]: [s] })
  const r = await atenderRespuestaSeguimiento(b.knex, { numero: N, texto: "pues ahí vamos" })
  return { r, s: b.tablas[T_SOLICITUD][0] }
}
beforeEach(() => {
  enviados.length = difundidas.length = 0
  resultado = "no_resuelto"
  mientrasPiensa = () => undefined
})

describe("respuesta al seguimiento por WhatsApp", () => {
  it("sin taller: amplía el plazo y la manda a más talleres", async () => {
    const { r, s } = await correr(sol({ estado: "cerrada" }))
    expect(r).toBe(true)
    expect(s.estado).toBe("abierta")
    expect(difundidas).toHaveLength(1)
    expect(enviados).toHaveLength(1)
  })

  it.each([
    ["elegida", { estado: "elegida", propuesta_elegida: "p1", etapa: "aceptada" }],
    ["pagada", { estado: "pagada", propuesta_elegida: "p1", etapa: "en_produccion" }],
    ["entregada y cerrada", { estado: "cerrada", propuesta_elegida: "p1", etapa: "cerrada" }],
    ["cancelada", { estado: "cerrada", etapa: "cancelada" }],
    ["precio firme con un taller", { modo: "directa" }],
  ])("%s: no se reabre, no se publica y no se promete nada", async (_n, x) => {
    const antes = sol(x)
    const { r, s } = await correr({ ...antes })
    expect(r).toBe(false)
    expect(s.estado).toBe(antes.estado)
    expect(difundidas).toHaveLength(0)
    expect(enviados).toHaveLength(0)
  })

  it("si elige taller mientras la IA piensa, tampoco se reabre", async () => {
    const s0 = sol()
    mientrasPiensa = () => Object.assign(s0, { estado: "elegida", propuesta_elegida: "p1" })
    const { r, s } = await correr(s0)
    expect(r).toBe(false)
    expect(s.estado).toBe("elegida")
    expect(difundidas).toHaveLength(0)
    expect(enviados).toHaveLength(0)
  })

  it("sin solicitud no truena", () => expect(sePuedeEscalar(undefined)).toBe(false))
})
