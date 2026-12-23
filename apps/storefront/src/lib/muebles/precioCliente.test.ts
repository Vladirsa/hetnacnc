import { describe, expect, test } from "bun:test"
import { partidasPresupuesto } from "@/lib/generador/planosTaller"
import { PRESUPUESTO_INICIO } from "@/lib/generador/presupuestoMueble"
import { guardarVenta, numeroEscrito, precioCliente, ventaValida } from "./precioCliente"

describe("precio al cliente", () => {
  test("material más mano de obra, con ganancia y con IVA", () => {
    const p = precioCliente(5000, { manoObra: 2000, margen: 30, iva: true })
    expect(p.costo).toBe(7000)
    expect(p.ganancia).toBe(2100)
    expect(p.subtotal).toBe(9100)
    expect(p.iva).toBe(1456)
    expect(p.total).toBe(10556)
  })

  test("sin IVA y sin ganancia el precio es el costo", () => {
    const p = precioCliente(1234.5, { manoObra: 0, margen: 0, iva: false })
    expect(p.total).toBe(1234.5)
    expect(p.ganancia).toBe(0)
    expect(p.iva).toBe(0)
  })

  test("da el mismo subtotal que el Presupuesto PDF", () => {
    const a = { manoObra: 1850, margen: 35, iva: true }
    const pdf = partidasPresupuesto("Cocina", { ...PRESUPUESTO_INICIO, ...a, cliente: "", nota: "", material: 4321.4, partidas: [] })
    expect(pdf).toHaveLength(1)
    expect(pdf[0].precio).toBe(precioCliente(4321.4, a).subtotal)
  })

  test("un material raro no rompe la cuenta", () => {
    expect(precioCliente(Number.NaN, { manoObra: 100, margen: 10, iva: false }).total).toBe(110)
    expect(precioCliente(-50, { manoObra: 0, margen: 10, iva: false }).total).toBe(0)
  })
})

describe("lo que el taller escribe y guarda", () => {
  test("se entienden pesos, comas y porcentajes", () => {
    expect(numeroEscrito("$1,500.50")).toBe(1500.5)
    expect(numeroEscrito("30 %")).toBe(30)
    expect(numeroEscrito("abc")).toBe(0)
    expect(numeroEscrito(-5)).toBe(0)
  })

  test("sin nada guardado: sin mano de obra, 30 % y con IVA", () => {
    expect(ventaValida(null)).toEqual({ manoObra: 0, margen: 30, iva: true })
    expect(ventaValida({})).toEqual({ manoObra: 0, margen: 30, iva: true })
  })

  test("una ganancia de 0 % guardada se respeta", () => {
    expect(ventaValida({ margen: 0 }).margen).toBe(0)
    expect(ventaValida({ margen: "0" }).margen).toBe(0)
  })

  test("lee lo que guardó el editor pieza por pieza", () => {
    expect(ventaValida({ taller: "X", manoObra: 2500, manoObraTxt: "2,500", margen: 40, margenTxt: "40", iva: false })).toEqual({ manoObra: 2500, margen: 40, iva: false })
  })

  test("al guardar no se pierde lo demás del presupuesto", () => {
    const g = guardarVenta({ taller: "Maderas Luna", telefono: "246", anticipo: 60, manoObra: 0, margen: 30 }, { manoObra: 1800, margen: 25, iva: false })
    expect(g).toEqual({ taller: "Maderas Luna", telefono: "246", anticipo: 60, manoObra: 1800, manoObraTxt: "1800", margen: 25, margenTxt: "25", iva: false })
    expect(guardarVenta(null, { manoObra: 0, margen: 30, iva: true })).toEqual({ manoObra: 0, manoObraTxt: "", margen: 30, margenTxt: "30", iva: true })
  })
})
