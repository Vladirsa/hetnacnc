// El borrador trae el pedido real; lo que sale solo nunca vio datos de pedidos.
process.env.ANTHROPIC_API_KEY = "x"
const sistemas: string[] = []
let respuestas: any[] = []
let pedidos: any[] = []
jest.mock("@anthropic-ai/sdk", () => ({
  __esModule: true,
  default: class {
    beta = { messages: { create: async (x: any) => (sistemas.push(x.system), { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(respuestas.shift()) }] }) } }
  },
}))
jest.mock("../social-hub", () => ({ iaSocial: () => true }))
jest.mock("../correo-respuesta", () => ({ datos: async () => [] }))
jest.mock("../verificar-correo", () => ({ clientesConCorreoConfiable: async () => ["cus_1"] }))
jest.mock("../agente-cuenta", () => ({ ...jest.requireActual("../agente-cuenta"), pedidosRecientes: async () => pedidos }))

import { redactarSoporte } from "../soporte-correo"

const container = { resolve: () => ({}) } as any
const correo = { de: "a@b.mx", asunto: "Mi pedido", texto: "¿Dónde va?" }
const pedido = { numero: "#1023", estado: "en camino", paqueteria: "Estafeta", guia: "G-1", rastreo: "", liga: "https://x.mx/1" }
const ia = (o: any) => ({ categoria: "pedido", responder: false, cuerpo: "Borrador general sin datos del pedido, más de cuarenta letras.", motivo: "Es un pedido.", resumen: "r", ...o })
beforeEach(() => { sistemas.length = 0; pedidos = [pedido] })

it("rehace el borrador con el pedido y no lo manda, aunque la IA diga que sí", async () => {
  respuestas = [ia({}), ia({ responder: true, categoria: "envios", cuerpo: "Su pedido #1023 va en camino, guía G-1." })]
  const r = await redactarSoporte(container, correo)
  expect(r).toMatchObject({ responder: false, cuerpo: "", borrador: "Su pedido #1023 va en camino, guía G-1.", categoria: "pedido" })
  expect(r.motivo).toContain("revísalo")
  expect(sistemas[0]).not.toContain("#1023")
  expect(sistemas[1]).toContain("Pedido #1023: en camino, paquetería Estafeta, guía G-1")
})
it("lo que sale solo no consulta pedidos", async () => {
  respuestas = [ia({ responder: true, categoria: "envios" })]
  expect((await redactarSoporte(container, correo)).responder).toBe(true)
  expect(sistemas).toHaveLength(1)
})
it("sin pedidos, o si falla la segunda pregunta, queda el borrador general", async () => {
  pedidos = []
  respuestas = [ia({})]
  expect((await redactarSoporte(container, correo)).borrador).toContain("Borrador general")
  pedidos = [pedido]
  respuestas = [ia({})]
  expect((await redactarSoporte(container, correo)).borrador).toContain("Borrador general")
})
