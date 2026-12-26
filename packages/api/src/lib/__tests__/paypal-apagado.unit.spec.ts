// PayPal bloqueó las cuentas de HETNA (26 dic 2026): aunque las llaves sigan en
// el .env (hacen falta para cerrar lo viejo), nada debe ofrecerlo ni cobrar con él.
import { internetFalso, supaFalsa } from "./bases-falsas"

process.env.PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_SECRET = "x"
process.env.MERCADOPAGO_ACCESS_TOKEN = "x"
process.env.COTIZADOR_SUPABASE_SERVICE_KEY = "x"
process.env.HETNA_LEADS_EMAIL = ""

import { paginaPublica, ligaParaPaypal, pagarConPaypal } from "../cotizacion-liga"
import { crearSuscripcionPaypal } from "../cotizador-paypal"
import { preciosCotizador } from "../cotizador-suscripciones"
import { proveedoresDisponibles } from "../creditos-compra"
import { cuentaTaller, estadoCobro } from "../licitacion-cobro"
import { pagoActivo } from "../pagos-activos"
import { paypalListo } from "../paypal-api"
import PayPalModulo from "../../modules/paypal/service"

const TOKEN = "a".repeat(40)
const knexVacio: any = Object.assign(
  () => { const q: any = new Proxy(() => q, { get: (_t, k) => (k === "then" ? (ok: any) => ok([]) : () => q) }); return q },
  { schema: { hasTable: async () => true }, raw: async () => undefined, fn: { now: () => new Date() } }
)
let llamadasPaypal: string[] = []

beforeEach(() => {
  llamadasPaypal = []
  const base = supaFalsa({
    negocios: [{ id: "n1", nombre: "Taller", correo: "t@taller.mx", plan: "pro" }],
    configuracion_empresa: [{ negocio_id: "n1", moneda: "USD" }],
    negocios_paypal: [{ negocio_id: "n1", payer_id: "PAYER1", email: "t@taller.mx" }],
    negocios_mp: [],
    cotizacion_items: [],
    cotizacion_pagos: [],
    clientes: [],
    cotizaciones: [{ id: "c1", negocio_id: "n1", folio: "C-1", token_publico: TOKEN, total: 1000, anticipo_monto: 500, anticipo_pagado: 0, anticipo_estado: "pendiente", estado: "Enviada", created_at: new Date().toISOString(), vigencia_dias: 30 }],
  })
  internetFalso(base, (_m, u) => {
    if (u.hostname.includes("paypal")) llamadasPaypal.push(u.pathname)
    return { body: {} }
  })
})
afterEach(() => expect(llamadasPaypal).toEqual([]))

describe("PayPal apagado, con llaves puestas", () => {
  it("las llaves siguen sirviendo para cerrar lo viejo", () => expect(paypalListo()).toBe(true))

  it("no sale en planes, créditos ni checkout", () => {
    expect(preciosCotizador().paypal).toBe(false)
    expect(proveedoresDisponibles()).toEqual(["mercadopago"])
    expect(pagoActivo("pp_paypal_paypal")).toBe(false)
  })

  it("no se puede pedir una suscripción, un anticipo ni vincular una cuenta", async () => {
    await expect(crearSuscripcionPaypal({ token: "t", plan: "pro" })).rejects.toThrow(/PayPal/)
    await expect(pagarConPaypal(TOKEN)).rejects.toThrow(/Ya no se puede pagar con PayPal/)
    await expect(ligaParaPaypal("t")).rejects.toThrow(/ya no está disponible/)
  })

  it("la cotización de un taller que sólo tenía PayPal deja subir comprobante", async () => {
    const c: any = await paginaPublica(TOKEN)
    expect(c.anticipo).toMatchObject({ metodos: { mercadopago: false, paypal: false }, se_puede_pagar: false, acepta_comprobante: true })
  })

  it("una licitación ya elegida de un taller que sólo tenía PayPal la cobra HETNA", async () => {
    const cuenta = await cuentaTaller("t@taller.mx")
    expect(cuenta.paypal).toBeTruthy()
    const c = await estadoCobro(knexVacio, { id: "s", estado: "elegida", cobro: "taller", comision_pct: 1 }, { precio: 1000, anticipo_pct: 50 }, cuenta)
    expect(c).toMatchObject({ respaldo: true, metodos: expect.arrayContaining(["mercadopago"]) })
    expect(c!.metodos).not.toContain("paypal")
  })

  it("la tienda no abre un pago nuevo", async () => {
    const m = new (PayPalModulo as any)({ logger: console }, { clientId: "x", clientSecret: "y", storefrontUrl: "https://hetnacnc.com" })
    await expect(m.initiatePayment({ amount: 100, currency_code: "mxn", data: {}, context: {} })).rejects.toThrow(/Ya no se puede pagar con PayPal/)
  })
})
