import { precioEstandar, pesoFacturable, totalDelCarrito, ENVIO_ESTANDAR } from "../envio-hetna"

describe("envío estándar HETNA", () => {
  const chico = { largo: 30, ancho: 20, alto: 10, peso: 1.5 }

  it("cobra $199 por paquete chico con carrito menor a $3,000", () => {
    expect(precioEstandar(chico, 2999)).toBe(ENVIO_ESTANDAR)
  })

  it("es gratis con carrito desde $3,000", () => {
    expect(precioEstandar(chico, 3000)).toBe(0)
  })

  it("más de 10 kg reales se cotiza en vivo", () => {
    expect(precioEstandar({ ...chico, peso: 12 }, 500)).toBeNull()
  })

  it("más de 10 kg volumétricos se cotiza en vivo aunque pese poco", () => {
    const caja = { largo: 60, ancho: 50, alto: 40, peso: 3 } // 24 kg volumétricos
    expect(pesoFacturable(caja)).toBe(24)
    expect(precioEstandar(caja, 5000)).toBeNull()
  })

  it("suma el carrito con subtotal o con precio × cantidad", () => {
    expect(totalDelCarrito([{ subtotal: 1000 }, { unit_price: 250, quantity: 4 }])).toBe(2000)
    expect(totalDelCarrito(undefined)).toBe(0)
  })
})
