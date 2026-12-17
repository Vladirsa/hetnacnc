import { adelantoDe, pctAdelantoTaller } from "../licitacion-cobro"

describe("adelanto al taller (cobra HETNA)", () => {
  it("por omisión es 50 % y se puede apagar o limitar", () => {
    expect(pctAdelantoTaller({})).toBe(50)
    expect(pctAdelantoTaller({ ADELANTO_TALLER_PCT: "0" })).toBe(0)
    expect(pctAdelantoTaller({ ADELANTO_TALLER_PCT: "30" })).toBe(30)
    expect(pctAdelantoTaller({ ADELANTO_TALLER_PCT: "100" })).toBe(90)
    expect(pctAdelantoTaller({ ADELANTO_TALLER_PCT: "abc" })).toBe(50)
  })
  it("calcula el adelanto sobre lo que le toca al taller y a centavos", () => {
    expect(adelantoDe(1000, 50)).toBe(500)
    expect(adelantoDe(1234.57, 50)).toBe(617.29)
    expect(adelantoDe(0, 50)).toBe(0)
    expect(adelantoDe(-10, 50)).toBe(0)
  })
})
