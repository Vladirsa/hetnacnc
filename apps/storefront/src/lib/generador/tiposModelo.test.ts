import { describe, expect, test } from "bun:test"

import { MODELOS_COCINA } from "./bibliotecaCocina"
import { paraBuscar, tiposDeModelo, tiposEn } from "./tiposModelo"

const de = (id: string) => tiposDeModelo(MODELOS_COCINA.find((m) => m.id === id)!)

describe("filtro por tipo en Cuarto completo", () => {
  test("ningún modelo se queda sin tipo (si no, desaparecería al filtrar)", () => {
    expect(MODELOS_COCINA.filter((m) => !tiposDeModelo(m).length).map((m) => m.id)).toEqual([])
  })
  test("un mueble mixto sale en los dos filtros", () => {
    expect(de("bajo-cajon-puertas")).toEqual(["puertas", "cajones"])
    expect(de("closet-cajones-int")).toContain("cajones")
  })
  test("cada uno en lo suyo", () => {
    expect(de("alto-abatible")).toEqual(["puertas"])
    expect(de("librero-abierto")).toEqual(["abiertos"])
    expect(de("esquinero")).toEqual(["esquineros"])
    expect(de("closet-colgar")).toContain("colgar")
  })
  test("solo se enseñan filtros con muebles", () => {
    const bano = MODELOS_COCINA.filter((m) => m.grupo === "Baño")
    expect(tiposEn(bano).map((t) => t.id)).toEqual(["puertas", "cajones", "abiertos"])
  })
  test("buscar sin acentos", () => {
    expect(paraBuscar(" Cómoda 4 Cajones")).toBe("comoda 4 cajones")
  })
})
