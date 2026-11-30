import { leerReferenciaVenta, pagoCubreVenta, referenciaVenta } from "../venta-mostrador-mp"

describe("cobro con Mercado Pago de una venta de mostrador", () => {
  const id = "0b5a1c2e-3f4d-4e5f-8a9b-0c1d2e3f4a5b"
  it("la referencia de la preferencia ida y vuelta; nunca confunde una cotización", () => {
    expect(leerReferenciaVenta(referenciaVenta(id))).toBe(id)
    expect(leerReferenciaVenta(`cotizacion:${id}`)).toBeNull()
    expect(leerReferenciaVenta("venta:../../x")).toBeNull()
  })
  it("sólo un pago aprobado, en pesos y por el total marca la venta pagada", () => {
    const venta = { total: 386.63 }
    expect(pagoCubreVenta({ status: "approved", currency_id: "MXN", transaction_amount: 386.63 }, venta)).toBe(true)
    expect(pagoCubreVenta({ status: "approved", currency_id: "MXN", transaction_amount: 386.62 }, venta)).toBe(true) // un centavo de redondeo
    expect(pagoCubreVenta({ status: "approved", currency_id: "MXN", transaction_amount: 300 }, venta)).toBe(false)
    expect(pagoCubreVenta({ status: "pending", currency_id: "MXN", transaction_amount: 386.63 }, venta)).toBe(false)
    expect(pagoCubreVenta({ status: "approved", currency_id: "USD", transaction_amount: 386.63 }, venta)).toBe(false)
  })
})
