import { limpiarTaller, planVigente } from "../proteger-vendedores"

describe("plan vigente que se publica del taller", () => {
  const ahora = Date.parse("2026-12-01T00:00:00Z")
  it("plan sin vencer, vencido y de fundador", () => {
    expect(planVigente({ plan: "pro", plan_vence: "2027-01-01" }, ahora)).toBe("pro")
    expect(planVigente({ plan: "pro", plan_vence: "2026-11-01" }, ahora)).toBeNull()
    expect(planVigente({ plan: "Industrial" }, ahora)).toBe("industrial")
    expect(planVigente({ fundador: true, plan_pro_hasta: "2027-02-01" }, ahora)).toBe("pro")
    expect(planVigente({ plan: "gratis" }, ahora)).toBeNull()
  })
  it("no publica la fecha ni deja que el taller ponga plan_vigente", () => {
    const r = limpiarTaller({ id: "s", email: "x@y.z", metadata: { plan: "pro", plan_vence: "2020-01-01", plan_vigente: "industrial" } }) as any
    expect(r.email).toBeUndefined()
    expect(r.metadata.plan_vence).toBeUndefined()
    expect(r.metadata.plan_vigente).toBeNull()
  })
})
