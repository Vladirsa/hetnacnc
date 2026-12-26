// Cambiar de plan no deja dos cobros ni regresa al plan viejo (falla 24), y un
// aviso que falla se reintenta (falla 23). Auditoría del 25 dic 2026.
import { internetFalso, knexFalso, supaFalsa } from "./bases-falsas"

process.env.MERCADOPAGO_ACCESS_TOKEN = "prueba"
process.env.PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_SECRET = "prueba"
process.env.STRIPE_SECRET_KEY = "sk_test_prueba"
process.env.HETNA_LEADS_EMAIL = "avisos@prueba.mx"

let k: ReturnType<typeof knexFalso>
const correos: any[] = []
jest.mock("@medusajs/framework", () => ({ container: { resolve: () => k.knex } }))
jest.mock("../ga4-servidor", () => ({ reportarCompraGA4: async () => true }))
jest.mock("../social-hub", () => ({ eventoPorCliente: async () => undefined }))
jest.mock("../cotizador-facturacion", () => ({ registrarCobroMercadoPago: async () => null, registrarCobroPaypal: async () => null, registrarCobroStripe: async () => null }))
jest.mock("../licitacion-cobro", () => ({ avisoStripeLicitacion: async () => undefined }))
jest.mock("../contracargos", () => ({ contracargoStripe: async () => undefined }))
jest.mock("../resend", () => ({ sendEmail: async (c: any) => (correos.push(c), { sent: true }) }))

import { POST as avisoMp } from "../../api/api/mp-suscripcion/route"
import { POST as avisoStripe } from "../../api/api/stripe-webhook/route"
import { pedidasSinActivar } from "../../jobs/cotizador-conciliar-suscripciones"
import { sincronizarSuscripcionPaypal } from "../cotizador-paypal"
import { cancelarReemplazadas, T_REEMPLAZADAS } from "../cotizador-reemplazadas"
import { sincronizarSuscripcionStripe, T_STRIPE_COTIZADOR } from "../cotizador-stripe"
import { sincronizarSuscripcion } from "../cotizador-suscripciones"

const T = "0f8fad5b-d9cb-469f-a165-70867728950e"
const VIEJA = "vieja0000000001"
const NUEVA = "nueva0000000002"
const SUB = "sub_12345678"
let base: ReturnType<typeof supaFalsa>
/** Estado de cada suscripción en su proveedor */
let subs: Record<string, any>
let caida: string | null // id que el proveedor no deja cancelar
let caidoTodo = 0 // status con que contesta todo
const taller = () => base.tablas.negocios[0]
const cola = () => (k.tablas[T_REEMPLAZADAS] || []) as any[]

const mpSub = (id: string, plan: string, monto: number, status = "authorized") => ({
  id, status, external_reference: `cotizador:${T}:${plan}`, next_payment_date: "2027-01-20T00:00:00.000Z", auto_recurring: { transaction_amount: monto, currency_id: "MXN" },
})

// jest corre todos los casos con los mismos módulos: las tablas locales se crean una vez y se vacían
k = knexFalso()
beforeEach(() => {
  for (const t of Object.keys(k.tablas)) k.tablas[t] = []
  correos.length = 0
  caida = null
  caidoTodo = 0
  subs = {
    [VIEJA]: mpSub(VIEJA, "taller", 299),
    [NUEVA]: mpSub(NUEVA, "pro", 599),
    [SUB]: { id: SUB, status: "active", metadata: { ref: `cotizador:${T}:pro` }, current_period_end: 1800000000, items: { data: [{ price: { currency: "mxn", unit_amount: 59900 } }] } },
  }
  base = supaFalsa({
    negocios: [{ id: T, nombre: "Taller", plan: "taller", plan_estado: "activa", pago_proveedor: "mercadopago", mp_suscripcion_id: VIEJA, mp_suscripcion_pendiente: NUEVA, pp_suscripcion_id: null, pp_suscripcion_pendiente: null }],
    suscripciones_eventos: [],
  })
  internetFalso(base, (metodo, url, cuerpo) => {
    if (caidoTodo) return { status: caidoTodo, body: { message: "caído" } }
    if (url.pathname.endsWith("/oauth2/token")) return { body: { access_token: "x", expires_in: 3000 } }
    const id = url.pathname.replace(/\/cancel$/, "").split("/").pop()!
    const s = subs[id]
    if (!s) return { status: 404, body: { message: "no existe" } }
    if (metodo !== "GET") {
      if (caida === id) return { status: 500, body: { message: "caído" } }
      s.cancelaciones = (s.cancelaciones || 0) + 1
      s.status = url.host.includes("stripe") ? "canceled" : url.host.includes("paypal") ? "CANCELLED" : cuerpo.status
    }
    return { body: s }
  })
})

