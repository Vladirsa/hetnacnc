// Anticipos de cotizaciones (auditoría del 25 dic 2026): lo cobrado con PayPal
// siempre queda anotado (falla 22) y los reembolsos parciales bajan el anticipo (25).
import { internetFalso, knexFalso, supaFalsa } from "./bases-falsas"

process.env.PAYPAL_CLIENT_ID = process.env.PAYPAL_CLIENT_SECRET = "prueba"
process.env.MERCADOPAGO_ACCESS_TOKEN = "prueba"
process.env.HETNA_LEADS_EMAIL = "avisos@prueba.mx"

const k = knexFalso()
const avisos: any[] = []
const correos: any[] = []
jest.mock("@medusajs/framework", () => ({ container: { resolve: () => k.knex } }))
jest.mock("../ga4-servidor", () => ({ reportarCompraGA4: async () => true }))
jest.mock("../avisos-taller", () => ({ avisarTaller: async (a: any) => void avisos.push(a) }))
jest.mock("../resend", () => ({ sendEmail: async (c: any) => (correos.push(c), { sent: true }) }))
jest.mock("../cifrado-llaves", () => ({ cifrar: (x: any) => x, descifrar: (x: any) => x }))

import { capturarPaypal, cubrePago, pagarAnticipo, pagarConPaypal, registrarPago, reversoPaypal, terminarOrdenesPaypal } from "../cotizacion-liga"
import { T_ORDEN_PP } from "../paypal-ordenes"

const COT = "0f8fad5b-d9cb-469f-a165-70867728950e"
const NEG = "1f8fad5b-d9cb-469f-a165-70867728950e"
const TOKEN = "abcdefghij0123456789"
const ORDEN = "5O190127TN364715T"
const CAP = "3C679366HH908993F"
let base: ReturnType<typeof supaFalsa>
let orden: any
let capturas = 0
/** Qué hace PayPal al cobrar */
let alCobrar: "bien" | "declinada" | "sin_respuesta_cobrada" | "sin_respuesta" | "pendiente"
let pagoMp: any
const cot = () => base.tablas.cotizaciones[0]
const fila = () => k.tablas[T_ORDEN_PP][0] as any
const envejecer = (min: number) => (fila().created_at = new Date(Date.now() - min * 60e3))

beforeEach(() => {
  for (const t of Object.keys(k.tablas)) k.tablas[t] = []
  avisos.length = correos.length = capturas = 0
  alCobrar = "bien"
  orden = {
    id: ORDEN, status: "APPROVED", payer: { email_address: "cliente@prueba.mx" },
    purchase_units: [{ custom_id: `cotizacion:${COT}|500|MXN`, payee: { merchant_id: "TALLERPP" } }],
  }
  pagoMp = { id: 77, status: "approved", collector_id: "9", external_reference: `cotizacion:${COT}`, transaction_amount: 500, transaction_amount_refunded: 0, payer: {} }
  base = supaFalsa({
    cotizaciones: [{ id: COT, negocio_id: NEG, folio: "COT-1", token_publico: TOKEN, estado: "Enviada", total: 1000, anticipo_monto: 500, anticipo_pct: 50, anticipo_pagado: 0, anticipo_estado: "pendiente", cliente_id: null, aceptada_en: null, vigencia_dias: 30, created_at: new Date().toISOString() }],
    negocios: [{ id: NEG, nombre: "Taller", plan: "taller" }],
    configuracion_empresa: [{ negocio_id: NEG, nombre_comercial: "Taller", moneda: "MXN" }],
    negocios_paypal: [{ negocio_id: NEG, payer_id: "TALLERPP" }],
    negocios_mp: [{ negocio_id: NEG, mp_user_id: "9", access_token: "t", refresh_token: "r", expira: "2099-01-01T00:00:00Z", vence: "2099-01-01T00:00:00Z", expira_en: "2099-01-01T00:00:00Z" }],
    cotizacion_pagos: [],
    pedidos: [],
    pedido_avances: [],
  })
  const cobrar = (status = "COMPLETED") => {
    capturas++
    orden.status = "COMPLETED"
    orden.purchase_units[0].payments = { captures: [{ id: CAP, status, amount: { value: "500.00", currency_code: "MXN" }, seller_receivable_breakdown: { net_amount: { value: "478.00" } } }] }
  }
  internetFalso(base, (metodo, url) => {
    if (url.pathname.endsWith("/oauth2/token")) return { body: { access_token: "x", expires_in: 3000 } }
    if (url.host.includes("mercadopago") && url.pathname.includes("/v1/payments/")) return { body: pagoMp }
    if (url.pathname.endsWith("/capture")) {
      if (alCobrar === "declinada") return { status: 422, body: { details: [{ description: "INSTRUMENT_DECLINED" }] } }
      if (alCobrar === "sin_respuesta") return { status: 504, body: {} }
      cobrar(alCobrar === "pendiente" ? "PENDING" : "COMPLETED")
      if (alCobrar === "sin_respuesta_cobrada") return { status: 504, body: {} }
      return { body: orden }
    }
    if (url.pathname.endsWith(`/orders/${ORDEN}`)) return { body: orden }
    return undefined
  })
})
const volver = () => capturarPaypal(TOKEN, ORDEN).then((u) => u.split("pago=")[1])

