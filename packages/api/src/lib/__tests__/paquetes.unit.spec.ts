import { calcularPaquete, escalonPara, type LineaPaquete } from "../paquetes"

const L = (id: string, base: number, extra: Partial<LineaPaquete> = {}): LineaPaquete => ({ id, producto: `p-${id}`, base, tope: 20, ...extra })

describe("Arma tu paquete", () => {
  it("escalones 3/6/9/12 → 5/10/15/20 %", () => {
    expect([0, 2, 3, 5, 6, 8, 9, 11, 12, 30].map(escalonPara)).toEqual([0, 0, 5, 5, 10, 10, 15, 15, 20, 20])
  })

  it("11 archivos baratos + 1 pieza cara no llegan a 20 %", () => {
    const lineas = [...Array.from({ length: 11 }, (_, i) => L(`a${i}`, 30)), L("cara", 5000)]
    const r = calcularPaquete(lineas)
    expect(r.contados).toBe(1)
    expect(r.pct).toBe(0)
    expect(r.lineas.find((l) => l.id === "cara")?.precio).toBe(5000)
  })

  it("cuenta productos distintos, no unidades", () => {
    const r = calcularPaquete([L("a", 200), { ...L("a2", 200), producto: "p-a" }, L("b", 200)])
    expect(r.contados).toBe(2)
    expect(r.siguiente).toEqual({ faltan: 1, pct: 5 })
  })

  it("aplica el menor entre escalón y tope; rebajados y sin tope no reciben", () => {
    const lineas = [
      L("casa", 1000),
      L("taller10", 1000, { tope: 10 }),
      L("sinTope", 1000, { tope: 0 }),
      L("rebajado", 1000, { rebajado: true }),
      L("e", 100),
      L("f", 100),
      L("g", 100),
      L("h", 100),
      L("i", 100),
    ]
    const r = calcularPaquete(lineas)
    expect(r.contados).toBe(9)
    expect(r.pct).toBe(15)
    const precio = (id: string) => r.lineas.find((l) => l.id === id)?.precio
    expect(precio("casa")).toBe(850)
    expect(precio("taller10")).toBe(900)
    expect(precio("sinTope")).toBe(1000)
    expect(precio("rebajado")).toBe(1000)
    expect(r.siguiente).toEqual({ faltan: 3, pct: 20 })
  })

  it("los excluidos (gratis, créditos, servicios) no cuentan ni reciben", () => {
    const r = calcularPaquete([L("a", 300), L("b", 300), L("srv", 300, { excluido: true })])
    expect(r.contados).toBe(2)
    expect(r.lineas.every((l) => l.pct === 0)).toBe(true)
  })

  it("al quitar un producto baja el escalón", () => {
    const seis = Array.from({ length: 6 }, (_, i) => L(`x${i}`, 150))
    expect(calcularPaquete(seis).pct).toBe(10)
    expect(calcularPaquete(seis.slice(0, 5)).pct).toBe(5)
    expect(calcularPaquete(seis.slice(0, 5)).lineas[0].precio).toBe(142.5)
  })
})

import { esPrecioDelPaquete, topeDeProducto } from "../paquetes-carrito"

describe("marca del paquete en el renglón", () => {
  it("sólo es del paquete si el precio cuadra con base × (1 − pct)", () => {
    expect(esPrecioDelPaquete({ unit_price: 850, metadata: { paquete: { pct: 15, base: 1000 } } })).toBe(true)
    expect(esPrecioDelPaquete({ unit_price: 1000, metadata: { paquete: { pct: 0, base: 1000 } } })).toBe(true)
    // Marca puesta por el cliente en un renglón con otro precio (CAM, cotización): no es del paquete
    expect(esPrecioDelPaquete({ unit_price: 4321, metadata: { paquete: { pct: 0, base: 100 } } })).toBe(false)
    expect(esPrecioDelPaquete({ unit_price: 80, metadata: { paquete: { pct: 90, base: 800 } } })).toBe(false)
    expect(esPrecioDelPaquete({ unit_price: 100, metadata: {} })).toBe(false)
  })
  it("tope del taller entre 0 y 20", () => {
    expect([undefined, "x", -5, 7.4, 15, 50].map((v) => topeDeProducto({ paquete_tope: v }))).toEqual([0, 0, 0, 7, 15, 20])
  })
})