const respuesta = () => {
  const r: any = { codigos: [] as number[] }
  r.status = (c: number) => (r.codigos.push(c), r)
  r.json = () => r
  return r
}
const pedido = (body: any) => ({ body, query: {}, scope: { resolve: () => ({ info() {}, error() {}, warn() {} }) } }) as any

describe("cambio de plan", () => {
  it("cancela la anterior y queda sólo la nueva", async () => {
    await sincronizarSuscripcion(NUEVA)
    expect(taller()).toMatchObject({ plan: "pro", plan_estado: "activa", mp_suscripcion_id: NUEVA })
    expect(subs[VIEJA].status).toBe("cancelled")
    expect(await cancelarReemplazadas()).toBe(0)
    expect(correos).toHaveLength(0) // salió a la primera: nada que revisar
  })

  it("si no se puede cancelar, el aviso de la vieja no regresa al plan de antes", async () => {
    caida = VIEJA
    await sincronizarSuscripcion(NUEVA)
    expect(taller().plan).toBe("pro")
    await sincronizarSuscripcion(VIEJA) // el siguiente cobro de la vieja
    expect(taller()).toMatchObject({ plan: "pro", mp_suscripcion_id: NUEVA })
    expect(subs[NUEVA].status).toBe("authorized")
    caida = null
    expect(await cancelarReemplazadas()).toBe(1)
    expect(subs[VIEJA].status).toBe("cancelled")
    expect(correos).toHaveLength(1) // tardó: pudo cobrar doble
    await cancelarReemplazadas()
    expect(correos).toHaveLength(1)
    expect(subs[VIEJA].cancelaciones).toBe(1)
  })

  it("si nunca se logra, avisa una vez a HETNA y sigue intentando", async () => {
    caida = VIEJA
    await sincronizarSuscripcion(NUEVA)
    for (let i = 0; i < 5; i++) await cancelarReemplazadas()
    expect(correos).toHaveLength(1)
    expect(correos[0].html).toContain("sigue activa")
    expect(cola()[0].intentos).toBe(6)
  })

  it("si la anterior ya no existe en el proveedor, no se queda reintentando", async () => {
    delete subs[VIEJA]
    await sincronizarSuscripcion(NUEVA)
    expect(taller().plan).toBe("pro")
    expect(cola()[0].cancelada_en).toBeTruthy()
  })

  it("dos avisos a la vez, el de la vieja y el de la nueva: gana la nueva", async () => {
    await Promise.all([sincronizarSuscripcion(VIEJA), sincronizarSuscripcion(NUEVA), sincronizarSuscripcion(VIEJA)])
    expect(taller()).toMatchObject({ plan: "pro", mp_suscripcion_id: NUEVA })
    expect(subs[NUEVA].status).toBe("authorized")
  })

  it("una vieja de antes de este arreglo también se reconoce y se cancela", async () => {
    Object.assign(taller(), { plan: "pro", mp_suscripcion_id: NUEVA })
    base.tablas.suscripciones_eventos = [
      { negocio_id: T, preapproval_id: VIEJA, evento: "activada", creado: "2026-11-01T00:00:00.000Z" },
      { negocio_id: T, preapproval_id: NUEVA, evento: "activada", creado: "2026-12-01T00:00:00.000Z" },
    ]
    await sincronizarSuscripcion(VIEJA)
    expect(taller()).toMatchObject({ plan: "pro", mp_suscripcion_id: NUEVA })
    expect(subs[VIEJA].status).toBe("cancelled")
    await cancelarReemplazadas()
    expect(correos).toHaveLength(1)
  })

  it("de Mercado Pago a Stripe y de Stripe a Mercado Pago", async () => {
    await sincronizarSuscripcionStripe(SUB)
    expect(taller()).toMatchObject({ plan: "pro", pago_proveedor: "stripe", mp_suscripcion_id: null })
    expect(subs[VIEJA].status).toBe("cancelled")
    caida = SUB
    await sincronizarSuscripcion(NUEVA)
    await sincronizarSuscripcionStripe(SUB)
    expect(taller()).toMatchObject({ pago_proveedor: "mercadopago", mp_suscripcion_id: NUEVA })
    expect(k.tablas[T_STRIPE_COTIZADOR][0].suscripcion_id).toBeNull()
    caida = null
    await cancelarReemplazadas()
    expect(subs[SUB].status).toBe("canceled")
  })

  it("la de PayPal anterior se cancela y su aviso no la revive", async () => {
    subs["I-VIEJA12345"] = { id: "I-VIEJA12345", status: "ACTIVE", custom_id: `cotizador:${T}:taller`, plan_id: "P-1" }
    Object.assign(taller(), { pago_proveedor: "paypal", mp_suscripcion_id: null, pp_suscripcion_id: "I-VIEJA12345" })
    caida = "I-VIEJA12345"
    await sincronizarSuscripcion(NUEVA)
    await sincronizarSuscripcionPaypal("I-VIEJA12345")
    expect(taller()).toMatchObject({ plan: "pro", pago_proveedor: "mercadopago", pp_suscripcion_id: null })
    caida = null
    expect(await cancelarReemplazadas()).toBe(1)
    expect(subs["I-VIEJA12345"].status).toBe("CANCELLED")
  })

  it("si no se pudo guardar el plan nuevo, la vieja no se pierde y el reintento lo termina", async () => {
    base.estado.falla = (m, r) => m === "PATCH" && r.includes("negocios") && "caído"
    await expect(sincronizarSuscripcion(NUEVA)).rejects.toThrow("caído")
    base.estado.falla = undefined
    await sincronizarSuscripcion(NUEVA)
    expect(taller()).toMatchObject({ plan: "pro", mp_suscripcion_id: NUEVA })
    expect(subs[VIEJA].cancelaciones).toBe(1)
  })
})

