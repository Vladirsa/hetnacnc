import { comisionDelTaller, enPromo, periodoPromo, sumarMeses } from "../comision-promo"

const DESDE = new Date("2026-11-28T06:00:00Z")

describe("comisión de bienvenida", () => {
  it("taller nuevo: 3 meses desde su alta", () => {
    const t = { id: "sel_1", created_at: "2026-12-10T12:00:00Z", metadata: {} }
    const p = periodoPromo(t, DESDE)
    expect(p.meses).toBe(3)
    expect(p.fin.toISOString().slice(0, 10)).toBe("2027-03-10")
    expect(enPromo(t, Date.parse("2027-03-09T00:00:00Z"), DESDE)).toBe(true)
    expect(enPromo(t, Date.parse("2027-03-11T00:00:00Z"), DESDE)).toBe(false)
  })
  it("fundador: 6 meses", () => {
    const t = { id: "sel_2", created_at: "2027-01-01T00:00:00Z", metadata: { fundador: true } }
    expect(periodoPromo(t, DESDE).fin.toISOString().slice(0, 10)).toBe("2027-07-01")
  })
  it("taller que ya existía: cuenta desde el inicio de la promoción", () => {
    const t = { id: "sel_3", created_at: "2026-06-01T00:00:00Z", metadata: { fundador: "true" } }
    const p = periodoPromo(t, DESDE)
    expect(p.inicio.toISOString()).toBe(DESDE.toISOString())
    expect(p.fin.toISOString().slice(0, 10)).toBe("2027-05-28")
  })
  it("fin de mes: 30 nov + 3 meses = 28 feb", () => {
    expect(sumarMeses(new Date("2026-11-30T00:00:00Z"), 3).toISOString().slice(0, 10)).toBe("2027-02-28")
  })
  it("lo que paga hoy", () => {
    const t = { id: "sel_4", created_at: "2026-12-01T00:00:00Z", metadata: {} }
    expect(comisionDelTaller(t, Date.parse("2026-12-15T00:00:00Z")).pct).toBe(1)
    expect(comisionDelTaller(t, Date.parse("2027-04-01T00:00:00Z")).pct).toBe(5)
  })
})
