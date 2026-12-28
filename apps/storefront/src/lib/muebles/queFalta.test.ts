import { describe, expect, test } from "bun:test"

import type { RenglonCosto } from "@/lib/generador/presupuestoMueble"

import { guardarCobro, sumarCobros } from "./cobros"
import { cosasConPrecio, enLista } from "./queFalta"

const r = (k: string, unidad: RenglonCosto["unidad"], origen: RenglonCosto["origen"], precio = 0): RenglonCosto => ({ k, nombre: k, cantidad: 2, unidad, precio, importe: precio * 2, origen })
const renglones = [r("melamina-blanca|16", "hoja", "inicio", 780), r("encino|28", "hoja", "falta"), r("canto", "m", "guardado", 6), r("Confirmat", "pieza", "herraje", 1)]
const base = { muebles: 6, metros: 2.2, metrosCubierta: 2.2 }

describe("¿qué falta para cotizar?", () => {
  test("sin nada guardado faltan el encino y la mano de obra, y el encino se sabe que es cubierta", () => {
    const c = cosasConPrecio(renglones, sumarCobros({}, base), new Set(["encino|28"]))
    expect(c.filter((x) => x.falta).map((x) => x.id)).toEqual(["encino|28", "cobro:mo"])
    expect(c.find((x) => x.id === "encino|28")?.cubierta).toBe(true)
    expect(c.find((x) => x.id === "cobro:mo")).toMatchObject({ nombre: "Tu mano de obra", detalle: "Precio por mueble (6 muebles)" })
    // lo de precio fijo no se llena aquí
    expect(c.some((x) => x.id === "Confirmat")).toBe(false)
  })

  test("falta lo mismo que cuenta «Precio al cliente»: ni más ni menos", () => {
    for (const g of [{}, { manoObra: 900 }, guardarCobro({}, "flete", { si: true }, "fijo"), guardarCobro({}, "mo", { si: false }, "mueble"), guardarCobro({}, "cub", { si: true }, "granito")] as Record<string, unknown>[]) {
      const cobros = sumarCobros(g, base)
      expect(cosasConPrecio(renglones, cobros).filter((x) => x.falta)).toHaveLength(1 + cobros.faltan)
    }
  })

  test("lo que se llenó se queda en la lista palomeado; lo que ya tenía precio no sale", () => {
    const con = sumarCobros(guardarCobro({}, "mo", { tarifa: 500 }, "mueble"), base)
    const lista = enLista(cosasConPrecio(renglones, con), new Set(["encino|28", "cobro:mo"]))
    expect(lista.map((x) => [x.id, x.falta, x.valor])).toEqual([["encino|28", true, 0], ["cobro:mo", false, 500]])
  })
})
