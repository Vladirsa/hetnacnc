import { describe, expect, test } from "bun:test"

import { busquedaDeCompra, cantidadAPedir, coincide, piezasPorPaquete } from "./comprasTienda"

describe("lista de compra → tienda", () => {
  test("cada herraje del diseño tiene su búsqueda; el vidrio no", () => {
    expect(busquedaDeCompra("Bisagra de cazoleta 35 mm (sobrepuesta)")?.q).toEqual(["bisagra"])
    expect(busquedaDeCompra("Corredera telescópica de 450 mm (par)")?.claves).toEqual(["corredera", "450"])
    expect(busquedaDeCompra("Pija para madera 3.5 × 16 mm (#6 × 5/8 in), cabeza plana")?.claves).toEqual(["pija"])
    expect(busquedaDeCompra("Canto de PVC (enchapado)")?.metros).toBe(true)
    expect(busquedaDeCompra("Vidrio de 4 mm")).toBeNull()
    expect(busquedaDeCompra("Barrote de 600 mm")).toBeNull()
  })

  test("el título debe traer las palabras clave (sin acentos ni mayúsculas)", () => {
    expect(coincide("Corredera Telescópica Cierre Suave 450 mm", ["corredera", "450"])).toBe(true)
    expect(coincide("Corredera telescópica 350 mm", ["corredera", "450"])).toBe(false)
    expect(coincide("Bisagra recta de cazoleta 35mm", ["bisagra"])).toBe(true)
    expect(coincide("Manija de barra 128 mm", ["jaladera|manija|tirador"])).toBe(true)
    expect(coincide("Taquete de plástico", ["pija"])).toBe(false)
  })

  test("piezas por paquete se leen del título", () => {
    expect(piezasPorPaquete("Pija para madera 3.5 x 16 bolsa de 100")).toBe(100)
    expect(piezasPorPaquete("Bisagra 35 mm 10 pzas")).toBe(10)
    expect(piezasPorPaquete("Bisagra cazoleta 35 mm")).toBe(1)
    expect(piezasPorPaquete("Canto PVC blanco 19 mm rollo 50 m", true)).toBe(50)
    expect(piezasPorPaquete("Canto PVC blanco 19 mm", true)).toBe(1)
  })

  test("cantidad a pedir cubre lo del diseño", () => {
    expect(cantidadAPedir({ nombre: "Pija para madera 3.5 × 13 mm", cantidad: 154 }, "Pija madera bolsa de 100")).toBe(2)
    expect(cantidadAPedir({ nombre: "Bisagra de cazoleta 35 mm", cantidad: 8 }, "Bisagra 35 mm")).toBe(8)
    expect(cantidadAPedir({ nombre: "Canto de PVC (enchapado)", cantidad: 23 }, "Canto PVC rollo 50 m")).toBe(1)
    expect(cantidadAPedir({ nombre: "Clavo o grapa para fondo", cantidad: 1 }, "Grapa 1/2 in caja de 1000")).toBe(1)
    expect(cantidadAPedir({ nombre: "Vidrio de 4 mm", cantidad: 2 }, "Vidrio")).toBe(0)
  })
})
