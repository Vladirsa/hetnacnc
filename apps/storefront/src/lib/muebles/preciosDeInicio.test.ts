import { describe, expect, test } from "bun:test"

import { CANTO_METRO, precioHerrajeReferencia } from "@/lib/cotizador/referencias-herrajes"
import { muebleCompleto } from "@/lib/generador/componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, type Plantilla, armarEscena, plantilla } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { costoMaterial, renglonesCosto } from "@/lib/generador/presupuestoMueble"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"

import { precioCuarto } from "./precioCuarto"

const cuarto = (cual: Plantilla) => {
  const pl = plantilla(cual)
  const e = armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } })
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
}
const suelto = { piezas: [], compras: [{ nombre: "Jaladera", cantidad: 2 }, { nombre: "Cosa rara", cantidad: 1 }] }

describe("precios de inicio del canto y los herrajes", () => {
  test("a ninguna plantilla le falta precio de canto ni de herrajes: sólo la cubierta de encino", () => {
    for (const [id] of PLANTILLAS) {
      const p = precioCuarto(cuarto(id), {})
      expect([id, p.aparte.filter((n) => !n.startsWith("Madera de encino"))]).toEqual([id, []])
      // cobrando otra cubierta, la de madera no se compra y ya no falta nada
      expect([id, precioCuarto(cuarto(id), {}, { sinCubierta: true }).faltan]).toEqual([id, 0])
    }
  })

  test("salen marcados como de inicio, y el precio del taller manda", () => {
    const de = (precios: Record<string, unknown>, k: string) => renglonesCosto(suelto, {}, 10, precios).find((r) => r.k === k)!
    expect(de({}, "canto")).toMatchObject({ precio: CANTO_METRO, importe: 10 * CANTO_METRO, origen: "inicio" })
    expect(de({}, "h:Jaladera")).toMatchObject({ precio: 25, importe: 50, origen: "inicio" })
    expect(de({ canto: "8", "h:Jaladera": "40" }, "canto")).toMatchObject({ precio: 8, origen: "guardado" })
    expect(de({ "h:Jaladera": "40" }, "h:Jaladera")).toMatchObject({ precio: 40, origen: "guardado" })
    // lo que no tiene referencia sigue faltando, no se inventa
    expect(de({}, "h:Cosa rara")).toMatchObject({ precio: 0, origen: "falta" })
  })

  test("la casilla en blanco regresa a la referencia; un 0 escrito es «sin precio»", () => {
    const de = (v: string) => renglonesCosto(suelto, {}, 0, { "h:Jaladera": v }).find((r) => r.k === "h:Jaladera")!
    expect(de("").origen).toBe("inicio")
    expect(de("0").origen).toBe("falta")
  })

  test("el presupuesto suma lo mismo que los renglones", () => {
    for (const precios of [{}, { canto: "0" }, { "h:Jaladera": "0" }, { canto: "9" }] as Record<string, unknown>[]) {
      const r = renglonesCosto(suelto, {}, 10, precios), c = costoMaterial(suelto, {}, 10, precios)
      expect(c.total).toBe(r.reduce((t, x) => t + x.importe, 0))
      expect(c.faltan).toBe(r.some((x) => x.origen === "falta"))
    }
  })

  test("el tornillo se compra por caja: su precio es el de la caja, no el de un tornillo", () => {
    const caja = cuarto("recta").compras.find((c) => c.nombre === "Tornillo para madera 4 × 40")!
    expect([caja.cantidad, caja.nota?.startsWith("Una caja")]).toEqual([1, true])
    expect(precioHerrajeReferencia(caja.nombre)).toBeGreaterThan(20)
    expect(precioHerrajeReferencia("Corredera telescópica de 600 mm (par)")).toBe(0)
  })
})
