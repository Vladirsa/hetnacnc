import TarjetaProviderService, { aCentavos } from "../../modules/tarjeta/service"

const logger = { error: jest.fn(), info: jest.fn(), warn: jest.fn() } as any
const nuevo = () => new TarjetaProviderService({ logger }, { storefrontUrl: "https://hetnacnc.com" })

describe("Tarjeta (Stripe Checkout) en la tienda", () => {
  const antes = process.env.STRIPE_SECRET_KEY
  let llamadas: { url: string; body: string }[] = []
  let respuesta: any = {}
  beforeEach(() => {
    process.env.STRIPE_SECRET_KEY = "sk_test_x"
    llamadas = []
    ;(global as any).fetch = jest.fn(async (url: string, init: any) => {
      llamadas.push({ url, body: decodeURIComponent(String(init?.body || "")) })
      return { ok: true, status: 200, json: async () => respuesta } as any
    })
  })
  afterAll(() => {
    process.env.STRIPE_SECRET_KEY = antes
  })

  it("centavos", () => {
    expect(aCentavos(1234.5)).toBe(123450)
    expect(aCentavos(0.1 + 0.2)).toBe(30)
  })

  it("crea la sesión sólo con tarjeta, por el total, y regresa a la tienda", async () => {
    respuesta = { id: "cs_1", url: "https://checkout.stripe.com/c/cs_1", status: "open" }
    const r = await nuevo().initiatePayment({
      amount: 1500,
      currency_code: "usd",
      data: { cart_id: "cart_1", email: "a@b.com", return_url: "https://hetnacnc.com/us/checkout/tarjeta", checkout_url: "https://malo.com" },
      context: {},
    } as any)
    expect(r.status).toBe("pending")
    expect((r.data as any).checkout_url).toBe("https://checkout.stripe.com/c/cs_1")
    expect((r.data as any).moneda).toBe("USD")
    const b = llamadas[0].body
    expect(b).toContain("payment_method_types[0]=card")
    expect(b).toContain("line_items[0][price_data][unit_amount]=150000")
    expect(b).toContain("line_items[0][price_data][currency]=usd")
    expect(b).toContain("success_url=https://hetnacnc.com/us/checkout/tarjeta?sid={CHECKOUT_SESSION_ID}")
    expect(b).toContain("locale=en")
  })

  it("no acepta regresos a otro sitio", async () => {
    respuesta = { id: "cs_2", url: "https://checkout.stripe.com/c/cs_2", status: "open" }
    await nuevo().initiatePayment({ amount: 10, currency_code: "mxn", data: { return_url: "https://otro.com/x" }, context: {} } as any)
    expect(llamadas[0].body).toContain("cancel_url=https://hetnacnc.com/mx/checkout/tarjeta?cancelado=1")
  })

  it("autoriza sólo si está pagada, es del carrito y cubre el monto", async () => {
    const datos = { stripe_session_id: "cs_1", referencia: "hetna_cart_1_1", monto: 1500, moneda: "USD" }
    respuesta = { id: "cs_1", status: "complete", payment_status: "paid", client_reference_id: "hetna_cart_1_1", amount_total: 150000, currency: "usd", payment_intent: "pi_1" }
    let r = await nuevo().authorizePayment({ data: datos } as any)
    expect(r.status).toBe("authorized")
    expect((r.data as any).payment_intent).toBe("pi_1")

    respuesta = { ...respuesta, amount_total: 100000 }
    r = await nuevo().authorizePayment({ data: datos } as any)
    expect(r.status).toBe("error")

    respuesta = { ...respuesta, amount_total: 150000, client_reference_id: "otro" }
    r = await nuevo().authorizePayment({ data: datos } as any)
    expect(r.status).toBe("error")

    respuesta = { id: "cs_1", status: "open", payment_status: "unpaid" }
    r = await nuevo().authorizePayment({ data: datos } as any)
    expect(r.status).toBe("pending")
  })

  it("al borrar la sesión vence su liga, y si Stripe lo rechaza no estorba", async () => {
    await nuevo().deletePayment({ data: { stripe_session_id: "cs_1" } } as any)
    expect(llamadas[0].url).toContain("/checkout/sessions/cs_1/expire")

    ;(global as any).fetch = jest.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: "already complete" } }) }))
    await expect(nuevo().deletePayment({ data: { stripe_session_id: "cs_1" } } as any)).resolves.toEqual({ data: { stripe_session_id: "cs_1" } })
  })

  it("reembolsa por el payment intent en centavos", async () => {
    respuesta = { id: "re_1" }
    await nuevo().refundPayment({ amount: 99.99, data: { payment_intent: "pi_1" } } as any)
    expect(llamadas[0].url).toContain("/refunds")
    expect(llamadas[0].body).toContain("payment_intent=pi_1")
    expect(llamadas[0].body).toContain("amount=9999")
  })
})
