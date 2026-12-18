import { describe, expect, test } from "bun:test"
import { partesDeParams } from "./datos-3d"
import { urlFabricar } from "@/lib/generador/aCotizador"
import { textoPartes } from "./partes-proyecto"

describe("estimado por partes", () => {
  test("la liga a /cotizar lleva canto, muebles y herrajes", () => {
    const u = new URL(urlFabricar("mx", { pieza: "Cocina", estimado: { min: 100, max: 200 }, partes: { cantoM: 33.84, muebles: 6, herrajes: true } }), "https://x")
    expect(u.searchParams.get("canto_m")).toBe("33.8")
    expect(u.searchParams.get("muebles")).toBe("6")
    expect(u.searchParams.get("herrajes")).toBe("1")
    const sin = new URL(urlFabricar("mx", { pieza: "Cocina", partes: { cantoM: 0, muebles: 0, herrajes: false } }), "https://x")
    expect(["canto_m", "muebles", "herrajes"].some((k) => sin.searchParams.has(k))).toBe(false)
  })
  test("partesDeParams solo acepta números razonables", () => {
    expect(partesDeParams({ canto_m: "33.8", muebles: "6", herrajes: "1" })).toEqual({ partes: { cantoM: 33.8, muebles: 6, herrajes: true } })
    expect(partesDeParams({ canto_m: "-1", muebles: "abc", herrajes: "si" })).toEqual({})
    expect(partesDeParams({ canto_m: "999999", muebles: "9999" })).toEqual({})
  })
  test("el texto para el taller lista lo elegido, en orden, con lo del diseño", () => {
    const t = textoPartes(["flete", "canto", "armado"], { cantoM: 33.8, muebles: 6 })
    expect(t).toBe("Cotízame también: canto de PVC (33.8 m): enchapar las orillas que dice la lista de corte; armado (6 muebles): en el taller; flete: a tu domicilio. Pon cada parte por separado en tu propuesta.")
    expect(textoPartes([], { cantoM: 1 })).toBe("")
  })
})
