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
    // los dos pedidos y los carritos sin correo ni id cuentan como personas distintas
    expect(e.pasos.map((p) => p.n)).toEqual([5, 3, 2, 1, 2, 1])
    expect(e).toMatchObject({ carritos: 5, pedidos_pagados: 1, de_whatsapp: 0, de_casa: 0 })
  })

  it("cuenta personas, no carritos, y deja fuera a la casa", () => {
    const con = (o: Record<string, unknown>): any => ({ items: [{}], ...o })
    const calle = { shipping_address: { address_1: "Calle 1" } }
    const e = embudoTienda(
      [
        con({ id: "c1", email: "Ana@x.mx", customer_id: "cus_ana", ...calle }),
        con({ id: "c2", email: "ana@x.mx " }),
        con({ id: "c3", customer_id: "cus_ana" }), // su cuenta, sin correo todavía
        con({ id: "c4" }), // dos anónimos: no hay cómo saber si son la misma persona
        con({ id: "c5" }),
        con({ id: "c6", email: "wa@x.mx", metadata: { origen: "whatsapp_agente" } }),
        con({ id: "c7", email: "Duena@hetna.mx", ...calle }), // entra al panel
        con({ id: "c8", metadata: { sin_contar: true } }), // aparato del equipo
        con({ id: "c9", email: "prueba@x.mx", metadata: { sin_contar: true }, ...calle }),
        con({ id: "c10", email: "prueba@x.mx" }), // el mismo correo de prueba en otro aparato
      ],
      [
        { id: "o1", email: "ana@x.mx", status: "pending" },
        { id: "o2", email: "ana@x.mx", status: "pending" },
        { id: "o3", email: "prueba@x.mx", status: "pending" },
        { id: "o4", email: "duena@hetna.mx", status: "pending" },
      ],
      ["duena@hetna.mx", ""]
    )
    expect(e.pasos.map((p) => p.n)).toEqual([4, 1, 0, 0, 1, 0])
    expect(e).toMatchObject({ carritos: 6, de_whatsapp: 1, de_casa: 4, pedidos_pagados: 0 })
  })
})
