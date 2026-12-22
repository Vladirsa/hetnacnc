import MercadoPagoProviderService from "../../modules/mercadopago/service"
import { listoParaRevisar } from "../conciliar-mercadopago"
import { pendienteHasta, resumirPagos, tienePagoPendiente } from "../pago-pendiente"

describe("Pago pendiente de Mercado Pago (OXXO, SPEI, tarjeta en revisión)", () => {
  it("resume la ficha de OXXO con su liga y su vencimiento", () => {
    expect(
      resumirPagos([
        {
          id: 1,
          status: "pending",
          payment_type_id: "ticket",
          transaction_amount: 600,
          date_of_expiration: "2026-12-25T23:59:59.000-06:00",
          transaction_details: { external_resource_url: "https://www.mercadopago.com/mlm/payments/ticket/helper" },
        },
      ])
    ).toEqual({
      estado: "pendiente",
      tipo: "efectivo",
      liga: "https://www.mercadopago.com/mlm/payments/ticket/helper",
      vence: "2026-12-26T05:59:59.000Z",
      monto: 600,
    })
  })

  it("SPEI, tarjeta en revisión y ligas raras", () => {
    expect(resumirPagos([{ id: 1, status: "pending", payment_type_id: "bank_transfer" }])).toMatchObject({ tipo: "transferencia", liga: null, vence: null })
    expect(resumirPagos([{ id: 1, status: "in_process", payment_type_id: "credit_card" }])).toMatchObject({ tipo: "revision" })
    expect(resumirPagos([{ id: 1, status: "pending", transaction_details: { external_resource_url: "javascript:alert(1)" } }])).toMatchObject({ liga: null })
  })

  it("lo aprobado gana; vencido o rechazado no es pendiente", () => {
    expect(resumirPagos([{ id: 2, status: "pending" }, { id: 1, status: "approved" }])).toEqual({ estado: "confirmando" })
    expect(resumirPagos([{ id: 1, status: "approved", external_reference: "a" }], "a")).toEqual({ estado: "aprobado" })
    expect(resumirPagos([{ id: 1, status: "approved", external_reference: "a" }], "b")).toEqual({ estado: "confirmando" })
    expect(resumirPagos([{ id: 1, status: "cancelled" }, { id: 2, status: "rejected" }])).toEqual({ estado: "ninguno" })
    expect(resumirPagos([])).toEqual({ estado: "ninguno" })
  })

  it("la marca del carrito dura lo que dura la ficha", () => {
    const ahora = Date.parse("2026-12-22T12:00:00Z")
    expect(pendienteHasta({ id: 1, date_of_expiration: "2026-12-24T00:00:00Z" }, ahora)).toBe("2026-12-24T00:00:00.000Z")
    expect(pendienteHasta({ id: 1, date_created: "2026-12-22T00:00:00Z" }, ahora)).toBe("2026-12-26T00:00:00.000Z")
    expect(tienePagoPendiente({ mp_pago_pendiente_hasta: "2026-12-24T00:00:00Z" }, ahora)).toBe(true)
    expect(tienePagoPendiente({ mp_pago_pendiente_hasta: "2026-12-21T00:00:00Z" }, ahora)).toBe(false)
    expect(tienePagoPendiente({ mp_pago_pendiente_hasta: "x" }, ahora)).toBe(false)
    expect(tienePagoPendiente(null, ahora)).toBe(false)
  })

  it("se atiende por fecha de aprobación, no de creación, y no revive cobros viejos", () => {
    const ahora = Date.parse("2026-12-22T12:00:00Z")
    expect(listoParaRevisar({ id: 1, status: "approved", date_created: "2026-12-10T00:00:00Z", date_approved: "2026-12-22T11:00:00Z" }, ahora)).toBe(true)
    expect(listoParaRevisar({ id: 1, status: "approved", date_approved: "2026-12-01T00:00:00Z" }, ahora)).toBe(false)
  })
})