describe("regreso de PayPal", () => {
  it("cobra, anota, crea el pedido y avisa; recargar la página no repite nada", async () => {
    expect(await volver()).toBe("ok")
    expect(await volver()).toBe("ok")
    expect(capturas).toBe(1)
    expect(cot()).toMatchObject({ anticipo_pagado: 500, anticipo_estado: "pagado" })
    expect(base.tablas.cotizacion_pagos).toHaveLength(1)
    expect(base.tablas.pedidos).toHaveLength(1)
    expect(avisos).toHaveLength(1)
    expect(fila().estado).toBe("anotada")
  })

  it("si Supabase no contesta, no se cobra", async () => {
    base.estado.falla = (_m, r) => r.includes("/negocios?") && "caído"
    await expect(volver()).rejects.toThrow()
    expect(capturas).toBe(0)
  })

  it.each([["guardar el pago", "cotizacion_pagos"], ["marcar el anticipo", "cotizaciones"]])(
    "si falla al %s ya cobrado: «en proceso», no deja pagar otra vez y el job lo termina con su aviso",
    async (_n, tabla) => {
      base.estado.falla = (m, r) => m !== "GET" && r.includes(`/${tabla}?`) && "caído"
      expect(await volver()).toBe("pendiente")
      expect(avisos).toHaveLength(0)
      base.estado.falla = undefined
      await expect(pagarConPaypal(TOKEN)).rejects.toThrow("en proceso")
      await expect(pagarAnticipo(TOKEN)).rejects.toThrow("en proceso")
      expect(await terminarOrdenesPaypal()).toBe(0) // recién cobrada: se espera
      envejecer(5)
      expect(await terminarOrdenesPaypal()).toBe(1)
      expect(await terminarOrdenesPaypal()).toBe(0)
      expect(capturas).toBe(1)
      expect(cot()).toMatchObject({ anticipo_pagado: 500, anticipo_estado: "pagado" })
      expect(base.tablas.cotizacion_pagos).toHaveLength(1)
      expect(avisos).toHaveLength(1)
    }
  )

  it("PayPal cobró pero no contestó: igual queda anotado", async () => {
    alCobrar = "sin_respuesta_cobrada"
    expect(await volver()).toBe("ok")
    expect(cot().anticipo_pagado).toBe(500)
  })

  it("no contestó y no cobró: a los 15 minutos puede pagar de nuevo, y el job nunca cobra", async () => {
    alCobrar = "sin_respuesta"
    expect(await volver()).toBe("pendiente")
    alCobrar = "bien"
    envejecer(5)
    await terminarOrdenesPaypal()
    expect(fila().estado).toBe("cobrando")
    envejecer(20)
    await terminarOrdenesPaypal()
    expect(fila().estado).toBe("no_cobrada")
    expect(capturas).toBe(0)
  })

  it("tarjeta declinada: error y puede reintentar", async () => {
    alCobrar = "declinada"
    expect(await volver()).toBe("error")
    expect(fila().estado).toBe("no_cobrada")
    alCobrar = "bien"
    expect(await volver()).toBe("ok")
  })

  it("un cobro que PayPal deja pendiente se confirma después", async () => {
    alCobrar = "pendiente"
    expect(await volver()).toBe("pendiente")
    expect(cot().anticipo_pagado).toBe(0)
    envejecer(60 * 24)
    await terminarOrdenesPaypal()
    expect(avisos).toHaveLength(0)
    orden.purchase_units[0].payments.captures[0].status = "COMPLETED"
    expect(await terminarOrdenesPaypal()).toBe(1)
    expect(cot().anticipo_estado).toBe("pagado")
    expect(avisos).toHaveLength(1)
  })

  it("más de una hora sin poder anotarlo: un solo correo a HETNA", async () => {
    base.estado.falla = (m, r) => m !== "GET" && r.includes("cotizacion_pagos") && "caído"
    await volver()
    envejecer(90)
    await terminarOrdenesPaypal()
    await terminarOrdenesPaypal()
    expect(correos).toHaveLength(1)
  })
})

