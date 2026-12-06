import { _reiniciarIntentos, estadoPedido, MAX_INTENTOS, mismoCorreo, numeroPedido, permitirIntento, resumenRastreo } from "../rastreo-publico"

describe("rastreo de pedido sin cuenta", () => {
  it("lee el número de pedido con o sin #", () => {
    expect(numeroPedido("#1024")).toBe(1024)
    expect(numeroPedido(" 0001024 ")).toBe(1024)
    expect(numeroPedido("order_01")).toBeNull()
    expect(numeroPedido("0")).toBeNull()
    expect(numeroPedido("")).toBeNull()
  })

  it("compara el correo sin mayúsculas ni espacios; vacío nunca coincide", () => {
    expect(mismoCorreo(" Ana@X.mx ", "ana@x.mx")).toBe(true)
    expect(mismoCorreo("ana@x.mx", "otro@x.mx")).toBe(false)
    expect(mismoCorreo("", "")).toBe(false)
    expect(mismoCorreo(null, null)).toBe(false)
  })

  it("estado según cancelación, envío, entrega y pago", () => {
    const base = { id: "o", display_id: 1 }
    expect(estadoPedido({ ...base, status: "canceled" })).toBe("cancelado")
    expect(estadoPedido({ ...base, fulfillments: [{ delivered_at: "2026-12-01" }] })).toBe("entregado")
    expect(estadoPedido({ ...base, fulfillments: [{ labels: [{ tracking_number: "G1" }] }] })).toBe("enviado")
    expect(estadoPedido({ ...base, fulfillments: [{ created_at: "x" }] })).toBe("preparacion")
    expect(estadoPedido({ ...base, fulfillments: [{ canceled_at: "x", delivered_at: "y" }] })).toBe("recibido")
    expect(estadoPedido({ ...base, payment_collections: [{ status: "completed" }] })).toBe("pagado")
  })

  it("la respuesta no lleva correo, direcciones ni pagos", () => {
    const r: any = resumenRastreo(
      {
        id: "order_1", display_id: 7, email: "ana@x.mx", created_at: "2026-12-01",
        items: [{ title: "Chico", product_title: "Adorno", quantity: 2 }],
        fulfillments: [{ shipped_at: "2026-12-02", labels: [{ tracking_number: "G1", tracking_url: "javascript:alert(1)" }] }],
        payment_collections: [{ status: "completed" }],
      } as any,
      { taller: "Hetna CNC", guia: { guia: "G1", paqueteria: "Estafeta" } }
    )
    expect(r).toMatchObject({ numero: 7, estado: "enviado", taller: "Hetna CNC", enviado: "2026-12-02" })
    expect(r.articulos).toEqual([{ titulo: "Adorno", cantidad: 2 }])
    expect(r.envios).toEqual([{ guia: "G1", url: null, paqueteria: "Estafeta", entregado: false }])
    const texto = JSON.stringify(r)
    expect(texto).not.toContain("ana@x.mx")
    expect(texto).not.toContain("order_1")
    expect(texto).not.toContain("payment")
  })

  it("frena tras demasiados intentos por IP", () => {
    _reiniciarIntentos()
    for (let i = 0; i < MAX_INTENTOS; i++) expect(permitirIntento("1.1.1.1", 1000)).toBe(true)
    expect(permitirIntento("1.1.1.1", 1000)).toBe(false)
    expect(permitirIntento("2.2.2.2", 1000)).toBe(true)
    expect(permitirIntento("1.1.1.1", 1000 + 16 * 60 * 1000)).toBe(true)
  })
})
