// El anticipo de una cotización: lo que se cobra, lo que dice el texto y lo que recibe la
// liga del cliente (auditoría del 26 dic 2026). La tabla casos-anticipo.json es la misma en
// el Cotizador, aquí y en la tienda: si uno de los tres cambia la cuenta, su prueba truena.
import { readFileSync } from "fs"
import { join } from "path"
import { internetFalso, knexFalso, supaFalsa } from "./bases-falsas"

process.env.MERCADOPAGO_ACCESS_TOKEN = "prueba"
process.env.HETNA_LEADS_EMAIL = ""

const k = knexFalso()
const avisos: any[] = []
jest.mock("@medusajs/framework", () => ({ container: { resolve: () => k.knex } }))
jest.mock("../ga4-servidor", () => ({ reportarCompraGA4: async () => true }))
jest.mock("../avisos-taller", () => ({ avisarTaller: async (a: any) => void avisos.push(a) }))
jest.mock("../cifrado-llaves", () => ({ cifrar: (x: any) => x, descifrar: (x: any) => x }))

import { aceptar, anticipoDe, metodoPagoReal, pagarAnticipo, paginaPublica, registrarPago } from "../cotizacion-liga"

type Caso = {
  caso: string; moneda: string; total: number; anticipo_monto: number | null; metodo_pago: string | null
  anticipo_pagado: number; anticipo_estado: string; pide: number; dice: string | null
}
const { casos }: { casos: Caso[] } = JSON.parse(readFileSync(join(__dirname, "casos-anticipo.json"), "utf8"))

const COT = "0f8fad5b-d9cb-469f-a165-70867728950e"
const TOKEN = "a".repeat(40)
let base: ReturnType<typeof supaFalsa>
let preferencias: any[]
let pagoMp: any
const cot = () => base.tablas.cotizaciones[0]
const con = (cambios: Record<string, unknown>, moneda = "MXN") => {
  avisos.length = 0
  preferencias = []
  base = supaFalsa({
    cotizaciones: [{ id: COT, negocio_id: "n1", folio: "COT-1", token_publico: TOKEN, estado: "Enviada", total: 1160, anticipo_monto: null, metodo_pago: "50% anticipo / 50% entrega", anticipo_pagado: 0, anticipo_estado: "pendiente", cliente_id: null, aceptada_en: null, vigencia_dias: 30, created_at: new Date().toISOString(), liga_vista_en: "2026-12-01", ...cambios }],
    negocios: [{ id: "n1", nombre: "Taller", plan: "taller" }],
    configuracion_empresa: [{ negocio_id: "n1", nombre_comercial: "Taller", moneda }],
    negocios_mp: [{ negocio_id: "n1", mp_user_id: "9", access_token: "t", refresh_token: "r", expira: "2099-01-01T00:00:00Z", vence: "2099-01-01T00:00:00Z", expira_en: "2099-01-01T00:00:00Z" }],
    negocios_paypal: [], cotizacion_items: [], cotizacion_pagos: [], clientes: [], pedidos: [], pedido_avances: [],
  })
  internetFalso(base, (_m, url, cuerpo) => {
    if (url.pathname === "/checkout/preferences") return preferencias.push(cuerpo), { body: { init_point: "https://mp.prueba/pagar" } }
    if (url.pathname.includes("/v1/payments/")) return { body: pagoMp }
    return undefined
  })
}
const liga = () => paginaPublica(TOKEN) as Promise<any>
const paga = (monto: number) => {
  pagoMp = { id: 77, status: "approved", collector_id: "9", external_reference: `cotizacion:${COT}`, transaction_amount: monto, transaction_amount_refunded: 0, payer: {} }
  return registrarPago("77", "9")
}

describe("la misma tabla que el Cotizador y la tienda", () => {
  it.each(casos.map((c) => [c.caso, c] as const))("%s", async (_n, c) => {
    expect(anticipoDe(c)).toBe(c.pide)
    expect(metodoPagoReal(c, c.moneda)).toBe(c.dice)
    const { caso, moneda, pide, dice, ...fila } = c
    con(fila, moneda)
    expect(await liga()).toMatchObject({
      metodo_pago: dice,
      anticipo: { monto: pide, pagado: c.anticipo_pagado, estado: pide > 0 ? c.anticipo_estado : "sin_anticipo" },
    })
  })
})

describe("anticipo fijo más grande que el total", () => {
  it("se cobra el total, no los $600, y con eso queda pagado", async () => {
    con({ total: 464, anticipo_monto: 600, metodo_pago: "Anticipo de $600, el resto a la entrega" })
    await pagarAnticipo(TOKEN)
    expect(preferencias[0].items[0].unit_price).toBe(464)
    await paga(464)
    expect(cot()).toMatchObject({ anticipo_pagado: 464, anticipo_estado: "pagado", estado: "Pedido" })
  })
})

describe("si pagó una parte y luego acepta", () => {
  it("los avisos dicen lo que falta, no el anticipo completo", async () => {
    con({ anticipo_pagado: 300 })
    await aceptar(TOKEN, "Ana")
    expect(avisos[0].cuerpo).toBe("Total $1,160.00. Falta el resto del anticipo ($280.00); puede pagarlo desde la misma liga.")
    expect(avisos[0].mensajeCliente).toContain("En cuanto se acredite el resto del anticipo ($280.00) arrancamos.")
  })
  it("sin pagos, el anticipo", async () => {
    con({})
    await aceptar(TOKEN, "Ana")
    expect(avisos[0].cuerpo).toBe("Total $1,160.00. Falta el anticipo de $580.00; puede pagarlo desde la misma liga.")
    expect(avisos[0].mensajeCliente).toContain("En cuanto se acredite el anticipo de $580.00 arrancamos.")
  })
  it("sin anticipo no se menciona", async () => {
    con({ metodo_pago: "Contra entrega" })
    await aceptar(TOKEN, "Ana")
    expect(avisos[0].cuerpo).toBe("Total $1,160.00.")
    expect(avisos[0].mensajeCliente).toContain("Te avisamos cuando empecemos.")
  })
})

describe("el taller cambia el total después de cobrar el anticipo", () => {
  it("no se le pide otro anticipo al cliente: sigue pagado y la liga lleva lo que de verdad pagó", async () => {
    con({})
    await paga(580)
    Object.assign(cot(), { total: 2320 })
    expect((await liga()).anticipo).toMatchObject({ estado: "pagado", pagado: 580 })
  })

  it("un aviso repetido de Mercado Pago no le quita lo pagado; una devolución sí", async () => {
    con({})
    await paga(580)
    Object.assign(cot(), { total: 2320 })
    avisos.length = 0
    await paga(580) // el mismo pago, avisado otra vez
    expect(cot()).toMatchObject({ anticipo_pagado: 580, anticipo_estado: "pagado" })
    expect(avisos).toHaveLength(0)
    pagoMp.transaction_amount_refunded = 200
    await registrarPago("77", "9")
    expect(cot()).toMatchObject({ anticipo_pagado: 380, anticipo_estado: "pendiente" })
    expect(avisos[0].cuerpo).toContain("El anticipo ya no está completo (lleva $380.00 de $1,160.00)")
  })
})
