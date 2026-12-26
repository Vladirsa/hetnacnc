// Corte mensual de comisiones (falla 26 de la auditoría del 25 dic 2026).
import { internetFalso, knexFalso, supaFalsa } from "./bases-falsas"

process.env.MERCADOPAGO_ACCESS_TOKEN = "x"
process.env.HETNA_LEADS_EMAIL = "hetna@prueba.mx"
let base: ReturnType<typeof supaFalsa>
let mpFalla = false
const avisos: any[] = []
jest.mock("../cotizador-suscripciones", () => ({ supa: (r: string, i: any) => base.supa(r, i) }))
jest.mock("../avisos-taller", () => ({ avisarTaller: async (a: any) => void avisos.push(a) }))
const correos: any[] = []
jest.mock("../resend", () => ({ sendEmail: async (c: any) => void correos.push(c) }))
jest.mock("../licitacion-cobro", () => ({ T_PAGO: "lic", comisionesPaypalPendientes: async () => [] }))

import { completarCobrosSinLiga, corteComisiones, finDePeriodo, periodoAnterior } from "../cotizador-comisiones"

const pago = (id: string, extra: any = {}) => ({
  id, negocio_id: "t1", moneda: "MXN", proveedor: "paypal", estado: "approved", comision_cobrada: false, comision_cobro_id: null,
  comision_hetna: 2, creado: "2026-12-10T00:00:00.000Z", ...extra,
})
const { knex } = knexFalso({ lic: [] })
const dia = (d: string) => jest.useFakeTimers({ now: new Date(d), doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] })

beforeEach(() => {
  mpFalla = false
  avisos.length = correos.length = 0
  dia("2027-01-01T17:23:00Z")
  base = supaFalsa({ cotizacion_pagos: [pago("a"), pago("b", { comision_hetna: 3.5 })], comisiones_cobros: [], cfdi_emitidos: [] })
  internetFalso(base, (_m, _u, c) => (mpFalla ? { status: 500, body: { message: "caído" } } : { body: { init_point: `https://mp/${c.items[0].unit_price}` } }))
})
afterAll(() => jest.useRealTimers())

describe("corte mensual de comisiones", () => {
  it("el periodo termina a la medianoche de México", () => {
    expect(periodoAnterior(new Date("2027-01-01T17:23:00Z"))).toBe("2026-12")
    expect(finDePeriodo("2026-12")).toBe("2027-01-01T06:00:00.000Z")
  })

  it("cobra una vez, con su liga, y repetirlo no cobra ni avisa de nuevo", async () => {
    expect(await corteComisiones(null, knex)).toBe(1)
    expect(await corteComisiones(null, knex)).toBe(0)
    expect(await completarCobrosSinLiga(null, knex)).toBe(0)
    expect(base.tablas.comisiones_cobros).toHaveLength(1)
    expect(base.tablas.comisiones_cobros[0]).toMatchObject({ monto: 5.5, liga_pago: "https://mp/5.5", estado: "pendiente" })
    expect(avisos).toHaveLength(1)
  })

  it("si falla la liga, los pagos ya quedaron apartados y al día siguiente se manda", async () => {
    mpFalla = true
    expect(await corteComisiones(null, knex)).toBe(0)
    expect(avisos).toHaveLength(0)
    const cobro = base.tablas.comisiones_cobros[0]
    expect(base.tablas.cotizacion_pagos.every((p) => p.comision_cobro_id === cobro.id)).toBe(true)
    mpFalla = false
    expect(await completarCobrosSinLiga(null, knex)).toBe(1)
    expect(cobro.liga_pago).toBe("https://mp/5.5")
    expect(avisos).toHaveLength(1)
  })

  it("aunque la liga siga fallando todo el mes, enero no vuelve a cobrar diciembre", async () => {
    mpFalla = true
    await corteComisiones(null, knex)
    base.tablas.cotizacion_pagos.push(pago("c", { creado: "2027-01-15T00:00:00.000Z", comision_hetna: 1 }))
    dia("2027-02-01T17:23:00Z")
    mpFalla = false
    await completarCobrosSinLiga(null, knex)
    await corteComisiones(null, knex)
    expect(base.tablas.comisiones_cobros.map((c) => [c.periodo, c.monto])).toEqual([["2026-12", 5.5], ["2027-01", 1]])
  })

  it("si se cae al apartar los pagos, se retoma sin perder ninguno", async () => {
    base.estado.falla = (m, r) => m === "PATCH" && r.includes("cotizacion_pagos") && "Supabase 500"
    await corteComisiones(null, knex)
    expect(base.tablas.comisiones_cobros[0].liga_pago).toBeUndefined()
    base.estado.falla = undefined
    expect(await completarCobrosSinLiga(null, knex)).toBe(1)
    expect(base.tablas.comisiones_cobros[0].monto).toBe(5.5)
  })

  it("un cobro viejo cuyos pagos ya se cobraron en otro mes se cancela, sin liga ni aviso", async () => {
    base.tablas.comisiones_cobros.push({ id: "viejo", negocio_id: "t1", periodo: "2026-11", moneda: "MXN", monto: 5.5, estado: "pendiente", liga_pago: null })
    base.tablas.cotizacion_pagos.forEach((p) => (p.comision_cobro_id = "otro"))
    expect(await completarCobrosSinLiga(null, knex)).toBe(0)
    expect(base.tablas.comisiones_cobros[0].estado).toBe("cancelado")
    expect(avisos).toHaveLength(0)
  })

  it("si no se pueden leer las facturas extra, no cancela ni manda un monto incompleto", async () => {
    base.tablas.cotizacion_pagos.length = 0
    base.tablas.comisiones_cobros.push({ id: "x", negocio_id: "t1", periodo: "2026-12", moneda: "MXN", monto: 9, estado: "pendiente", liga_pago: null })
    base.estado.falla = (_m, r) => r.includes("cfdi_emitidos") && "Supabase 503: caído"
    await completarCobrosSinLiga(null, knex)
    expect(base.tablas.comisiones_cobros[0]).toMatchObject({ estado: "pendiente", monto: 9 })
    base.estado.falla = (_m, r) => r.includes("cfdi_emitidos") && 'Supabase 404: {"code":"PGRST205"}'
    await completarCobrosSinLiga(null, knex)
    expect(base.tablas.comisiones_cobros[0].estado).toBe("cancelado")
  })

  it("en dólares ya no hay cómo cobrar (iba por PayPal): queda pendiente y se avisa a HETNA una sola vez", async () => {
    base.tablas.cotizacion_pagos.forEach((p) => (p.moneda = "USD"))
    for (let i = 0; i < 3; i++) {
      expect(await completarCobrosSinLiga(null, knex)).toBe(0)
      expect(await corteComisiones(null, knex)).toBe(0)
    }
    expect(base.tablas.comisiones_cobros).toHaveLength(1)
    expect(base.tablas.comisiones_cobros[0]).toMatchObject({ moneda: "USD", monto: 5.5, estado: "pendiente" })
    expect(avisos).toHaveLength(0)
    expect(correos).toHaveLength(1)
  })
})
