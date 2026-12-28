// «Reactivar clientes» avanza cada día (falla 29) y quien paga con Stripe no es cortesía (27).
import { internetFalso, supaFalsa } from "./bases-falsas"

jest.mock("../baja", () => ({ ligaBaja: () => "", estaDeBaja: async () => false }))
jest.mock("../resend", () => ({ sendEmail: async () => ({ sent: true }) }))

import { candidatosCotizador, pagaSuscripcion, type Taller } from "../cotizador-crm"
import { correrMarketingCotizador } from "../cotizador-marketing"

const DIA = 864e5
const hace = (d: number) => new Date(Date.now() - d * DIA).toISOString()

describe("reactivar clientes", () => {
  it("cada día siguen los que faltan, hasta terminar, sin repetir", async () => {
    // 60 clientes que no compran hace meses: 5 sin WhatsApp ni correo, y uno que compró ayer
    const clientes = Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, nombre: `Cliente ${i}`, whatsapp: i < 5 ? "" : `24612345${String(i).padStart(2, "0")}`, correo: null }))
    const base = supaFalsa(
      {
        negocios: [{ id: "t1", nombre: "Taller", plan: "pro" }],
        configuracion_empresa: [{ negocio_id: "t1" }],
        marketing_recetas: [{ negocio_id: "t1", receta: "reactivacion", activa: true, config: {} }],
        marketing_envios: [],
        cola_mensajes_wa: [],
        clientes: [...clientes, { id: "nuevo", nombre: "Reciente", whatsapp: "2461234599" }],
        pedidos: [...clientes.map((c, i) => ({ negocio_id: "t1", cliente_id: c.id, estado: "Entregado", created_at: hace(120 + i) })), { negocio_id: "t1", cliente_id: "nuevo", estado: "Entregado", created_at: hace(1) }],
      }
    )
    internetFalso(base)
    const porDia: number[] = []
    for (let d = 0; d < 4; d++) porDia.push((await correrMarketingCotizador(null, null)).whatsapp)
    expect(porDia).toEqual([25, 25, 5, 0])
    const quienes = base.tablas.cola_mensajes_wa.map((m) => m.cliente_id)
    expect(new Set(quienes).size).toBe(55)
    expect(quienes).not.toContain("nuevo")
  })
})

describe("anticipo pendiente", () => {
  it("se le recuerda a quien no ha pagado, no a quien el taller le devolvió dinero", async () => {
    const c = (id: string) => ({ id, negocio_id: "t1", folio: id, total: 1000, cliente_id: `cli-${id}`, token_publico: "x", estado: "Aprobada", aceptada_en: hace(5), anticipo_monto: 500, anticipo_pagado: 0, anticipo_estado: "pendiente", created_at: hace(8), vigencia_dias: 30 })
    const base = supaFalsa({
      negocios: [{ id: "t1", nombre: "Taller", plan: "pro" }],
      configuracion_empresa: [{ negocio_id: "t1" }],
      marketing_recetas: [{ negocio_id: "t1", receta: "anticipo_pendiente", activa: true, config: {} }],
      marketing_envios: [],
      cola_mensajes_wa: [],
      cotizaciones: [c("a"), c("b"), c("d")],
      clientes: ["a", "b", "d"].map((x, i) => ({ id: `cli-${x}`, nombre: x, whatsapp: `246123450${i}` })),
      cotizacion_pagos: [
        { cotizacion_id: "b", estado: "refunded", detalle: null },
        { cotizacion_id: "d", estado: "approved", detalle: { reembolsado: 100 } },
      ],
    })
    internetFalso(base)
    await correrMarketingCotizador(null, null)
    expect(base.tablas.cola_mensajes_wa.map((m) => m.cliente_id)).toEqual(["cli-a"])
  })
})

describe("quién paga", () => {
  const t = (proveedor: string | null, x: any = {}) => ({ id: "n", nombre: "T", correo: "t@x.mx", plan: "taller", plan_estado: "activa", pago_proveedor: proveedor, trial_hasta: null, created_at: hace(90), ...x }) as Taller
  it("Mercado Pago, PayPal y Stripe pagan; cortesías y canceladas no", () => {
    for (const p of ["mercadopago", "paypal", "stripe"]) expect(pagaSuscripcion(t(p))).toBe(true)
    expect(pagaSuscripcion(t(null))).toBe(false)
    expect(pagaSuscripcion(t("stripe", { plan_estado: "cancelada" }))).toBe(false)
  })
  it("a quien paga con Stripe no se le manda el correo para que compre", () => {
    const act = new Map([["n", { total: 1, enviadas: 1, primeraEnviada: null, ganada: { fecha: Date.now() - DIA, total: 900 } }]])
    expect(candidatosCotizador([t("stripe")], new Map(), Date.now(), act).map((c) => c.tipo)).not.toContain("cot_ganada")
    expect(candidatosCotizador([t(null)], new Map(), Date.now(), act).map((c) => c.tipo)).toContain("cot_ganada")
  })
})
