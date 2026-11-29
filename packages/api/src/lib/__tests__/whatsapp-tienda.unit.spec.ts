import { folioCotizacion, pdfCotizacion, textoCarrito, textoProductosChat } from "../whatsapp-tienda"
import { textoVentas } from "../agente-ventas"
import { textoPedido } from "../whatsapp-pedidos"

const carrito = {
  currency_code: "mxn",
  item_subtotal: 1350,
  items: [
    { quantity: 2, product_title: "Inserto CCMT 060204", unit_price: 450 },
    { quantity: 1, product_title: "Fresa 1/4 «2 filos»", unit_price: 450 },
  ],
}

describe("tienda en el WhatsApp", () => {
  it("la lista marca lo agotado y numera", () => {
    const t = textoProductosChat([
      { n: 1, id: "prod_1", nombre: "Inserto", liga: "https://x/mx/products/a", oferta_id: "offer_1", disponible: true, varias: false },
      { n: 2, id: "prod_2", nombre: "Fresa", liga: "https://x/mx/products/b", oferta_id: null, disponible: false, varias: false },
    ])
    expect(t).toMatch(/^1\. Inserto: /)
    expect(t).toMatch(/2\. Fresa \(AGOTADO\)/)
  })

  it("el resumen del carrito lleva cantidades e importes", () => {
    const t = textoCarrito(carrito)
    expect(t).toContain("2 × Inserto CCMT 060204")
    expect(t).toMatch(/\$900/)
    expect(t).toMatch(/Subtotal: \$1,350/)
  })

  it("el PDF sale aunque el nombre traiga símbolos raros", async () => {
    const pdf = await pdfCotizacion(carrito, { folio: folioCotizacion(), nombre: "Compras ACME", liga: "https://hetnacnc.com/mx/cart/recuperar?id=cart_x" })
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF")
    expect(folioCotizacion()).toMatch(/^HC-\d{6}-[0-9A-F]{4}$/)
  })

  it("entregado: la liga de recomienda va aparte de la calificación", () => {
    const d: any = { id: "order_1", numero: "#10", nombre: "Ana", articulos: 1, total: "$1", digital: false, entregado: true, envio: "", paqueteria: "", guia: "", rastreo: "", customerId: "c", email: null }
    const sin = textoPedido("entregado", d)
    const con = textoPedido("entregado", d, { liga: "https://hetnacnc.com/mx?ref=ANA-1234", monto: "$100", minimo: "$800" })
    expect(sin).not.toContain("Recomienda")
    expect(con).toContain("?ref=ANA-1234")
    expect(con.indexOf("calificando")).toBeLessThan(con.indexOf("Recomienda"))
  })

  it("resumen de ventas", () => {
    expect(textoVentas({ compras: 2, monto: 1500, solicitudes: 1, talleres: 0, numeros: 9 })).toMatch(/2 compras por \$1,500 · 1 solicitud · 0 talleres verificados/)
  })
})
