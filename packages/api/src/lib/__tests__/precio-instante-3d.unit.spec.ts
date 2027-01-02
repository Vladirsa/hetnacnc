// Fase 21: precio al instante en impresión 3D con material y relleno que elige el cliente.

import { estimar } from "../cotizador-motor"

const tipo = { id: "t1", nombre: "Impresión 3D FDM", formula: "por_volumen", factor: 1 } as any
const tarifas = { costo_pla: 0.5, tarifa_hora: 80, minimo: 10, relleno_pct: 20, factor_rapida: 1 }
const costos = { mermaPct: 0, markupMaterialPct: 0 } as any
const base = { largo: 50, ancho: 50, alto: 50, volumen_cm3: 100 }
const precio = (medidas: any) => {
  const r = estimar({ tipo, tarifas, rangos: [], costos, medidas, cantidad: 1 })
  if (!r.estimable) throw new Error("no estimable")
  return r
}

describe("precio al instante 3D", () => {
  it("sin elegir nada calcula igual que antes (PLA y relleno del taller)", () => {
    const r = precio(base)
    expect(r.detalle.gramos).toBeCloseTo(100 * (0.3 + 0.7 * 0.2) * 1.24, 5)
  })

  it("más relleno pesa y cuesta más", () => {
    const ligero = precio({ ...base, relleno_pct: 15 })
    const solido = precio({ ...base, relleno_pct: 100 })
    expect(solido.detalle.gramos).toBeGreaterThan(ligero.detalle.gramos)
    expect(solido.recomendado).toBeGreaterThan(ligero.recomendado)
  })

  it("el TPU cuesta más que el PLA y usa su propia densidad", () => {
    const pla = precio({ ...base, material: "pla", relleno_pct: 30 })
    const tpu = precio({ ...base, material: "tpu", relleno_pct: 30 })
    expect(tpu.recomendado).toBeGreaterThan(pla.recomendado)
    expect(tpu.detalle.gramos / pla.detalle.gramos).toBeCloseTo(1.21 / 1.24, 5)
  })

  it("usa el costo del material que capturó el taller", () => {
    const sinCosto = precio({ ...base, material: "petg" })
    const conCosto = estimar({ tipo, tarifas: { ...tarifas, costo_petg: 2 }, rangos: [], costos, medidas: { ...base, material: "petg" }, cantidad: 1 }) as any
    expect(conCosto.recomendado).toBeGreaterThan(sinCosto.recomendado)
  })

  it("ignora un material o relleno inventado", () => {
    expect(precio({ ...base, material: "oro", relleno_pct: 900 }).recomendado).toBe(precio(base).recomendado)
  })
})
