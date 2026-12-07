describe("comprobante de pago del cotizador", () => {
  const antes = process.env.BAJA_SECRET
  beforeAll(() => {
    process.env.BAJA_SECRET = "secreto-de-prueba-123"
  })
  afterAll(() => {
    process.env.BAJA_SECRET = antes
  })
  it("la liga del taller sólo vale con su firma", () => {
    const { firmaComprobante, firmaValida, ligaTaller } = require("../cotizacion-comprobante")
    const id = "comp_" + "a".repeat(32)
    const f = firmaComprobante(id)
    expect(f).toHaveLength(32)
    expect(firmaValida(id, f)).toBe(true)
    expect(firmaValida("comp_" + "b".repeat(32), f)).toBe(false)
    expect(firmaValida(id, "x".repeat(32))).toBe(false)
    expect(firmaValida(id, "")).toBe(false)
    expect(ligaTaller(id)).toContain(`/api/comprobante/${id}?f=${f}`)
  })
  it("sin secreto propio no hay firma y ninguna liga vale", () => {
    jest.resetModules()
    const s = process.env.BAJA_SECRET
    process.env.BAJA_SECRET = "supersecret"
    const c = process.env.COOKIE_SECRET, j = process.env.JWT_SECRET
    delete process.env.COOKIE_SECRET
    delete process.env.JWT_SECRET
    const { firmaComprobante, firmaValida } = require("../cotizacion-comprobante")
    const id = "comp_" + "a".repeat(32)
    expect(firmaComprobante(id)).toBe("")
    expect(firmaValida(id, "")).toBe(false)
    process.env.BAJA_SECRET = s
    if (c) process.env.COOKIE_SECRET = c
    if (j) process.env.JWT_SECRET = j
  })
})
