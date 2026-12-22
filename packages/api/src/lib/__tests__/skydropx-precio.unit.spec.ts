import SkydropxProviderService from "../../modules/skydropx/service"

// El envío estándar cobra lo que cotiza la paquetería; el fijo de $199 sólo es
// respaldo cuando no hay cotización y el paquete es de hasta 10 kg.
const tarifa = (total: number, dias: number) => ({ success: true, total, days: dias, provider_name: "p", provider_service_name: "s" })
const servicio = (cotizar: (...a: any[]) => any) => {
  const s: any = new SkydropxProviderService({}, { clientId: "x", clientSecret: "y", origenCp: "64000", margenPct: 0 })
  s.cliente = { cotizar }
  return s
}
const chico = { id: "i1", quantity: 1, variant: { weight: 1, length: 20, width: 20, height: 10 } }
const ctx = (extra: Record<string, unknown> = {}) => ({ items: [chico], shipping_address: { postal_code: "06600" }, ...extra })

describe("precio del envío HETNA en el pago", () => {
  it("paquete chico: cobra lo cotizado, ya no el fijo", async () => {
    const s = servicio(async () => ({ rates: [tarifa(137, 3), tarifa(260, 1)] }))
    const r = await s.calculatePrice({ id: "envios-hetna" }, {}, ctx())
    expect(r.calculated_amount).toBe(137)
  })

  it("carrito de más de $3,000 ya no sale gratis", async () => {
    const s = servicio(async () => ({ rates: [tarifa(137, 3)] }))
    const r = await s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ items: [{ ...chico, subtotal: 5000 }] }))
    expect(r.calculated_amount).toBeGreaterThan(0)
  })

  it("el envío gratis del taller se respeta sin cotizar", async () => {
    const cotizar = jest.fn()
    const r = await servicio(cotizar).calculatePrice({ id: "envios-hetna" }, {}, ctx({ hetna_renglones_envio_gratis: ["i1"] }))
    expect(r.calculated_amount).toBe(0)
    expect(cotizar).not.toHaveBeenCalled()
  })

  it("el «gratis desde» del taller se cumple cuando el carrito llega a su monto", async () => {
    const s = servicio(async () => ({ rates: [tarifa(137, 3)] }))
    const base = { from_location: { id: "loc1" }, hetna_gratis_desde_por_almacen: { loc1: 2000 }, shipping_address: { postal_code: "06601" } }
    expect((await s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ ...base, items: [{ ...chico, subtotal: 2000 }] }))).calculated_amount).toBe(0)
    expect((await s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ ...base, items: [{ ...chico, subtotal: 1999 }] }))).calculated_amount).toBe(137)
    // el express no es gratis
    expect((await s.calculatePrice({ id: "envios-hetna-express" }, {}, ctx({ ...base, items: [{ ...chico, subtotal: 2000 }] }))).calculated_amount).toBeGreaterThan(0)
  })

  it("el económico y el express comparten una sola cotización", async () => {
    const cotizar = jest.fn(async () => ({ rates: [tarifa(137, 3), tarifa(260, 1)] }))
    const s = servicio(cotizar)
    const c = ctx({ shipping_address: { postal_code: "06602" } })
    await s.calculatePrice({ id: "envios-hetna" }, {}, c)
    await s.calculatePrice({ id: "envios-hetna-express" }, {}, c)
    await s.calculatePrice({ id: "envios-hetna" }, {}, c)
    expect(cotizar).toHaveBeenCalledTimes(1)
  })

  it("si la paquetería tarda más de 12 s, el estándar chico cobra el respaldo", async () => {
    jest.useFakeTimers()
    const s = servicio(() => new Promise(() => undefined))
    const pendiente = s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ shipping_address: { postal_code: "06603" } }))
    await jest.advanceTimersByTimeAsync(12_001)
    expect((await pendiente).calculated_amount).toBe(199)
    jest.useRealTimers()
  })

  it("si la paquetería falla, el estándar chico cobra el respaldo de $199", async () => {
    const s = servicio(async () => { throw new Error("502") })
    expect((await s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ shipping_address: { postal_code: "06604" } }))).calculated_amount).toBe(199)
  })

  it("sin respaldo para el express ni para más de 10 kg", async () => {
    const s = servicio(async () => { throw new Error("502") })
    await expect(s.calculatePrice({ id: "envios-hetna-express" }, {}, ctx({ shipping_address: { postal_code: "06605" } }))).rejects.toThrow()
    const pesado = { ...chico, variant: { ...chico.variant, weight: 15 } }
    await expect(s.calculatePrice({ id: "envios-hetna" }, {}, ctx({ items: [pesado] }))).rejects.toThrow()
  })

  it("sin código postal de destino da un error claro", async () => {
    const s = servicio(async () => ({ rates: [tarifa(137, 3)] }))
    await expect(s.calculatePrice({ id: "envios-hetna" }, {}, { items: [chico] })).rejects.toThrow("código postal")
  })
})
