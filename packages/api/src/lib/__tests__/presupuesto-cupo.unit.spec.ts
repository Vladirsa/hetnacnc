import { decidirPresupuesto } from "../presupuesto-cupo"

describe("PDF del presupuesto (B5)", () => {
  const base = { planPago: false, pagado: false, clave: "abc12345", usadasMes: [] as string[] }
  it("con cuenta gratis el primero del mes se suelta y se anota", () => {
    expect(decidirPresupuesto(base)).toEqual({ ok: true, motivo: "gratis", anotar: true })
  })
  it("el mismo diseño se reabre sin gastar otro", () => {
    expect(decidirPresupuesto({ ...base, usadasMes: ["abc12345"] })).toEqual({ ok: true, motivo: "repetido", anotar: false })
  })
  it("un segundo diseño en el mes se niega", () => {
    expect(decidirPresupuesto({ ...base, usadasMes: ["otro0000"] })).toEqual({ ok: false })
  })
  it("pagar la descarga o tener plan lo suelta sin límite", () => {
    expect(decidirPresupuesto({ ...base, pagado: true, usadasMes: ["otro0000"] })).toEqual({ ok: true, motivo: "pagado", anotar: false })
    expect(decidirPresupuesto({ ...base, planPago: true, usadasMes: ["otro0000"] })).toEqual({ ok: true, motivo: "plan", anotar: false })
  })
  it("la otra clave del mismo proyecto (alias) cuenta como el mismo diseño", () => {
    expect(decidirPresupuesto({ ...base, alias: "paso2xyz", usadasMes: ["paso2xyz"] })).toEqual({ ok: true, motivo: "repetido", anotar: false })
  })
})
