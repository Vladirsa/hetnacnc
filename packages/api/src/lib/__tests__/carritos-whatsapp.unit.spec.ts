import { type Carrito, prepararCarritos } from "../carritos-whatsapp"

const uno = (c: Carrito): Carrito[] => [c]

describe("carritos para el recordatorio por WhatsApp", () => {
  it("quita el teléfono de quien escribió BAJA", () => {
    const r = prepararCarritos(uno({ id: "a", shipping_address: { phone: "55 1234 5678" } }), new Set(["525512345678"]), new Map())
    expect(r[0].shipping_address?.phone).toBeNull()
  })

  it("deja el teléfono del carrito si no hay BAJA", () => {
    const r = prepararCarritos(uno({ id: "a", shipping_address: { phone: "5512345678" } }), new Set(), new Map())
    expect(r[0].shipping_address?.phone).toBe("5512345678")
  })

  it("sin teléfono en el carrito usa el WhatsApp verificado del cliente", () => {
    const r = prepararCarritos(uno({ id: "a", customer_id: "cus_1", shipping_address: null }), new Set(), new Map([["cus_1", "525598765432"]]))
    expect(r[0].shipping_address?.phone).toBe("525598765432")
  })

  it("sin teléfono ni cliente verificado no hay a quién escribir", () => {
    const r = prepararCarritos(uno({ id: "a", customer_id: "cus_2" }), new Set(), new Map())
    expect(r[0].shipping_address?.phone).toBeNull()
  })
})
