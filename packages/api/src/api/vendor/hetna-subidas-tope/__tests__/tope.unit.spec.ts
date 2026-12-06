import { excedeTope } from "../middlewares"

describe("tope de subidas del taller", () => {
  it("corta arriba de 30 MB", () => {
    expect(excedeTope(String(31 * 1024 * 1024))).toBe(true)
    expect(excedeTope(String(5 * 1024 * 1024))).toBe(false)
    expect(excedeTope(undefined)).toBe(false)
  })
})
