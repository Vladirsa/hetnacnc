import { describe, expect, test } from "bun:test"
import { cobroTrabajo, hojasNecesarias, piezasPorHoja } from "./cobro-trabajo"

describe("cobro del trabajo de router", () => {
  test("piezas por hoja 600x400 con orilla y separación", () => {
    expect(piezasPorHoja(600, 400)).toBe(9)
    expect(hojasNecesarias(600, 400, 10)).toBe(2)
  })
  test("pieza más grande que la hoja: una hoja por pieza", () => {
    expect(hojasNecesarias(3000, 500, 3)).toBe(3)
  })
  test("por minuto usa el tiempo de máquina", () => {
    const r = cobroTrabajo({ modo: "minuto", minutos: 7.2, cantidad: 1, hojas: 1, tarifaMin: 5, tarifaPieza: 0, tarifaHoja: 0 })
    expect(r?.importe).toBe(36)
    expect(r?.formula).toBe("7.2 min × $5/min")
  })
  test("por pieza y por hoja", () => {
    expect(cobroTrabajo({ modo: "pieza", minutos: 0, cantidad: 10, hojas: 2, tarifaMin: 0, tarifaPieza: 25, tarifaHoja: 0 })?.importe).toBe(250)
    expect(cobroTrabajo({ modo: "hoja", minutos: 0, cantidad: 10, hojas: 2, tarifaMin: 0, tarifaPieza: 0, tarifaHoja: 300 })?.importe).toBe(600)
  })
  test("sin tarifa avisa qué falta y no inventa precio", () => {
    const r = cobroTrabajo({ modo: "hoja", minutos: 0, cantidad: 1, hojas: 1, tarifaMin: 0, tarifaPieza: 0, tarifaHoja: 0 })
    expect(r?.importe).toBe(0)
    expect(r?.falta).toBe("Tarifa por hoja de router")
  })
  test("modo m2 (configuración anterior) lo deja al motor", () => {
    expect(cobroTrabajo({ modo: "m2", minutos: 1, cantidad: 1, hojas: 1, tarifaMin: 5, tarifaPieza: 5, tarifaHoja: 5 })).toBeNull()
  })
})
