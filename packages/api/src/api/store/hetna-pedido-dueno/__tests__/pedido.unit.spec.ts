import { limpiarPedido } from "../middlewares"

describe("pedido en la tienda", () => {
  const pedido = () => ({
    id: "order_1", email: "ana@x.mx", shipping_address: { phone: "222" }, items: [{ id: "i1", seller: { id: "s", name: "T", payment_details: { clabe: "1" } } }],
    seller: { id: "s", name: "Taller", handle: "taller", logo: "l.png", email: "t@x.mx", payment_details: { clabe: "1" } },
  })
  it("al ajeno no le da datos personales", () => {
    const p: any = pedido()
    limpiarPedido(p, true)
    expect(p.email).toBeUndefined()
    expect(p.shipping_address).toBeUndefined()
    expect(p.items[0].id).toBe("i1")
  })
  it("del taller sólo sale lo público, también para el dueño", () => {
    const p: any = pedido()
    limpiarPedido(p, false)
    expect(p.email).toBe("ana@x.mx")
    expect(p.seller).toEqual({ id: "s", name: "Taller", handle: "taller", logo: "l.png" })
    expect(p.items[0].seller).toEqual({ id: "s", name: "T" })
  })
})
