import { leerFicha, MAX_PIEZAS_FICHA, TIPOS_HERRAJE } from "../ficha-herraje"

describe("ficha de herraje (C1)", () => {
  it("acepta un tipo conocido con sus piezas", () => {
    expect(leerFicha({ tipo: "bisagra-cazoleta", piezas: "10" })).toEqual({ tipo: "bisagra-cazoleta", piezas: 10 })
  })

  it("guarda la medida sólo en los tipos que la llevan", () => {
    expect(leerFicha({ tipo: "corredera", medida: "450", piezas: 1 })).toEqual({ tipo: "corredera", medida: 450, piezas: 1 })
    expect(leerFicha({ tipo: "bisagra-cazoleta", medida: 35, piezas: 2 })).toEqual({ tipo: "bisagra-cazoleta", piezas: 2 })
    expect(leerFicha({ tipo: "pija", medida: "", piezas: 100 })).toEqual({ tipo: "pija", piezas: 100 })
  })

  it("rechaza lo que no es válido", () => {
    expect(leerFicha(null)).toBeNull()
    expect(leerFicha({ tipo: "otro", piezas: 1 })).toBeNull()
    expect(leerFicha({ tipo: "pija", piezas: 0 })).toBeNull()
    expect(leerFicha({ tipo: "pija", piezas: MAX_PIEZAS_FICHA + 1 })).toBeNull()
    expect(leerFicha({ tipo: "corredera", medida: -3, piezas: 1 })).toBeNull()
    expect(leerFicha({ tipo: "corredera", medida: "abc", piezas: 1 })).toBeNull()
  })

  it("los ids de tipos no se repiten", () => {
    const ids = TIPOS_HERRAJE.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
