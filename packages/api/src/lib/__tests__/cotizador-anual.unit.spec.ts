import { leerPeriodo, leerReferencia, precioPeriodo, referencia } from "../cotizador-suscripciones"

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e"

describe("plan anual del Cotizador", () => {
  it("la referencia del anual lleva :anual y la mensual queda como siempre", () => {
    expect(referencia(ID, "taller")).toBe(`cotizador:${ID}:taller`)
    expect(referencia(ID, "pro", "anual")).toBe(`cotizador:${ID}:pro:anual`)
    expect(leerReferencia(`cotizador:${ID}:taller`)).toEqual({ negocioId: ID, plan: "taller", periodo: "mensual" })
    expect(leerReferencia(`cotizador:${ID}:industrial:anual`)).toEqual({ negocioId: ID, plan: "industrial", periodo: "anual" })
    expect(leerReferencia(`cotizador:${ID}:pro:semestral`)).toBeNull()
  })

  it("12 meses al precio de 10", () => {
    expect(precioPeriodo("taller", "mensual")).toBe(299)
    expect(precioPeriodo("taller", "anual")).toBe(2990)
    expect(precioPeriodo("pro", "anual")).toBe(5990)
    expect(precioPeriodo("industrial", "anual")).toBe(11990)
  })

  it("cualquier otro periodo es mensual", () => {
    expect(leerPeriodo("anual")).toBe("anual")
    expect(leerPeriodo(undefined)).toBe("mensual")
    expect(leerPeriodo("ANUAL")).toBe("mensual")
  })
})
