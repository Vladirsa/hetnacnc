// Un payment_id de otra compra no debe autorizar un carrito (auditoría run-1).
import { PaymentSessionStatus } from "@medusajs/framework/utils"
import MercadoPagoProviderService from "../service"

const logger = { error: jest.fn(), warn: jest.fn(), info: jest.fn() } as any
const nuevo = () =>
  new MercadoPagoProviderService({ logger }, { accessToken: "APP_USR-prueba", storefrontUrl: "https://tienda.test" }) as any

const pagos: Record<string, any> = {
  "111": { id: 111, status: "approved", transaction_amount: 500, external_reference: "hetna_cart_OTRO_1" },
  "222": { id: 222, status: "approved", transaction_amount: 500, external_reference: "hetna_cart_A_1" },
}

beforeEach(() => {
  ;(global as any).fetch = jest.fn(async (url: string, init?: any) => {
    const u = String(url)
    if (u.endsWith("/checkout/preferences")) {
      return { ok: true, text: async () => JSON.stringify({ id: "pref_1", init_point: "x", sandbox_init_point: "y" }) }
    }
    const m = u.match(/\/v1\/payments\/(\d+)$/)
    if (m) return { ok: true, text: async () => JSON.stringify(pagos[m[1]]) }
    if (u.includes("/v1/payments/search")) return { ok: true, text: async () => JSON.stringify({ results: [] }) }
    throw new Error("url inesperada " + u + JSON.stringify(init))
  })
})

describe("Mercado Pago: el pago debe ser de la sesión", () => {
  it("initiatePayment no conserva un payment_id mandado por el cliente", async () => {
    const r = await nuevo().initiatePayment({ amount: 500, currency_code: "mxn", data: { payment_id: "111", referencia_conciliada: "hetna_cart_OTRO_1", cart_id: "cart_A" } })
    expect(r.data.payment_id).toBeNull()
    expect(r.data.referencia_conciliada).toBeNull()
    expect(String(r.data.referencia)).toMatch(/^hetna_cart_A_/)
  })

  it("rechaza un pago aprobado de otro carrito aunque llegue en los datos", async () => {
    const r = await nuevo().authorizePayment({ data: { payment_id: "111", referencia: "hetna_cart_A_9", monto: 500 } })
    expect(r.status).toBe(PaymentSessionStatus.ERROR)
  })

  it("acepta el pago cuya referencia fijó la conciliación para este carrito", async () => {
    const r = await nuevo().authorizePayment({ data: { payment_id: "222", referencia: "hetna_cart_A_9", referencia_conciliada: "hetna_cart_A_1", monto: 500 } })
    expect(r.status).toBe(PaymentSessionStatus.AUTHORIZED)
  })

  it("acepta el pago con la referencia de la sesión", async () => {
    const r = await nuevo().authorizePayment({ data: { payment_id: "222", referencia: "hetna_cart_A_1", monto: 500 } })
    expect(r.status).toBe(PaymentSessionStatus.AUTHORIZED)
  })
})
