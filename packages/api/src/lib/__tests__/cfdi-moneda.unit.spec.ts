// Un taller en dólares no timbra 1,000 USD como $1,000 MXN (falla 21, auditoría del 25 dic 2026).
import { internetFalso, supaFalsa } from "./bases-falsas"

import { monedaDelTaller } from "../cotizador-cfdi"

describe("moneda de la factura", () => {
  it("lee la moneda del taller; sin dato es MXN", async () => {
    const base = supaFalsa({ configuracion_empresa: [{ negocio_id: "a", moneda: "usd" }, { negocio_id: "b", moneda: null }] })
    internetFalso(base)
    expect(await monedaDelTaller("a")).toBe("USD")
    expect(await monedaDelTaller("b")).toBe("MXN")
    expect(await monedaDelTaller("nadie")).toBe("MXN")
  })
  it("sin la columna es MXN, pero si no se pudo leer no se adivina", async () => {
    const base = supaFalsa({})
    internetFalso(base)
    base.estado.falla = () => '{"code":"42703","message":"column configuracion_empresa.moneda does not exist"}'
    expect(await monedaDelTaller("a")).toBe("MXN")
    base.estado.falla = () => "caído"
    await expect(monedaDelTaller("a")).rejects.toThrow("caído")
  })
})
