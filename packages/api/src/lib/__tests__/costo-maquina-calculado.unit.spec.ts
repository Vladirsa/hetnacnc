import { costoHoraMaquinaCalculado } from "../estimador-referencia"

describe("costoHoraMaquinaCalculado", () => {
  it("sin datos de máquina devuelve 0 (se usa el costo manual)", () => {
    expect(costoHoraMaquinaCalculado(undefined)).toBe(0)
    expect(costoHoraMaquinaCalculado({})).toBe(0)
  })

  it("depreciación + energía + mantenimiento + consumibles", () => {
    // 120,000 / (5 años × 12 × 160 h) = 12.5 ; energía 2 kWh × 2.5 = 5 ; mant 1,600/160 = 10 ; consumibles 2
    const h = costoHoraMaquinaCalculado({ valorAdquisicion: 120000, vidaUtilAnos: 5, horasMes: 160, consumoKwh: 2, costoKwh: 2.5, mantenimientoMes: 1600, consumiblesHora: 2 })
    expect(h).toBe(29.5)
  })

  it("sin horas o vida útil no divide entre cero", () => {
    expect(costoHoraMaquinaCalculado({ valorAdquisicion: 100000, vidaUtilAnos: 0, horasMes: 160 })).toBe(0)
    expect(costoHoraMaquinaCalculado({ valorAdquisicion: 100000, vidaUtilAnos: 5, horasMes: 0 })).toBe(0)
  })
})
