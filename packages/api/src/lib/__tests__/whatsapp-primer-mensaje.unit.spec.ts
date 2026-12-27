// El primer mensaje de un cliente nuevo (caso del 26 dic 2026): WhatsApp Business
// manda su saludo automático segundos después y el Agente se quedaba callado.
import { knexFalso } from "./bases-falsas"

process.env.ANTHROPIC_API_KEY = "x"

const enviados: string[] = []
const alaIA: any[] = []
const avisos: string[] = []
jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: class {
    beta = {
      messages: {
        create: async (x: any) => {
          alaIA.push(x.messages)
          return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ tipo: "responder", respuesta: "Con gusto le cotizamos sus piezas.", perfil: null, temperatura: null }) }] }
        },
      },
    }
  },
}))
jest.mock("../whatsapp", () => ({ ...jest.requireActual("../whatsapp"), whatsappListo: () => true, enviarTexto: async (_n: string, t: string) => void enviados.push(t) }))
jest.mock("../whatsapp-tienda", () => ({ ...jest.requireActual("../whatsapp-tienda"), productosConOferta: async () => [] }))
jest.mock("../whatsapp-repetir", () => ({ ...jest.requireActual("../whatsapp-repetir"), pedidosDelNumero: async () => [] }))
jest.mock("../agente-cuenta", () => ({ leerCuenta: async () => ({}), textoCuenta: () => "" }))
jest.mock("../agente-mejora", () => ({ leccionesAgente: async () => "" }))
jest.mock("../whatsapp-voz", () => ({ motivoVoz: () => null }))

import { T_CHAT, T_MSG, intentarResponder, pausarChat } from "../whatsapp-bot"

const NUMERO = "14155550100" // ficticio, de Estados Unidos
const SALUDO = "Gracias por comunicarte con HetNa CNC. Mi nombre es Vladimir ¿Cómo podemos ayudarte? 😀"

const nuevoChat = () => {
  const tablas: any = { [T_CHAT]: [], [T_MSG]: [], hetna_social_config: [], product: [] }
  const falso: any = knexFalso(tablas)
  const base: any = falso.knex || falso
  let id = 0
  // Los mensajes llevan id consecutivo y fecha, como en la base de verdad
  const knex: any = (t: string) => {
    const q = base(t)
    if (t === T_MSG) {
      const meter = q.insert
      q.insert = (d: any) => meter({ id: ++id, created_at: new Date(), ...d })
      const donde = q.where
      q.where = (a: any, op?: any, b?: any) => (a === "created_at" ? q : donde(a, op, b))
    }
    if (/config/.test(t)) q.first = async () => ({ valor: { activo: true } }) // el Agente está encendido
    return q
  }
  return { knex: Object.assign(knex, base, { raw: async () => undefined, schema: { hasTable: async () => true, hasColumn: async () => true } }), tablas }
}

beforeEach(() => {
  enviados.length = alaIA.length = 0
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] })
})
afterEach(() => jest.useRealTimers())

describe("primer mensaje con saludo automático", () => {
  it("el Agente contesta aunque el saludo entre después del cliente", async () => {
    const { knex, tablas } = nuevoChat()
    expect(await intentarResponder(knex, { numero: NUMERO, texto: "Necesito dos medallas en relieve 3D, ¿pueden hacerlas?" }, { warn: (x: string) => avisos.push(x) })).toBe(true)
    await pausarChat(knex, NUMERO, SALUDO)
    expect(tablas[T_MSG].map((x: any) => x.rol)).toEqual(["cliente", "aviso"])
    await jest.advanceTimersByTimeAsync(9000)
    expect(avisos).toEqual([])
    expect(enviados).toEqual([expect.stringContaining("Con gusto le cotizamos")])
    // A la IA le llega la plática terminando con el cliente
    expect(alaIA[0][alaIA[0].length - 1]).toMatchObject({ role: "user", content: expect.stringContaining("medallas") })
  })

  it("si contestó una persona, se sigue callando", async () => {
    const { knex, tablas } = nuevoChat()
    await intentarResponder(knex, { numero: NUMERO, texto: "¿Pueden hacerlas?" })
    knex.raw = async (sql: string) => void (/pausa_hasta/.test(sql) && Object.assign(tablas[T_CHAT][0], { pausa_hasta: new Date(Date.now() + 3_600_000) }))
    await pausarChat(knex, NUMERO, "Sí, dígame")
    await jest.advanceTimersByTimeAsync(9000)
    expect(enviados).toEqual([])
    expect(tablas[T_MSG].map((x: any) => x.rol)).toEqual(["cliente", "equipo"])
  })
})
