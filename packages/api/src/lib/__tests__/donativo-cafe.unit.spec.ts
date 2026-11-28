import { MONTOS_CAFE, montoCafeValido, puedeCrearDonativo } from "../donativo-cafe"

describe("donativo café: montos", () => {
  it("acepta sólo 20, 50, 100 y 200 MXN", () => {
    expect([...MONTOS_CAFE]).toEqual([20, 50, 100, 200])
    for (const m of MONTOS_CAFE) expect(montoCafeValido(m)).toBe(m)
  })

  it("acepta el monto como texto de dígitos", () => {
    expect(montoCafeValido("50")).toBe(50)
    expect(montoCafeValido(" 200 ")).toBe(200)
  })

  it("rechaza cualquier otro monto o tipo", () => {
    for (const v of [0, 1, 19, 21, 30, 150, 201, 1000, -20, 20.5, 50.01, NaN, Infinity, "20.0", "abc", "", null, undefined, {}, [20], true]) {
      expect(montoCafeValido(v)).toBeNull()
    }
  })
})

describe("donativo café: límite", () => {
  it("frena a la misma IP después de 10 por hora y se libera después", () => {
    const t = 1_000_000_000_000
    for (let i = 0; i < 10; i++) expect(puedeCrearDonativo("1.2.3.4", 10, 300, t)).toBe(true)
    expect(puedeCrearDonativo("1.2.3.4", 10, 300, t)).toBe(false)
    expect(puedeCrearDonativo("5.6.7.8", 10, 300, t)).toBe(true)
    expect(puedeCrearDonativo("1.2.3.4", 10, 300, t + 3600_001)).toBe(true)
  })
})
