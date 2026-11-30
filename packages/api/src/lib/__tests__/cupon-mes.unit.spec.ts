import { cuponDelMes, esCuponHetna, esCuponMes } from "../cupones"

describe("cupón del mes", () => {
  const antes = { ...process.env }
  afterEach(() => {
    process.env = { ...antes }
  })
  it("un código por mes, con la hora de México", () => {
    expect(cuponDelMes(new Date("2026-12-10T18:00:00Z")).code).toBe("NAVIDAD26")
    expect(cuponDelMes(new Date("2027-01-01T05:00:00Z")).code).toBe("NAVIDAD26") // 31 dic, 23:00 en CDMX
    expect(cuponDelMes(new Date("2027-01-01T07:00:00Z")).code).toBe("ANIONUEVO27")
    const c = cuponDelMes(new Date("2027-05-15T12:00:00Z"))
    expect(c.code).toBe("MAMA27")
    expect(c.desde.toISOString()).toBe("2027-05-01T06:00:00.000Z")
    expect(c.hasta.toISOString()).toBe("2027-06-01T06:00:00.000Z")
  })
  it("lo reconoce como cupón de HETNA (lo paga HETNA) y se puede apagar", () => {
    expect(esCuponMes("navidad26")).toBe(true)
    expect(esCuponHetna("PAPA27")).toBe(true)
    expect(esCuponMes("NAVIDAD")).toBe(false)
    expect(esCuponMes("OTRO26")).toBe(false)
    process.env.CUPON_MES = "off"
    expect(esCuponMes("NAVIDAD26")).toBe(false)
  })
})
