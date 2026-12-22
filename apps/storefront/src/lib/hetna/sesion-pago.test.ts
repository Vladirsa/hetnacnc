import { describe, expect, it } from "bun:test"

import { ajustarReloj, direccionCompleta, ligaVencida } from "./sesion-pago"

const HORA = 3_600_000
const AHORA = 1_790_000_000_000
const sesion = (provider_id: string, horas: number) => ({
  provider_id,
  data: { referencia: `hetna_cart_01ABC_${AHORA - horas * HORA}` },
})

describe("ligaVencida", () => {
  it("la tarjeta dura casi un día y PayPal un par de horas", () => {
    expect(ligaVencida(sesion("pp_tarjeta_stripe", 1), AHORA)).toBe(false)
    expect(ligaVencida(sesion("pp_tarjeta_stripe", 25), AHORA)).toBe(true)
    expect(ligaVencida(sesion("pp_paypal_paypal", 1), AHORA)).toBe(false)
    // el primer correo de carrito abandonado sale a las 3 horas
    expect(ligaVencida(sesion("pp_paypal_paypal", 3), AHORA)).toBe(true)
  })

  it("Mercado Pago no vence", () => {
    expect(ligaVencida(sesion("pp_mercadopago_mercadopago", 200), AHORA)).toBe(false)
  })

  it("sin sesión o sin referencia no manda a renovar (evita ciclos)", () => {
    expect(ligaVencida(null, AHORA)).toBe(false)
    expect(ligaVencida({ provider_id: "pp_tarjeta_stripe" }, AHORA)).toBe(false)
    expect(ligaVencida({ provider_id: "pp_tarjeta_stripe", data: { referencia: "x" } }, AHORA)).toBe(false)
  })
})

describe("ajustarReloj", () => {
  it("un celular adelantado no ve vencida una liga recién hecha", () => {
    const real = Date.now()
    const recien = { provider_id: "pp_paypal_paypal", data: { referencia: `hetna_c_${real - 5 * HORA}` } }
    // Para el celular ya pasaron 5 h; para el servidor, 0
    expect(ligaVencida(recien)).toBe(true)
    ajustarReloj(real - 5 * HORA, real)
    expect(ligaVencida(recien)).toBe(false)
    // La misma hora vista más tarde no vuelve a mover el reloj
    ajustarReloj(real - 5 * HORA, real + 3 * HORA)
    expect(ligaVencida({ ...recien, data: { referencia: `hetna_c_${real - 8 * HORA}` } })).toBe(true)
    ajustarReloj(real, real)
  })
})

describe("direccionCompleta", () => {
  it("la que Medusa crea sola (sólo país) no cuenta", () => {
    expect(direccionCompleta(null)).toBe(false)
    expect(direccionCompleta({ country_code: "mx" } as never)).toBe(false)
    expect(direccionCompleta({ address_1: " ", postal_code: "72000" })).toBe(false)
    expect(direccionCompleta({ address_1: "Reforma 1", postal_code: "72000" })).toBe(true)
  })
})