describe("reembolsos", () => {
  it("lo que cubre baja en proporción cuando se cobró en otra moneda", () => {
    expect(cubrePago({ monto: 500 })).toBe(500)
    expect(cubrePago({ monto: 500, detalle: { reembolsado: 120.5 } })).toBe(379.5)
    expect(cubrePago({ monto: 100, detalle: { monto_cotizacion: 324600, reembolsado: 25 } })).toBe(243450)
    expect(cubrePago({ monto: 100, detalle: { reembolsado: 130 } })).toBe(0)
  })

  it("PayPal parcial: usa el acumulado, sin importar avisos repetidos o en desorden", async () => {
    await volver()
    avisos.length = 0
    await reversoPaypal(CAP, "PARTIALLY_REFUNDED", undefined, 100)
    expect(cot()).toMatchObject({ anticipo_pagado: 400, anticipo_estado: "pendiente" })
    await reversoPaypal(CAP, "PARTIALLY_REFUNDED", undefined, 150)
    await reversoPaypal(CAP, "PARTIALLY_REFUNDED", undefined, 100)
    expect(cot().anticipo_pagado).toBe(350)
    expect(avisos.map((a) => a.titulo)).toEqual(["⚠️ Se devolvió $100.00 de la cotización COT-1", "⚠️ Se devolvió $50.00 de la cotización COT-1"])
    expect(base.tablas.cotizacion_pagos[0].detalle).toMatchObject({ orden: ORDEN, reembolsado: 150 })
    // El cliente recarga la página de regreso: no se pierde lo devuelto
    orden.purchase_units[0].payments.captures[0].status = "PARTIALLY_REFUNDED"
    await volver()
    expect(cot().anticipo_pagado).toBe(350)
    // Se devuelve lo demás
    await reversoPaypal(CAP, "REFUNDED", undefined, 500)
    expect(cot().anticipo_pagado).toBe(0)
    expect(base.tablas.cotizacion_pagos[0].estado).toBe("refunded")
    expect(avisos).toHaveLength(3)
  })

  it("si PayPal no deja leer la captura, el monto decide si fue todo o una parte", async () => {
    await volver()
    await expect(reversoPaypal(CAP, null)).rejects.toThrow("cuánto")
    orden.purchase_units[0].payments.refunds = [{ status: "COMPLETED", amount: { value: "80.00" }, links: [{ rel: "up", href: `https://x/v2/payments/captures/${CAP}` }] }]
    await reversoPaypal(CAP, null)
    expect(cot().anticipo_pagado).toBe(420)
    await reversoPaypal(CAP, null, undefined, 500)
    expect(cot().anticipo_pagado).toBe(0)
  })

  it("si falló a la mitad, el reintento baja el anticipo y avisa", async () => {
    await volver()
    avisos.length = 0
    base.estado.falla = (m, r) => m === "PATCH" && r.includes("/cotizaciones?") && "caído"
    await expect(reversoPaypal(CAP, "REFUNDED", undefined, 500)).rejects.toThrow()
    base.estado.falla = undefined
    await reversoPaypal(CAP, "REFUNDED", undefined, 500)
    expect(cot().anticipo_pagado).toBe(0)
    expect(avisos).toHaveLength(1)
  })

  it("Mercado Pago parcial y total", async () => {
    await registrarPago("77", "9")
    expect(cot().anticipo_pagado).toBe(500)
    expect(avisos).toHaveLength(1)
    pagoMp.transaction_amount_refunded = 200
    await registrarPago("77", "9")
    await registrarPago("77", "9")
    expect(cot()).toMatchObject({ anticipo_pagado: 300, anticipo_estado: "pendiente" })
    expect(avisos).toHaveLength(2)
    pagoMp.status = "refunded"
    pagoMp.transaction_amount_refunded = 500
    await registrarPago("77", "9")
    expect(cot().anticipo_pagado).toBe(0)
    expect(avisos).toHaveLength(3)
  })
})
