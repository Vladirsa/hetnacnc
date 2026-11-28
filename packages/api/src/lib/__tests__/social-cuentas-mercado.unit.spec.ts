import { redesDelMercado } from "../social-hub"

const cfg = (cuentas: Record<string, string[]> = {}) => ({ cuentas_mercado: cuentas } as any)

describe("cuentas por mercado del Social Hub", () => {
  it("EE. UU. sin cuentas propias no sale en ninguna red (nunca en las de México)", () => {
    expect(redesDelMercado(cfg(), "us")).toEqual([])
    expect(redesDelMercado(cfg(), "br")).toEqual([])
  })
  it("con cuentas propias sale sólo en ésas", () => {
    expect(redesDelMercado(cfg({ us: ["facebook", "instagram"] }), "us")).toEqual(["facebook", "instagram"])
  })
  it("los mercados en español siguen como antes (cuentas de México si se activan)", () => {
    expect(redesDelMercado(cfg(), "co")).toBeNull()
    expect(redesDelMercado(cfg(), "us_es")).toBeNull()
  })
})
