import { DIBUJOS_ACCESORIO, leerFichaAccesorio } from "../ficha-accesorio"

describe("ficha de accesorio", () => {
  const ok = { dibujo: "refri", ancho: "700", alto: 1750, fondo: 700 }

  it("acepta una forma conocida con sus medidas", () => {
    expect(leerFichaAccesorio(ok)).toEqual({ dibujo: "refri", ancho: 700, alto: 1750, fondo: 700 })
  })

  it("limpia color y marca", () => {
    expect(leerFichaAccesorio({ ...ok, color: "#a8463c", marca: "  Mabe <script> " })).toEqual({ dibujo: "refri", ancho: 700, alto: 1750, fondo: 700, color: "#A8463C", marca: "Mabe script" })
    expect(leerFichaAccesorio({ ...ok, color: "red;", marca: "!!!" })).toEqual({ dibujo: "refri", ancho: 700, alto: 1750, fondo: 700 })
    expect(leerFichaAccesorio({ ...ok, marca: "x".repeat(80) })!.marca).toHaveLength(40)
  })

  it("rechaza forma desconocida o medidas fuera de rango", () => {
    expect(leerFichaAccesorio(null)).toBeNull()
    expect(leerFichaAccesorio({ ...ok, dibujo: "cohete" })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, ancho: 149 })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, alto: 2601 })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, fondo: 901 })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, fondo: [700] })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, ancho: 3000, alto: 200, fondo: 900 })).toMatchObject({ ancho: 3000, alto: 200, fondo: 900 })
    expect(leerFichaAccesorio({ ...ok, fondo: "" })).toBeNull()
    expect(leerFichaAccesorio({ ...ok, fondo: "abc" })).toBeNull()
  })

  it("las formas no se repiten", () => {
    const ids = DIBUJOS_ACCESORIO.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
