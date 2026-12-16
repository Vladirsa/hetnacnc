import { describe, expect, test } from "bun:test"
import { descuentoPorCantidad, estimar, estimarImpresion, estimarPorHora, leerDescuentos, leerTarifas } from "./estimado"

const m = { ancho: 100, alto: 100, largo: 400 } // 0.01 m², 0.4 m

describe("descuentos por volumen", () => {
  test("sin descuentos el precio no cambia", () => {
    const t = { m2: 1000, metro: 10, minimo: 0 }
    expect(estimar(t, m, 100)).toBe(Math.round((100 * (10 + 4)) / 10) * 10)
  })
  test("toma el escalón más alto alcanzado", () => {
    const t = { m2: 0, minimo: 0, descuentos: [{ desde: 100, pct: 10 }, { desde: 500, pct: 15 }] }
    expect(descuentoPorCantidad(t, 50)).toBe(0)
    expect(descuentoPorCantidad(t, 100)).toBe(10)
    expect(descuentoPorCantidad(t, 499)).toBe(10)
    expect(descuentoPorCantidad(t, 1000)).toBe(15)
  })
  test("se aplica en corte, impresión 3D y maquinado", () => {
    const d = [{ desde: 10, pct: 10 }]
    expect(estimar({ m2: 1000, minimo: 0, descuentos: d }, m, 10)).toBe(90)
    expect(estimarImpresion({ m2: 0, cm3: 10, minimo: 0, descuentos: d }, 10, 10)).toBe(900)
    expect(estimarPorHora({ m2: 0, hora: 600, minimo: 0, descuentos: d }, 60, 10)).toBe(5400)
  })
  test("el pedido mínimo sigue mandando", () => {
    expect(estimar({ m2: 1000, minimo: 500, descuentos: [{ desde: 10, pct: 50 }] }, m, 10)).toBe(500)
  })
  test("ignora valores inválidos y limita a 3 escalones ordenados", () => {
    expect(
      leerDescuentos([
        { desde: 500, pct: "15" },
        { desde: 1, pct: 10 },
        { desde: 100, pct: 80 },
        { desde: 50, pct: 0 },
        null,
        { desde: 20, pct: 5 },
        { desde: 20, pct: 7 },
        { desde: 1000, pct: 20 },
        { desde: 2000, pct: 25 },
      ]),
    ).toEqual([{ desde: 20, pct: 5 }, { desde: 500, pct: 15 }, { desde: 1000, pct: 20 }])
    expect(leerDescuentos("x")).toEqual([])
  })
  test("leerTarifas conserva los descuentos válidos", () => {
    const t = leerTarifas({ "Corte láser": { m2: 650, minimo: 150, descuentos: [{ desde: "100", pct: "10" }] } })
    expect(t["Corte láser"].descuentos).toEqual([{ desde: 100, pct: 10 }])
  })
})
