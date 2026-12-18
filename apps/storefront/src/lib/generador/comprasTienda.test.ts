import { describe, expect, test } from "bun:test"

import { agruparCompras, busquedaDeCompra, cantidadAPedir, coincide, MAX_POR_RENGLON, piezasPorPaquete, puntaje } from "./comprasTienda"

const regla = (n: string) => busquedaDeCompra(n)!

describe("lista de compra → tienda", () => {
  test("cada herraje del diseño tiene su búsqueda; el vidrio no", () => {
    expect(regla("Bisagra de cazoleta 35 mm (sobrepuesta)").q).toEqual(["bisagra"])
    expect(regla("Corredera telescópica de 450 mm (par)").claves).toEqual(["corredera", "450"])
    expect(regla("Corredera telescópica de 1000 mm (par)").claves).toEqual(["corredera", "1000"])
    expect(regla("Canto de PVC (enchapado)").metros).toBe(true)
    expect(busquedaDeCompra("Vidrio de 4 mm")).toBeNull()
    expect(busquedaDeCompra("Barrote de 600 mm")).toBeNull()
  })

  test("el título debe traer las palabras clave y ninguna excluida", () => {
    const cor = regla("Corredera telescópica de 450 mm (par)")
    expect(coincide("Corredera Telescópica Cierre Suave 450 mm", cor.claves)).toBe(true)
    expect(coincide("Corredera telescópica 350 mm", cor.claves)).toBe(false)
    expect(coincide("Corredera telescópica 4500 mm", cor.claves)).toBe(false)
    expect(coincide("Corredera 1000 mm", regla("Corredera de 1000 mm (par)").claves)).toBe(true)
    const bis = regla("Bisagra de cazoleta 35 mm (sobrepuesta)")
    expect(coincide("Bisagra recta de cazoleta 35mm", bis.claves, bis.excluye)).toBe(true)
    expect(coincide("Bisagra de piano 1 m", bis.claves, bis.excluye)).toBe(false)
    const esc = regla("Escuadra de fijación para cubierta")
    expect(coincide("Escuadra de carpintero 12 in", esc.claves, esc.excluye)).toBe(false)
    const push = regla("Pulsador push para puerta")
    expect(coincide("Corredera push 450 mm", push.claves, push.excluye)).toBe(false)
    const sop = regla("Soporte de repisa (pin) Ø5")
    expect(coincide("Soporte para TV 32 a 55 in", sop.claves, sop.excluye)).toBe(false)
    expect(coincide("Soporte de repisa tipo pin 5 mm", sop.claves, sop.excluye)).toBe(true)
    const pata = regla("Pata niveladora de 100 mm")
    expect(coincide("Pata de mesa de madera", pata.claves, pata.excluye)).toBe(false)
    expect(coincide("Pata niveladora plástica 100 mm", pata.claves, pata.excluye)).toBe(true)
    expect(coincide("Manija de barra 128 mm", regla("Jaladera").claves)).toBe(true)
  })

  test("la medida de la pija desempata", () => {
    const pija = regla("Pija para madera 3.5 × 16 mm (#6 × 5/8 in), cabeza plana")
    expect(puntaje("Pija para madera 3.5 x 16 bolsa de 100", pija.prefiere)).toBe(1)
    expect(puntaje("Pija para madera 4 x 50", pija.prefiere)).toBe(0)
  })

  test("piezas por paquete se leen del título, con miles y decimales", () => {
    expect(piezasPorPaquete("Pija para madera 3.5 x 16 bolsa de 100")).toBe(100)
    expect(piezasPorPaquete("Bisagra 35 mm 10 pzas")).toBe(10)
    expect(piezasPorPaquete("Grapa caja de 1,000")).toBe(1000)
    expect(piezasPorPaquete("Pija 10000 pzas")).toBe(10000)
    expect(piezasPorPaquete("Bisagra cazoleta 35 mm")).toBe(0)
    expect(piezasPorPaquete("Canto PVC blanco 19 mm rollo 50 m", true)).toBe(50)
    expect(piezasPorPaquete("Perfil gola 2.5 m", true)).toBe(2.5)
    expect(piezasPorPaquete("Canto PVC blanco 19 mm", true)).toBe(0)
  })

  test("cantidad a pedir cubre lo del diseño, con tope", () => {
    const pija = { nombre: "Pija para madera 3.5 × 13 mm", cantidad: 154 }
    expect(cantidadAPedir(pija, "Pija madera bolsa de 100")).toEqual({ cantidad: 2, paquete: 100 })
    expect(cantidadAPedir(pija, "Pija caja de 1,000 piezas").cantidad).toBe(1)
    expect(cantidadAPedir({ nombre: "Bisagra de cazoleta 35 mm", cantidad: 8 }, "Bisagra 35 mm").cantidad).toBe(8)
    expect(cantidadAPedir({ nombre: "Canto de PVC (enchapado)", cantidad: 23 }, "Canto PVC rollo 50 m").cantidad).toBe(1)
    expect(cantidadAPedir({ nombre: "Perfil Gola de aluminio (de sobreponer)", cantidad: 6 }, "Perfil gola 2.5 m").cantidad).toBe(3)
    expect(cantidadAPedir({ nombre: "Clavo o grapa para fondo", cantidad: 1 }, "Grapa 1/2 in caja de 1000").cantidad).toBe(1)
    // el tornillo de unión se cuenta por pieza: no es «una caja»
    expect(cantidadAPedir({ nombre: "Tornillo para madera 4 × 40", cantidad: 120 }, "Tornillo madera 4 x 40 caja de 100").cantidad).toBe(2)
    expect(cantidadAPedir({ nombre: "Vidrio de 4 mm", cantidad: 2 }, "Vidrio").cantidad).toBe(0)
    expect(cantidadAPedir({ nombre: "Pija para madera 3.5 × 16 mm", cantidad: 15400 }, "Pija suelta").cantidad).toBe(MAX_POR_RENGLON)
  })

  test("correderas: el diseño cuenta pares", () => {
    const cor = { nombre: "Corredera telescópica de 450 mm (par)", cantidad: 3 }
    expect(cantidadAPedir(cor, "Corredera 450 mm juego de 2").cantidad).toBe(3)
    expect(cantidadAPedir(cor, "Corredera 450 mm (par)").cantidad).toBe(3)
    expect(cantidadAPedir(cor, "Corredera 450 mm juego de 4").cantidad).toBe(2)
  })

  test("renglones repetidos se juntan; lo que no se vende queda fuera", () => {
    expect(
      agruparCompras([
        { nombre: "Tornillo para madera 4 × 40", cantidad: 120 },
        { nombre: "Tornillo para madera 4 × 40", cantidad: 1 },
        { nombre: "Vidrio de 4 mm", cantidad: 2 },
        { nombre: "Bisagra de cazoleta 35 mm", cantidad: 0 },
      ])
    ).toEqual([{ nombre: "Tornillo para madera 4 × 40", cantidad: 121 }])
  })
})
