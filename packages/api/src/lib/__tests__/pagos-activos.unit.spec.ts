import { _reiniciarPausas, avisarErrorPaypal, pagoActivo } from "../pagos-activos"

describe("formas de pago activas", () => {
  const env = { ...process.env }
  afterEach(() => { process.env = { ...env }; _reiniciarPausas() })

  it("esconde la tarjeta sin llave de Stripe", () => {
    process.env.STRIPE_API_KEY = ""
    process.env.STRIPE_SECRET_KEY = ""
    expect(pagoActivo("pp_tarjeta_tarjeta")).toBe(false)
    expect(pagoActivo("pp_mercadopago_mercadopago")).toBe(true)
  })

  it("esconde PayPal 6 horas si la cuenta está restringida", () => {
    process.env.PAYPAL_CLIENT_ID = "x"
    process.env.PAYPAL_CLIENT_SECRET = "y"
    expect(pagoActivo("pp_paypal_paypal")).toBe(true)
    expect(avisarErrorPaypal("UNPROCESSABLE_ENTITY - PAYEE_ACCOUNT_RESTRICTED")).toBe(true)
    expect(pagoActivo("pp_paypal_paypal")).toBe(false)
    expect(pagoActivo("pp_paypal_paypal", Date.now() + 7 * 3600_000)).toBe(true)
    expect(avisarErrorPaypal("INSTRUMENT_DECLINED")).toBe(false)
  })

  it("respeta PAGOS_PAUSADOS", () => {
    process.env.PAGOS_PAUSADOS = "paypal, mercadopago"
    expect(pagoActivo("pp_mercadopago_mercadopago")).toBe(false)
  })
})
