import { ENVIO_RESPALDO, pesoFacturable, respaldoEstandar, totalDelCarrito } from "../envio-hetna"

describe("envío estándar HETNA: respaldo cuando la paquetería no cotiza", () => {
  const chico = { largo: 30, ancho: 20, alto: 10, peso: 1.5 }

  it("paquete de hasta 10 kg: se cobra el respaldo", () => {
    expect(respaldoEstandar(chico)).toBe(ENVIO_RESPALDO)
  })

  it("más de 10 kg reales no tiene respaldo", () => {
    expect(respaldoEstandar({ ...chico, peso: 12 })).toBeNull()
  })

  it("más de 10 kg volumétricos no tiene respaldo aunque pese poco", () => {
    const caja = { largo: 60, ancho: 50, alto: 40, peso: 3 } // 24 kg volumétricos
    expect(pesoFacturable(caja)).toBe(24)
    expect(respaldoEstandar(caja)).toBeNull()
  })

  it("suma el carrito con subtotal o con precio × cantidad", () => {
    expect(totalDelCarrito([{ subtotal: 1000 }, { unit_price: 250, quantity: 4 }])).toBe(2000)
    expect(totalDelCarrito(undefined)).toBe(0)
  })
})
