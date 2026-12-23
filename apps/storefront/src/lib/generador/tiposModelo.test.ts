import { describe, expect, test } from "bun:test"

import { GRUPOS_MODELO, MODELOS_COCINA } from "./bibliotecaCocina"
import { LUGARES_MODELO, lugarDeGrupo, paraBuscar, tiposDeFrente, tiposDeModelo, tiposDePiezas, tiposEn } from "./tiposModelo"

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

describe("los mismos filtros en los otros modos", () => {
  test("cada grupo de la biblioteca cae en un cuarto, y cada cuarto tiene muebles", () => {
    for (const [g] of GRUPOS_MODELO) expect(LUGARES_MODELO.some((l) => (l.grupos as readonly string[]).includes(g))).toBe(true)
    for (const l of LUGARES_MODELO) expect(MODELOS_COCINA.some((m) => lugarDeGrupo(m.grupo) === l.id)).toBe(true)
  })
  test("por frente y por piezas salen los mismos tipos que por receta", () => {
    expect(tiposDeFrente("cajon-puertas")).toEqual(["puertas", "cajones"])
    expect(tiposDeFrente("nada")).toEqual(["abiertos"])
    expect(tiposDePiezas([{ rol: "estructura" }, { rol: "puerta" }])).toEqual(["puertas"])
    expect(tiposDePiezas([{}, {}])).toEqual(["abiertos"])
    expect(tiposDePiezas([{ rol: "cajon" }, { rol: "puerta" }])).toEqual(["puertas", "cajones"])
  })
})
