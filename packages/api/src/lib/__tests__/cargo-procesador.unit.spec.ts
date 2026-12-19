import { cargoProcesador, procesadorDe } from "../cargo-procesador"
import { netoTaller } from "../saldos-talleres"

describe("cargo del procesador de pago", () => {
  it("Stripe en una venta de $30 es $4.73 (lo que muestra Stripe)", () => {
    expect(cargoProcesador("stripe", 30)).toBe(4.73)
  })
  it("Mercado Pago en $30 es $5.85", () => {
    expect(cargoProcesador("mercadopago", 30)).toBe(5.85)
  })
  it("reconoce el proveedor y no cobra lo que no conoce", () => {
    expect(procesadorDe("pp_tarjeta_tarjeta")).toBe("stripe")
    expect(procesadorDe("pp_mercadopago_mercadopago")).toBe("mercadopago")
    expect(procesadorDe("pp_system_default")).toBeNull()
    expect(cargoProcesador(null, 30)).toBe(0)
    expect(cargoProcesador("paypal", 30)).toBe(0) // sin tarifa confirmada
    expect(cargoProcesador("stripe", 30, "usd")).toBe(0)
  })
  it("se apaga con CARGO_PROCESADOR=off", () => {
    process.env.CARGO_PROCESADOR = "off"
    expect(cargoProcesador("stripe", 30)).toBe(0)
    delete process.env.CARGO_PROCESADOR
  })
  it("HETNA nunca pone dinero: lo que recibe menos lo que paga al taller = su comisión", () => {
    const cargo = cargoProcesador("stripe", 30)
    const fila = { productos: 30, envio: 0, comision: 1.5, envio_al_taller: false, cargo_procesador: cargo }
    expect(netoTaller(fila)).toBe(23.77)
    expect(Math.round((30 - cargo - netoTaller(fila)) * 100) / 100).toBe(1.5)
  })
  it("las ventas anteriores (sin cargo) no cambian", () => {
    expect(netoTaller({ productos: 30, envio: 0, comision: 1.5, envio_al_taller: false })).toBe(28.5)
  })
})
