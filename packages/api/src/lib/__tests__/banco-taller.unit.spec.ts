// A dónde se deposita: la cuenta del taller en la liga de la cotización y en
// los correos internos de "Transferir al taller".
import { internetFalso, supaFalsa } from "./bases-falsas"

process.env.COTIZADOR_SUPABASE_SERVICE_KEY = "x"
process.env.HETNA_LEADS_EMAIL = ""

import { bancoDeDiseno, paginaPublica } from "../cotizacion-liga"
import { cuentaParaTransferir, textoCuentaTaller } from "../cuenta-taller-banco"

const TOKEN = "a".repeat(40)
const DISENO = { banco: "BBVA", titular: "Luis Robles", clabe: "0321 8000 0118 3597 19", cuenta: "", tarjeta: "", firma_url: "https://x/firma.png", campos: { banco: true } }
const LIMPIO = { banco: "BBVA", titular: "Luis Robles", clabe: "032180000118359719", cuenta: "", tarjeta: "" }

const base = (config: any = {}, cot: any = {}) =>
  supaFalsa({
    negocios: [{ id: "n1", nombre: "Taller", plan: "pro" }],
    configuracion_empresa: [{ negocio_id: "n1", moneda: "USD", ...config }],
    negocios_paypal: [],
    negocios_mp: [],
    cotizacion_items: [],
    cotizacion_pagos: [],
    clientes: [],
    cotizaciones: [{ id: "c1", negocio_id: "n1", folio: "C-1", token_publico: TOKEN, total: 1000, anticipo_monto: 500, anticipo_pagado: 0, anticipo_estado: "pendiente", estado: "Enviada", created_at: new Date().toISOString(), vigencia_dias: 15, liga_vista_en: "2026-12-01", ...cot }],
  })
const pagina = async (b: any) => {
  internetFalso(b, () => ({ body: {} }) as any)
  return (await paginaPublica(TOKEN)) as any
}

describe("datos bancarios del taller en la liga", () => {
  it("con anticipo pendiente se ve a dónde depositar, y nada más del diseño", async () => {
    const c = await pagina(base({ pdf_diseno: DISENO }))
    expect(c.anticipo.banco).toEqual(LIMPIO)
    expect(JSON.stringify(c)).not.toContain("firma")
  })

  it("no salen si el anticipo ya se pagó, si se rechazó o si venció", async () => {
    for (const cot of [
      { anticipo_pagado: 500, anticipo_estado: "pagado" },
      { estado: "Rechazada" },
      { created_at: "2026-01-01T00:00:00Z" },
    ]) {
      const c = await pagina(base({ pdf_diseno: DISENO }, cot))
      expect(c.anticipo.banco).toBeNull()
      expect(JSON.stringify(c)).not.toContain(LIMPIO.clabe)
    }
  })

  it("si falta la columna, la liga sigue igual y conserva la moneda", async () => {
    const b = base()
    b.estado.falla = (_m: string, r: string) => r.includes("pdf_diseno") && "column configuracion_empresa.pdf_diseno does not exist"
    const c = await pagina(b)
    expect(c.anticipo).toMatchObject({ banco: null, acepta_comprobante: true })
    expect(c.moneda).toBe("USD")
  })

  it("respeta el interruptor del taller y pide al menos un número", () => {
    expect(bancoDeDiseno(DISENO)).toEqual(LIMPIO)
    expect(bancoDeDiseno(JSON.stringify(DISENO))).toEqual(LIMPIO)
    expect(bancoDeDiseno({ ...DISENO, campos: { banco: false } })).toBeNull()
    expect(bancoDeDiseno({ ...DISENO, campos: undefined })).toEqual(LIMPIO)
    expect(bancoDeDiseno({ banco: "BBVA", titular: "Luis" })).toBeNull()
    for (const x of [null, undefined, "", "{mal", [], 5]) expect(bancoDeDiseno(x)).toBeNull()
  })
})

describe("cuenta del taller en los correos de HETNA", () => {
  it("dice la CLABE, el banco y el titular, y avisa lo que falta", () => {
    expect(textoCuentaTaller({ account_number: LIMPIO.clabe, bank_name: "BBVA", holder_name: "Luis <b>" })).toBe(
      `CLABE del taller: <strong>${LIMPIO.clabe}</strong> · BBVA · Titular: Luis &lt;b&gt;`
    )
    expect(textoCuentaTaller({ account_number: "123" })).toMatch(/^Cuenta del taller: <strong>123<\/strong> · Falta el nombre del titular\. No es una CLABE válida/)
    expect(textoCuentaTaller(null)).toContain("no la ha guardado")
  })

  it("lee la cuenta vigente de ese taller", async () => {
    const pasos: any[] = []
    const q: any = {}
    for (const m of ["where", "whereNull", "orderBy"]) q[m] = (...a: any[]) => (pasos.push([m, ...a]), q)
    q.first = async () => ({ account_number: LIMPIO.clabe, holder_name: "Luis" })
    const knex: any = (t: string) => (pasos.push(t), q)
    expect(await cuentaParaTransferir(knex, "sel_1")).toContain(LIMPIO.clabe)
    expect(pasos).toEqual(["payment_details", ["where", { seller_id: "sel_1" }], ["whereNull", "deleted_at"], ["orderBy", "updated_at", "desc"]])
  })

  it("si la base falla, el correo sale y lo dice", async () => {
    const roto: any = () => { throw new Error("sin tabla") }
    expect(await cuentaParaTransferir(roto, "sel_1")).toContain("no se pudo leer")
    expect(await cuentaParaTransferir(roto, null)).toContain("no la ha guardado")
  })
})
