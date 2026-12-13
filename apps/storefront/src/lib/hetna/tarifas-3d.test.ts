import { describe, expect, test } from "bun:test"
import { estimar, leerTarifas } from "./estimado"

describe("leerTarifas", () => {
  test("lee las tarifas de corte de antes sin cambios", () => {
    expect(leerTarifas({ "Corte láser": { m2: "650", metro: "12", minimo: 150 } })).toEqual({
      "Corte láser": { m2: 650, metro: 12, minimo: 150 },
    })
  })
  test("lee maquinado, torno e impresión 3D", () => {
    const t = leerTarifas({
      "Maquinado CNC": { m2: 0, hora: 650, preparacion: 800, minimo: 1500 },
      "Torno CNC": { hora: "550" },
      "Impresión 3D": { m2: 0, cm3: 6, gramo: 0, minimo: 150 },
    })
    expect(t["Maquinado CNC"]).toEqual({ m2: 0, metro: undefined, minimo: 1500, hora: 650, preparacion: 800 })
    expect(t["Torno CNC"]).toEqual({ m2: 0, metro: undefined, minimo: 0, hora: 550 })
    expect(t["Impresión 3D"]).toEqual({ m2: 0, metro: undefined, minimo: 150, cm3: 6 })
  })
  test("descarta entradas vacías o basura", () => {
    expect(leerTarifas({ "Maquinado CNC": { preparacion: 500, minimo: 100 }, x: null, y: "a" })).toEqual({})
    expect(leerTarifas(null)).toEqual({})
  })
  test("el estimado plano no da precio con una tarifa 3D", () => {
    expect(estimar({ m2: 0, minimo: 1500, hora: 650 }, { ancho: 100, alto: 100, largo: 400 }, 1)).toBe(0)
  })
})
