import { describe, expect, test } from "bun:test"

import { sumarPrecios } from "../cotizador/sumar-precios"
import { entradaImpresion, entradasPorMaterial } from "./precioTrabajo"

describe("suma de precios de un trabajo con varios materiales", () => {
  const a = { minimo: 100, recomendado: 120, maximo: 150 }
  test("suma los rangos", () => {
    expect(sumarPrecios([a, { minimo: 10, recomendado: 20, maximo: 30 }] as any)).toMatchObject({ minimo: 110, recomendado: 140, maximo: 180 })
  })
  test("si a un material le falta precio no enseña un total incompleto", () => {
    expect(sumarPrecios([a, null] as any)).toBeNull()
    expect(sumarPrecios([])).toBeNull()
  })
})

/** Caja cerrada de x × y × z mm como lista de triángulos. */
function caja(x: number, y: number, z: number): number[] {
  const v = [[0, 0, 0], [x, 0, 0], [x, y, 0], [0, y, 0], [0, 0, z], [x, 0, z], [x, y, z], [0, y, z]]
  const caras = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
  return caras.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap((i) => v[i]))
}

describe("lo que se le pide al precio en vivo", () => {
  test("impresión 3D: medidas en cm y volumen de la malla", () => {
    expect(entradaImpresion(caja(100, 50, 20))).toMatchObject({ servicio: "impresion_3d", largo: 10, ancho: 5, alto: 2, volumen_cm3: 100, cantidad: 1 })
    expect(entradaImpresion([])).toBeNull()
  })
  test("una sola pared cobra por su peso, no por el sólido", () => {
    // 12.4 g de PLA son 10 cm³; el estimador imprime el 45 % de lo que se le da
    expect(entradaImpresion(caja(100, 50, 20), 12.4)!.volumen_cm3).toBeCloseTo(10 / 0.45, 1)
  })
  test("corte: una entrada por material con lo que se usa de la hoja, sin contar el borde", () => {
    const cuadro = (n: number, capa: string) => ({ capa, cerrado: true, pts: [[0, 0], [n, 0], [n, n], [0, n]] })
    const hoja = { trazos: [cuadro(600, "HOJA"), cuadro(100, "CORTE")] }
    const r = entradasPorMaterial([
      { material: "MDF 6 mm", resultado: { hojas: [hoja, hoja] } as any },
      { material: "Acrílico 3 mm", resultado: { hojas: [{ trazos: [cuadro(600, "HOJA")] }] } as any },
    ])
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ servicio: "laser_co2", ancho: 10, largo: 10, corte_mm: 400, cantidad: 2 })
  })
})
