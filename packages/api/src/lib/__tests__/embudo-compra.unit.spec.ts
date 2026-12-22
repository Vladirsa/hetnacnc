import { embudoHerramientas, embudoTienda, mayorPerdida } from "../embudo-compra"

const fila = (h: string, o: Record<string, number>): any => ({ herramienta: h, vista: 0, diseno: 0, precio: 0, descarga: 0, cotizar: 0, fabricar: 0, correo: 0, cam: 0, solicitudes: 0, ...o })

describe("embudo de compra", () => {
  it("suma las herramientas paso por paso y marca la mayor caída", () => {
    const e = embudoHerramientas([
      fila("relojes", { vista: 100, diseno: 60, precio: 40, descarga: 10, cotizar: 3, fabricar: 2, solicitudes: 1 }),
      fila("letreros", { vista: 50, diseno: 30, precio: 20, descarga: 2, cotizar: 6 }),
    ])
    expect(e.pasos.map((p) => p.n)).toEqual([150, 90, 60, 16, 1])
    // 16 → 1 es la caída más grande (94%)
    expect(e.perdida).toEqual({ de: "Descargaron o mandaron a cotizar/fabricar", a: "Solicitudes de fabricación", pct: 94 })
  })

  it("no marca caídas con muy poca gente", () => {
    expect(mayorPerdida([{ id: "a", nombre: "A", n: 3 }, { id: "b", nombre: "B", n: 0 }])).toBeNull()
  })

  it("cuenta la tienda: carritos, datos, envío, forma de pago, pedidos y pagados", () => {
    const carritos = [
      { items: [{}], email: "a@x.mx", shipping_address: { address_1: "Calle 1" }, shipping_methods: [{}], payment_collection: { payment_sessions: [{}] } },
      { items: [{}], email: "d@x.mx", shipping_address: { address_1: "Calle 2" }, shipping_methods: [{}], payment_collection: null },
      { items: [{}], email: "e@x.mx", shipping_address: { address_1: "Calle 3" }, shipping_methods: [] },
      // Cliente con sesión que sólo agregó al carrito: Medusa le puso correo y país
      { items: [{}], email: "b@x.mx", shipping_address: { id: "d1", country_code: "mx" } },
      { items: [], email: "c@x.mx", shipping_address: { address_1: "Calle 4" } },
      { items: [{}, {}] },
    ]
    const pagado = { status: "pending", payment_collections: [{ status: "completed", payments: [{ provider_id: "pp_mercadopago_x" }] }] }
    const e = embudoTienda(carritos, [pagado, { status: "pending", payment_collections: [{ status: "not_paid" }] }, { status: "canceled" }])
    expect(e.pasos.map((p) => p.n)).toEqual([5, 3, 2, 1, 2, 1])
  })
})
