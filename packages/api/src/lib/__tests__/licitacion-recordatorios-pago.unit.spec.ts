import { PASOS_PAGO, paso } from "../licitacion-recordatorios"

const DIA = 86_400_000

describe("recordatorios de pago", () => {
  it("avisa a 1, 3, 7 y 14 días de elegir taller", () => {
    expect(paso(0.5 * DIA, PASOS_PAGO)).toBe(0)
    expect(paso(1 * DIA, PASOS_PAGO)).toBe(1)
    expect(paso(4 * DIA, PASOS_PAGO)).toBe(2)
    expect(paso(8 * DIA, PASOS_PAGO)).toBe(3)
    expect(paso(18 * DIA, PASOS_PAGO)).toBe(4)
  })
})
