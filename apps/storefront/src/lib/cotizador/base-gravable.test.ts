import { describe, expect, test } from "bun:test"

import { baseGravable } from "./base-gravable"

const r2 = (n: number) => Math.round(n * 100) / 100
const cot = (x: Partial<Parameters<typeof baseGravable>[0]>) => ({ subtotal: 0, descuento_pct: 0, descuento_fijo: 0, iva_pct: 16, iva: 0, envio: 0, ...x })
/** La cuenta del Cotizador (Cotizacion.baseGravable y montoIva), con el envío dentro o fuera del IVA. */
const delCotizador = (subtotal: number, pct: number, fijo: number, envio: number, tasa: number, conEnvio: boolean) => {
  const base = r2(r2(subtotal - r2((subtotal * pct) / 100 + fijo)) + (conEnvio ? envio : 0))
  return { base, c: cot({ subtotal, descuento_pct: pct, descuento_fijo: fijo, envio, iva_pct: tasa, iva: r2((base * tasa) / 100) }) }
}

describe("base gravable de la liga", () => {
  test("sin descuento ni envío es el subtotal, aunque el IVA redondeado dé 3 centavos menos", () => {
    const c = cot({ subtotal: 10000.03, iva: 1600 })
    expect(r2(c.iva / 0.16)).toBe(10000) // lo que salía antes
    expect(baseGravable(c)).toEqual({ base: 10000.03, ivaConEnvio: true })
  })
  test("con descuento en porcentaje y fijo cuadra con los renglones de arriba", () => {
    const { base, c } = delCotizador(8754.37, 7.5, 250, 0, 16, true)
    expect(base).toBe(7847.79)
    expect(baseGravable(c).base).toBe(base)
  })
  test("el envío cuenta sólo si el IVA lo incluyó (las cotizaciones de antes no lo gravaban)", () => {
    const nueva = delCotizador(1000.02, 0, 0, 350.55, 16, true), vieja = delCotizador(1000.02, 0, 0, 350.55, 16, false)
    expect(baseGravable(nueva.c)).toEqual({ base: 1350.57, ivaConEnvio: true })
    expect(baseGravable(vieja.c)).toEqual({ base: 1000.02, ivaConEnvio: false })
  })
  test("en miles de cotizaciones da la misma base que el Cotizador", () => {
    let distintas = 0, antes = 0
    for (let i = 1; i <= 6000; i++) {
      const tasa = [16, 8, 18, 19][i % 4]
      const { base, c } = delCotizador(r2(400 + i * 13.37), i % 3 ? 0 : i % 25, i % 5 ? 0 : 99.9, i % 2 ? 0 : 180.45, tasa, i % 7 !== 0)
      if (baseGravable(c).base !== base) distintas++
      if (r2(c.iva / (tasa / 100)) !== base) antes++
    }
    expect(distintas).toBe(0)
    expect(antes).toBeGreaterThan(3000) // la división fallaba en más de la mitad
  })
  test("si la suma no da el IVA guardado se queda lo que dice el IVA", () => {
    // $4,000 de $10,000 no llevan IVA
    expect(baseGravable(cot({ subtotal: 10000, iva: 960 })).base).toBe(6000)
  })
  test("sin IVA no hay base que enseñar", () => {
    expect(baseGravable(cot({ subtotal: 500, iva_pct: 0, envio: 90 }))).toEqual({ base: 0, ivaConEnvio: true })
    expect(baseGravable(cot({ subtotal: 500, iva_pct: 16 }))).toEqual({ base: 0, ivaConEnvio: true })
  })
  test("un centavo de más en el IVA (redondeo viejo) no la mueve; en pesos sin centavos, un peso", () => {
    expect(baseGravable(cot({ subtotal: 999.99, iva: 160.01 })).base).toBe(999.99)
    expect(baseGravable(cot({ subtotal: 999.99, iva: 160.03 })).base).toBe(1000.19)
    expect(baseGravable(cot({ subtotal: 153999, iva_pct: 19, iva: 29260 }), "COP").base).toBe(153999)
    expect(baseGravable(cot({ subtotal: 153999, iva_pct: 19, iva: 29260 })).base).toBe(154000)
  })
})