describe("avisos de suscripción", () => {
  const mp = async (id: string) => {
    const r = respuesta()
    await avisoMp(pedido({ type: "subscription_preapproval", data: { id } }), r)
    return r.codigos
  }
  it("contesta 200 cuando el plan ya quedó", async () => {
    expect(await mp(NUEVA)).toEqual([200])
    expect(taller().plan).toBe("pro")
  })
  it("si falla el proveedor o la base, 500 para que lo reintenten; y al reintentar queda", async () => {
    caidoTodo = 503
    expect(await mp(NUEVA)).toEqual([500])
    caidoTodo = 401 // nuestra llave: no es culpa del aviso
    expect(await mp(NUEVA)).toEqual([500])
    caidoTodo = 0
    base.estado.falla = (_m, r) => r.includes("negocios") && "caído"
    expect(await mp(NUEVA)).toEqual([500])
    base.estado.falla = undefined
    expect(await mp(NUEVA)).toEqual([200])
    expect(taller().plan).toBe("pro")
  })
  it("una suscripción que no existe no se reintenta", async () => {
    expect(await mp("noexiste00000")).toEqual([200])
  })
  it("Stripe: igual para suscripciones; lo demás contesta 200 de inmediato", async () => {
    const st = async (body: any) => {
      const r = respuesta()
      await avisoStripe(pedido(body), r)
      return r.codigos
    }
    caidoTodo = 500
    expect(await st({ type: "customer.subscription.updated", data: { object: { id: SUB } } })).toEqual([500])
    expect(await st({ type: "invoice.paid", data: { object: { id: "in_1", subscription: SUB } } })).toEqual([500])
    expect(await st({ type: "checkout.session.completed", data: { object: { id: "cs_1", mode: "payment" } } })).toEqual([200])
    expect(await st({ type: "charge.dispute.created", data: { object: { id: "dp_1" } } })).toEqual([200])
    caidoTodo = 0
    expect(await st({ type: "invoice.paid", data: { object: { id: "in_1", subscription: SUB } } })).toEqual([200])
    expect(taller().pago_proveedor).toBe("stripe")
  })
})

describe("conciliación diaria", () => {
  it("revisa lo pedido sin activar, pero no una liga vieja si después activó otra", async () => {
    const hace = (h: number) => new Date(Date.now() - h * 3600e3).toISOString()
    base.tablas.suscripciones_eventos = [
      { negocio_id: "a", preapproval_id: "a-1", evento: "creada", creado: hace(5) },
      { negocio_id: "a", preapproval_id: "a-2", evento: "creada", creado: hace(4) },
      { negocio_id: "b", preapproval_id: "b-1", evento: "creada", creado: hace(5) },
      { negocio_id: "b", preapproval_id: "b-2", evento: "activada", creado: hace(3) },
      { negocio_id: "c", preapproval_id: "c-1", evento: "creada", creado: hace(24 * 40) },
    ]
    expect(await pedidasSinActivar()).toEqual(["a-2"])
  })
})
