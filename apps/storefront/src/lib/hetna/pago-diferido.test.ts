import { describe, expect, it } from "bun:test"

import { carritoDeReferencia, fichaViva, regresoDeMercadoPago } from "./pago-diferido"

describe("pago diferido", () => {
  it("saca el carrito sólo de una referencia bien formada", () => {
    expect(carritoDeReferencia("hetna_cart_01JABCDEF123_1712345678901")).toBe("cart_01JABCDEF123")
    for (const mala of [null, "", "cart_01JABCDEF123", "hetna_cart_01JABCDEF123", "hetna_cart_01JABCDEF123_1/../x", "creditos:1"]) {
      expect(carritoDeReferencia(mala)).toBeNull()
    }
  })
  it("la ficha viva aparta el carrito; vencida o sin marca, no", () => {
    const ahora = Date.parse("2026-12-22T12:00:00Z")
    const ref = "hetna_cart_01JABCDEF123_1"
    expect(fichaViva({ mp_pago_pendiente_hasta: "2026-12-24T00:00:00Z", mp_pago_ref: ref }, ahora)).toBe(ref)
    expect(fichaViva({ mp_pago_pendiente_hasta: "2026-12-20T00:00:00Z", mp_pago_ref: ref }, ahora)).toBeNull()
    expect(fichaViva({ mp_pago_pendiente_hasta: "2026-12-24T00:00:00Z" }, ahora)).toBeNull()
    expect(fichaViva({ mp_pago_ref: ref }, ahora)).toBeNull()
    expect(fichaViva(null, ahora)).toBeNull()
  })
  it("distingue pendiente de no pagado", () => {
    expect(regresoDeMercadoPago("approved")).toBe("aprobado")
    expect(regresoDeMercadoPago("pending")).toBe("pendiente")
    expect(regresoDeMercadoPago("in_process")).toBe("pendiente")
    for (const v of ["null", "rejected", "", null]) expect(regresoDeMercadoPago(v)).toBe("no-pagado")
  })
})
