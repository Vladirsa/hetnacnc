import { estadoStripe, registrarContracargo, T_CONTRACARGO } from "../contracargos"
import { sesionLista } from "../conciliar-tarjeta"

jest.mock("../social-telegram", () => ({ mandarPrivado: jest.fn(async () => ({ ok: true })) }))
jest.mock("../resend", () => ({ sendEmail: jest.fn(async () => undefined) }))
jest.mock("../saldos-talleres", () => ({ retener: jest.fn(async () => 1) }))

import { retener } from "../saldos-talleres"
import { mandarPrivado } from "../social-telegram"

describe("contracargos", () => {
  it("estados de Stripe en palabras", () => {
    expect(estadoStripe("needs_response")).toBe("abierto")
    expect(estadoStripe("warning_needs_response")).toBe("abierto")
    expect(estadoStripe("under_review")).toBe("abierto")
    expect(estadoStripe("won")).toBe("ganado")
    expect(estadoStripe("lost")).toBe("perdido")
  })

  it("congela los pedidos y avisa una sola vez por estado", async () => {
    const filas: any[] = []
    const tabla = (nombre: string) => {
      const q: any = {
        _w: {} as any,
        where(w: any) { q._w = w; return q },
        first: async () => (nombre === T_CONTRACARGO ? filas.find((f) => f.proveedor === q._w.proveedor && f.id === q._w.id) : undefined),
        insert: async (f: any) => { filas.push({ ...f, order_ids: JSON.parse(f.order_ids) }) },
        update: async (c: any) => { Object.assign(filas.find((f) => f.id === q._w.id), c) },
      }
      return q
    }
    const knex: any = Object.assign(tabla, {
      schema: { hasTable: async () => true },
      fn: { now: () => "now" },
      raw: jest.fn(async (sql: string) =>
        sql.includes("from payment_session") ? { rows: [{ payment_collection_id: "pay_col_1" }] } : { rows: [{ order_id: "order_1" }, { order_id: "order_2" }] }
      ),
    })
    const container: any = { resolve: () => knex }
    const c = { proveedor: "stripe" as const, id: "du_1", campo: "payment_intent" as const, valor: "pi_1", monto: 500, moneda: "USD", motivo: "x", estado: "abierto", vence: null }

    const r1 = await registrarContracargo(container, c)
    expect(r1).toEqual({ nuevo: true, pedidos: ["order_1", "order_2"] })
    expect(retener).toHaveBeenCalledTimes(2)
    expect(mandarPrivado).toHaveBeenCalledTimes(1)

    const r2 = await registrarContracargo(container, c)
    expect(r2.nuevo).toBe(false)
    expect(mandarPrivado).toHaveBeenCalledTimes(1)

    await registrarContracargo(container, { ...c, estado: "ganado" })
    expect(mandarPrivado).toHaveBeenCalledTimes(2)
    expect(retener).toHaveBeenCalledTimes(2) // no se vuelve a retener
    expect(filas[0].estado).toBe("ganado")
  })

  it("sesión de Stripe lista para revisar: pagada y con 10 minutos", () => {
    const ahora = Date.now()
    const s = { id: "cs_1", status: "complete", payment_status: "paid", created: Math.floor((ahora - 11 * 60_000) / 1000) }
    expect(sesionLista(s, ahora)).toBe(true)
    expect(sesionLista({ ...s, created: Math.floor(ahora / 1000) }, ahora)).toBe(false)
    expect(sesionLista({ ...s, payment_status: "unpaid" }, ahora)).toBe(false)
  })
})