describe("Proveedor Mercado Pago con pagos diferidos", () => {
  const logger = { error: jest.fn(), info: jest.fn(), warn: jest.fn() } as any
  const nuevo = () => new MercadoPagoProviderService({ logger }, { accessToken: "APP_x", storefrontUrl: "https://hetnacnc.com" })
  const datos = { referencia: "hetna_cart_1_1", monto: 600, preference_id: "p1" }
  let llamadas: { url: string; metodo: string; cuerpo: any }[] = []
  let pagos: any[] = []
  let falla = false
  const antes = process.env.MP_PAGO_DIFERIDO
  beforeEach(() => {
    llamadas = []
    pagos = []
    falla = false
    delete process.env.MP_PAGO_DIFERIDO
    ;(global as any).fetch = jest.fn(async (url: string, init: any) => {
      if (falla) throw new Error("sin red")
      llamadas.push({ url, metodo: init?.method || "GET", cuerpo: init?.body ? JSON.parse(init.body) : null })
      const id = /\/v1\/payments\/(\d+)$/.exec(url)?.[1]
      const r = url.includes("/search") ? { results: pagos } : id ? pagos.find((p) => String(p.id) === id) : { id: "p2", init_point: "https://mp/p2" }
      return { ok: true, status: 200, text: async () => JSON.stringify(r) } as any
    })
  })
  afterAll(() => {
    if (antes === undefined) delete process.env.MP_PAGO_DIFERIDO
    else process.env.MP_PAGO_DIFERIDO = antes
  })
  const canceladas = () => llamadas.filter((l) => l.metodo === "PUT").map((l) => [l.url.split("/").pop(), l.cuerpo.status])
  const iniciar = () => nuevo().initiatePayment({ amount: 600, currency_code: "mxn", data: { cart_id: "cart_1" }, context: {} } as any)

  it("ofrece OXXO y SPEI, y se puede apagar", async () => {
    await iniciar()
    expect(llamadas[0].cuerpo.binary_mode).toBe(false)
    expect(llamadas[0].cuerpo.payment_methods.excluded_payment_types).toEqual([{ id: "atm" }])
    process.env.MP_PAGO_DIFERIDO = "off"
    await iniciar()
    expect(llamadas[1].cuerpo.binary_mode).toBe(true)
    expect(llamadas[1].cuerpo.payment_methods.excluded_payment_types).toHaveLength(3)
  })

  it("una ficha sin pagar NO autoriza el pedido", async () => {
    pagos = [{ id: 7, status: "pending", external_reference: datos.referencia, transaction_amount: 600 }]
    expect((await nuevo().authorizePayment({ data: datos } as any)).status).toBe("pending")
    expect(canceladas()).toEqual([])
  })

  it("si paga con tarjeta después de sacar ficha, autoriza y cancela la ficha", async () => {
    pagos = [
      { id: 7, status: "pending", external_reference: datos.referencia, transaction_amount: 600 },
      { id: 8, status: "approved", external_reference: datos.referencia, transaction_amount: 600 },
    ]
    // payment_id 7 quedó guardado de un intento anterior
    const r = await nuevo().authorizePayment({ data: { ...datos, payment_id: 7 } } as any)
    expect(r.status).toBe("authorized")
    expect((r.data as any).payment_id).toBe(8)
    await new Promise((ok) => setTimeout(ok, 10))
    expect(canceladas()).toEqual([["7", "cancelled"]])
  })

  it("al cambiar el método o el total se cancela sólo lo pendiente", async () => {
    pagos = [{ id: 7, status: "pending" }, { id: 8, status: "in_process" }, { id: 9, status: "approved" }, { id: 10, status: "rejected" }]
    await nuevo().deletePayment({ data: datos } as any)
    await new Promise((ok) => setTimeout(ok, 10))
    expect(canceladas()).toEqual([["7", "cancelled"], ["8", "cancelled"]])
  })

  it("si Mercado Pago no contesta, cambiar el carrito no falla", async () => {
    falla = true
    await expect(nuevo().deletePayment({ data: datos } as any)).resolves.toEqual({ data: datos })
  })
})
