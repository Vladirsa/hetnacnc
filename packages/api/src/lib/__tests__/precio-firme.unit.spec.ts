import { esServicioPF, firmarOferta, leerMedidasPF, leerOferta } from "../precio-firme"

describe("Precio firme HETNA", () => {
  const base = { s: "sel_1", t: "tipo_1", v: "laser" as const, m: leerMedidasPF({ largo: 300, ancho: 200, corte_mm: 1500 }), c: 2, total: 580, sub: 500, iva: 80, dias: 3 }
  it("la oferta firmada se lee igual y no se puede cambiar el precio", () => {
    const tok = firmarOferta({ ...base, exp: Date.now() + 60_000 })
    expect(leerOferta(tok)?.total).toBe(580)
    const [cuerpo, firma] = tok.split(".")
    const otro = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(cuerpo, "base64url").toString()), total: 1 })).toString("base64url")
    expect(leerOferta(`${otro}.${firma}`)).toBeNull()
  })
  it("una oferta vencida ya no vale", () => {
    expect(leerOferta(firmarOferta({ ...base, exp: Date.now() - 1 }))).toBeNull()
  })
  it("sólo servicios con precio firme y medidas acotadas", () => {
    expect(esServicioPF("laser")).toBe(true)
    expect(esServicioPF("maquinado")).toBe(false)
    expect(leerMedidasPF({ largo: -5, ancho: "abc", corte_mm: 1e12 })).toMatchObject({ largo: 0, ancho: 0, corte_mm: 100_000_000 })
  })
})
