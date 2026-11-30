import { FORMA_PAGO_VENTA, conceptosDeVenta } from "../cotizador-cfdi"

// Las mismas ventas que se probaron contra Postgres en supabase/punto_venta.sql del Cotizador
describe("factura de una venta de mostrador", () => {
  it("precios sin impuesto: descuento repartido y la partida sin impuesto va sin IVA", () => {
    const venta = { impuesto_pct: 16, precios_con_impuesto: false, descuento: 10, total: 386.63 }
    const items = [
      { nombre: "Tabla pino", cantidad: 3, precio_unitario: 100, aplica_impuesto: true, importe: 300 },
      { nombre: "Corte extra", cantidad: 1, precio_unitario: 50, aplica_impuesto: false, importe: 50 },
    ]
    const r = conceptosDeVenta(venta, items)
    expect(r.conceptos).toHaveLength(2)
    expect(r.conceptos[0]).toMatchObject({ descripcion: "Tabla pino", cantidad: 3, tasa: 0.16 })
    expect(r.conceptos[1]).toMatchObject({ descripcion: "Corte extra", cantidad: 1, tasa: 0 })
    expect(r.subtotal).toBe(340)
    expect(r.iva).toBe(46.63)
    // lo que timbra Facturapi (precio × cantidad + IVA) da el total de la venta
    const total = r.conceptos.reduce((s, c) => s + c.precio * c.cantidad * (1 + c.tasa), 0)
    expect(Math.abs(total - venta.total)).toBeLessThan(0.02)
  })

  it("precios con impuesto incluido: se le quita el IVA a cada pieza", () => {
    const r = conceptosDeVenta({ impuesto_pct: 16, precios_con_impuesto: true, descuento: 0 }, [{ nombre: "Tabla pino", cantidad: 6, importe: 696, aplica_impuesto: true }])
    expect(r.conceptos[0].precio).toBe(100)
    expect(r.subtotal).toBe(600)
    expect(r.iva).toBe(96)
  })

  it("sin impuesto en el taller y forma de pago según cómo se cobró", () => {
    const r = conceptosDeVenta({ impuesto_pct: 0, descuento: 0 }, [{ nombre: "a", cantidad: 2, importe: 80 }, { nombre: "gratis", cantidad: 1, importe: 0 }])
    expect(r.conceptos).toEqual([{ descripcion: "a", cantidad: 2, precio: 40, tasa: 0 }])
    expect(FORMA_PAGO_VENTA.efectivo).toBe("01")
    expect(FORMA_PAGO_VENTA.tarjeta).toBe("04")
    expect(FORMA_PAGO_VENTA.transferencia).toBe("03")
  })
})
