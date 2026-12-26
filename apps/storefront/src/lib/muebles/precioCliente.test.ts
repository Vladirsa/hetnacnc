import { describe, expect, test } from "bun:test"
import { partidasPresupuesto } from "@/lib/generador/planosTaller"
import { PRESUPUESTO_INICIO } from "@/lib/generador/presupuestoMueble"
import { guardarVenta, numeroEscrito, pedidoCotizador, precioCliente, ventaEnPdf, ventaPdf, ventaValida } from "./precioCliente"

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

describe("el precio al cliente en el PDF de Cuarto completo", () => {
  const guardado = { taller: "  Maderas Luna ", telefono: "246 123", manoObra: 2000, margen: 40, iva: true, anticipo: 50, vigencia: 15, entrega: "10 días hábiles", enPdf: true }

  test("de inicio el PDF sale como antes: sólo material", () => {
    expect(ventaPdf(null, 5000)).toBeUndefined()
    expect(ventaPdf({ manoObra: 2000, margen: 40 }, 5000)).toBeUndefined()
    expect(ventaEnPdf({ enPdf: "true" })).toBe(false)
  })

  test("si el taller lo pide, lleva el mismo total que la pantalla", () => {
    const v = ventaPdf(guardado, 5246)!
    const p = precioCliente(5246, { manoObra: 2000, margen: 40, iva: true })
    expect(v.total).toBe(p.total)
    expect(v.subtotal).toBe(10144.4)
    expect(v.iva).toBe(p.iva)
    expect(v.conIva).toBe(true)
    expect(v.taller).toBe("Maderas Luna")
    expect(v.condiciones).toEqual(["Anticipo: 50%", "Entrega: 10 días hábiles", "Vigencia: 15 días"])
  })

  test("no lleva el costo del material ni la ganancia", () => {
    const v = ventaPdf(guardado, 5246)!
    expect(Object.keys(v).sort()).toEqual(["conIva", "condiciones", "iva", "subtotal", "taller", "telefono", "total"])
  })

  test("sin IVA y sin datos del taller", () => {
    const v = ventaPdf({ enPdf: true, iva: false, margen: 0 }, 1000)!
    expect(v).toEqual({ subtotal: 1000, iva: 0, total: 1000, conIva: false, taller: "", telefono: "", condiciones: [] })
  })

  test("sin material no hay precio que enseñar", () => {
    expect(ventaPdf(guardado, 0)).toBeUndefined()
  })

  test("guardar la mano de obra no apaga lo del PDF", () => {
    expect(ventaEnPdf(guardarVenta(guardado, { manoObra: 100, margen: 10, iva: false }))).toBe(true)
  })
})

describe("la cotización que se manda al Cotizador", () => {
  const guardado = { manoObra: 6000, margen: 30, iva: true, anticipo: 40, vigencia: 20, entrega: "3 semanas" }

  test("una partida con el precio al cliente antes de IVA: el mismo total que la pantalla", () => {
    const p = pedidoCotizador("Mi cocina", 5246, guardado, "6 muebles, 73 piezas.")!
    const pantalla = precioCliente(5246, ventaValida(guardado))
    expect(p.partidas).toEqual([{ concepto: "Fabricación de Mi cocina, con materiales y herrajes", cantidad: 1, precio: pantalla.subtotal }])
    expect(p.total).toBe(pantalla.total)
    // el Cotizador vuelve a sumar el IVA sobre la partida: debe dar lo mismo (al centavo)
    expect(Math.abs(p.partidas[0].precio * 1.16 - pantalla.total)).toBeLessThanOrEqual(0.01)
    expect(p).toMatchObject({ iva: true, anticipo_pct: 40, vigencia_dias: 20, notas: "6 muebles, 73 piezas. Entrega: 3 semanas a partir del anticipo." })
  })

  test("el cliente no ve el costo del material ni la ganancia", () => {
    const p = pedidoCotizador("Ropero", 3475, guardado)!
    expect(p.partidas).toHaveLength(1)
    expect(JSON.stringify(p)).not.toMatch(/3475|ganancia|material(?!es y herrajes)/i)
  })

  test("sin nada guardado van el anticipo, la vigencia y la entrega de inicio", () => {
    const p = pedidoCotizador("Ropero", 1000, null)!
    expect(p).toMatchObject({ iva: true, anticipo_pct: 50, vigencia_dias: 15, notas: "Entrega: 10 días hábiles a partir del anticipo.", total: 1508 })
    expect(p.partidas[0].precio).toBe(1300)
  })

  test("sin IVA, sin anticipo y con datos raros sale algo que el Cotizador acepta", () => {
    const p = pedidoCotizador("  ", 1000, { iva: false, margen: 0, anticipo: 0, vigencia: 9999, entrega: "" })!
    expect(p).toMatchObject({ iva: false, anticipo_pct: 0, vigencia_dias: 365, notas: "", total: 1000 })
    expect(p.partidas[0].concepto).toBe("Fabricación de mueble a la medida, con materiales y herrajes")
    expect(Number.isInteger(p.vigencia_dias)).toBe(true)
    expect(pedidoCotizador("x", 1000, { vigencia: "abc" })!.vigencia_dias).toBe(15)
  })

  test("sin material que cobrar no hay cotización", () => {
    expect(pedidoCotizador("Ropero", 0, guardado)).toBeNull()
    expect(pedidoCotizador("Ropero", NaN, guardado)).toBeNull()
  })
})
