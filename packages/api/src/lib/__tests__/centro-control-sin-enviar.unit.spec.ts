import { tipoDeSinEnviar } from "../centro-control"

const digital = { name: "Entrega digital" }
const fisico = { name: "Envío estándar" }

describe("Qué avisar de un pedido pagado sin envío", () => {
  it("un pedido físico sigue en la regla de siempre", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [fisico] })).toBe("sin_enviar")
  })
  it("un pedido sin métodos de envío no se toma por digital", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [] })).toBe("sin_enviar")
  })
  it("mezcla de físico y digital sigue pendiente de envío", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [digital, fisico] })).toBe("sin_enviar")
  })
  it("digital con el archivo ya enviado: nada que avisar", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [digital], metadata: { digital_delivery_sent_at: "2026-12-20T10:00:00Z" } })).toBe("ninguno")
  })
  it("digital sin entregar: avisa que el archivo no salió", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [digital], metadata: { digital_delivery_error: "correo" } })).toBe("entrega_digital")
    expect(tipoDeSinEnviar({ shipping_methods: [digital] })).toBe("entrega_digital")
  })
  it("digital sin archivo propio (servicio del taller): regla de siempre", () => {
    expect(tipoDeSinEnviar({ shipping_methods: [digital], metadata: { digital_no_aplica: true } })).toBe("sin_enviar")
  })
})
