describe("comisión de licitaciones con aviso de 15 días", () => {
  const cargar = () => {
    jest.resetModules()
    return require("../licitacion-cobro")
  }
  afterEach(() => delete process.env.COMISION_LICITACION_DESDE)

  it("antes de la fecha no se fija comisión", () => {
    process.env.COMISION_LICITACION_DESDE = "2999-01-01T00:00:00-06:00"
    expect(cargar().pctComision("taller")).toBe(0)
  })
  it("desde la fecha es 1% en todos los planes", () => {
    process.env.COMISION_LICITACION_DESDE = "2000-01-01T00:00:00-06:00"
    const { pctComision } = cargar()
    for (const p of ["gratis", "taller", "pro", "industrial"]) expect(pctComision(p)).toBe(1)
  })
  it("por omisión empieza el 13 dic 2026 (15 días después de publicar los términos 1.8)", () => {
    expect(new Date(cargar().COMISION_DESDE).toISOString()).toBe("2026-12-13T06:00:00.000Z")
  })
})
