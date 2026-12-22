import { describe, expect, it } from "bun:test"

import { carritoDeReferencia, regresoDeMercadoPago } from "./pago-diferido"

describe("pago diferido", () => {
  it("saca el carrito sólo de una referencia bien formada", () => {
    expect(carritoDeReferencia("hetna_cart_01JABCDEF123_1712345678901")).toBe("cart_01JABCDEF123")
    for (const mala of [null, "", "cart_01JABCDEF123", "hetna_cart_01JABCDEF123", "hetna_cart_01JABCDEF123_1/../x", "creditos:1"]) {
      expect(carritoDeReferencia(mala)).toBeNull()
    }
  })
  it("distingue pendiente de no pagado", () => {
    expect(regresoDeMercadoPago("approved")).toBe("aprobado")
    expect(regresoDeMercadoPago("pending")).toBe("pendiente")
    expect(regresoDeMercadoPago("in_process")).toBe("pendiente")
    for (const v of ["null", "rejected", "", null]) expect(regresoDeMercadoPago(v)).toBe("no-pagado")
  })
})
