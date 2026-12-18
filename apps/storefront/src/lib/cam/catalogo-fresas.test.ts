import { describe, expect, test } from "bun:test"

import { CATALOGO_FRESAS, catalogoPorGrupo, yaEsta } from "./catalogo-fresas"
import { avisosDeFicha } from "@/components/hetna/cam/FichaFresa"

describe("catálogo de fresas", () => {
  test("cada fresa trae medidas que cuadran entre sí", () => {
    for (const x of CATALOGO_FRESAS) {
      expect(x.diametro).toBeGreaterThan(0)
      expect(x.largoCorte ?? 0).toBeLessThanOrEqual(x.largoTotal ?? 0)
      expect(x.zanco ?? 0).toBeGreaterThan(0)
      expect(x.rpm ?? 0).toBe(0) // no inventa rpm ni avances
      expect(x.avance ?? 0).toBe(0)
    }
  })

  test("los nombres no se repiten y caben en la base de 80 fresas", () => {
    expect(new Set(CATALOGO_FRESAS.map((x) => x.nombre)).size).toBe(CATALOGO_FRESAS.length)
    expect(CATALOGO_FRESAS.length).toBeLessThan(40)
  })

  test("se agrupa y detecta las que ya están", () => {
    expect(catalogoPorGrupo().length).toBe(5)
    expect(yaEsta([{ nombre: CATALOGO_FRESAS[0].nombre, diametro: CATALOGO_FRESAS[0].diametro }], CATALOGO_FRESAS[0])).toBe(true)
    expect(yaEsta([], CATALOGO_FRESAS[0])).toBe(false)
  })

  test("la ficha avisa un hombro que no cuadra", () => {
    const base = { ...CATALOGO_FRESAS[0], id: "x" }
    expect(avisosDeFicha({ ...base, hombro: 5, largoCorte: 22 }).some((a) => a.includes("hombro"))).toBe(true)
    expect(avisosDeFicha({ ...base, hombro: 30, voladizo: 20, largoCorte: 10 }).some((a) => a.includes("voladizo"))).toBe(true)
    expect(avisosDeFicha({ ...base, hombro: 0 }).some((a) => a.includes("hombro"))).toBe(false)
  })
})
