import { describe, expect, test } from "bun:test"
import { partesDeParams } from "./datos-3d"
import { urlFabricar } from "@/lib/generador/aCotizador"
import { descripcionCon, partesDeMueble, textoPartes } from "./partes-proyecto"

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
    expect(t).toBe("Cotízame también: canto de PVC (33.8 m): enchapar las orillas que dice la lista de corte; armado (6 muebles): en el taller; flete: a tu domicilio. Pon el precio de cada parte por separado en tu propuesta.")
    expect(textoPartes(["herrajes"], {})).toBe("Cotízame también: herrajes: bisagras, correderas y uniones. Pon el precio de cada parte por separado en tu propuesta.")
    expect(textoPartes([], { cantoM: 1 })).toBe("")
  })
  test("la descripción larga se recorta, nunca las partes ni la factura", () => {
    const d = descripcionCon("x".repeat(3000), ["Cotízame también: flete.", "Factura: RFC ABC"])
    expect(d.length).toBeLessThanOrEqual(3000)
    expect(d.endsWith("Cotízame también: flete.\n\nFactura: RFC ABC")).toBe(true)
    expect(descripcionCon("hola", ["", ""])).toBe("hola")
    expect(descripcionCon("", ["flete"])).toBe("flete")
  })
  test("partes de un mueble: canto de todas las copias y herrajes sin contar el canto", () => {
    expect(partesDeMueble({ cantoMetros: 5, compras: [{ nombre: "Canto de PVC (enchapado)" }] }, 3, 3)).toEqual({ cantoM: 15, muebles: 3, herrajes: false })
    expect(partesDeMueble({ cantoMetros: 5, compras: [{ nombre: "Bisagra" }] }, 2).herrajes).toBe(true)
  })
})
