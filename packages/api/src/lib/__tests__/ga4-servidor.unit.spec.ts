import { clientIdDe, cuerpoCompra, ga4ServidorListo, reportarCompraGA4 } from "../ga4-servidor"

describe("ga4-servidor", () => {
  const antes = { ...process.env }
  afterEach(() => {
    process.env = { ...antes }
    jest.restoreAllMocks()
  })

  it("client_id estable y con formato de GA4, sin datos personales", () => {
    expect(clientIdDe("cot:1")).toBe(clientIdDe("cot:1"))
    expect(clientIdDe("cot:1")).not.toBe(clientIdDe("cot:2"))
    expect(clientIdDe("cot:1")).toMatch(/^\d+\.\d+$/)
  })

  it("arma el purchase con transaction_id, moneda en mayúsculas y un artículo", () => {
    const b = cuerpoCompra({
      transaccion: "mp:123",
      valor: 1500.456,
      moneda: "mxn",
      tipo: "anticipo_cotizador",
      semilla: "cot:9",
      articulo: { id: "COT-9", nombre: "Anticipo" },
      comision: 75,
    })
    const e = b.events[0]
    expect(e.name).toBe("purchase")
    expect(e.params.transaction_id).toBe("mp:123")
    expect(e.params.value).toBe(1500.46)
    expect(e.params.currency).toBe("MXN")
    expect(e.params.items).toHaveLength(1)
    expect(e.params.comision_hetna).toBe(75)
  })

  it("sin credenciales no manda nada", async () => {
    delete process.env.GA4_API_SECRET
    const f = jest.spyOn(global, "fetch" as any)
    expect(ga4ServidorListo()).toBe(false)
    expect(await reportarCompraGA4({ transaccion: "x", valor: 10, moneda: "MXN", tipo: "plan_taller", semilla: "t", articulo: { id: "p", nombre: "p" } })).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })

  it("con credenciales manda a GA4 y nunca lanza si falla", async () => {
    process.env.GA4_ID = "G-TEST"
    process.env.GA4_API_SECRET = "s"
    const f = jest.spyOn(global, "fetch" as any).mockRejectedValue(new Error("red"))
    expect(await reportarCompraGA4({ transaccion: "x", valor: 10, moneda: "MXN", tipo: "plan_taller", semilla: "t", articulo: { id: "p", nombre: "p" } })).toBe(false)
    expect(String(f.mock.calls[0][0])).toContain("measurement_id=G-TEST")
  })

  it("valor 0 no se reporta", async () => {
    process.env.GA4_ID = "G-TEST"
    process.env.GA4_API_SECRET = "s"
    const f = jest.spyOn(global, "fetch" as any)
    expect(await reportarCompraGA4({ transaccion: "x", valor: 0, moneda: "MXN", tipo: "plan_taller", semilla: "t", articulo: { id: "p", nombre: "p" } })).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })
})
