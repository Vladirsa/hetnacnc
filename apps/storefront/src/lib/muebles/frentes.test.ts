import { describe, expect, test } from "bun:test"

import { DOC_INICIO, aArchivo, deArchivo, firma, leerDoc } from "@/components/hetna/generador/programa/docEstudio"
import { muebleCompleto } from "@/lib/generador/componentes"
import { ESCENA_INICIO, type ItemEscena, armarEscena, esDeFrentes, itemNuevo } from "@/lib/generador/escenaMuebles"
import { herrajeDe } from "@/lib/generador/herrajes"
import { TABLEROS_INICIO } from "@/lib/generador/tableros"
import { precioCuarto, precioUnSoloMaterial } from "./precioCuarto"

const NOGAL = "melamina-nogal"
const armar = (items: ItemEscena[], materialFrentes?: string, grosor = 16, material = "melamina-blanca") => {
  const e = armarEscena(items, { ...ESCENA_INICIO, grosor, cuarto: DOC_INICIO().cuarto, materialFrentes })
  return muebleCompleto(e.tableros, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor, varios: true, material, tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
}
const medidas = (m: ReturnType<typeof armar>) => m.piezas.map((p) => [p.nombre, p.contorno, p.barrenos, p.grosor])

describe("cuerpo y frentes de distinto material", () => {
  test("sólo cambian las puertas y los frentes; medidas y barrenos quedan iguales", () => {
    const items = DOC_INICIO().items
    const a = armar(items), b = armar(items, NOGAL)
    expect(medidas(b)).toEqual(medidas(a))
    const nogal = b.piezas.filter((p) => p.material === NOGAL)
    expect(nogal).toHaveLength(12)
    expect(nogal.every(esDeFrentes)).toBe(true)
    expect(b.piezas.filter(esDeFrentes)).toHaveLength(12)
    expect(b.piezas.filter((p) => !esDeFrentes(p)).map((p) => p.material)).toEqual(a.piezas.filter((p) => !esDeFrentes(p)).map((p) => p.material))
  })
  test("manda la pieza, luego el mueble y al último los frentes del proyecto", () => {
    const it = DOC_INICIO().items.find((x) => armar([x]).piezas.some((p) => p.rol === "puerta"))!
    const puertas = (x: ItemEscena) => armar([x], NOGAL).piezas.filter((p) => p.rol === "puerta")
    expect(puertas(it).every((p) => p.material === NOGAL)).toBe(true)
    expect(puertas({ ...it, material: "melamina-gris" }).every((p) => p.material === "melamina-gris")).toBe(true)
    const nombre = puertas(it)[0].nombre.split(": ").slice(1).join(": ")
    expect(puertas({ ...it, piezas: { [nombre]: { material: "melamina-roble" } } })[0].material).toBe("melamina-roble")
  })
  test("el frente de un relleno va como las puertas; su zoclo y costilla, como el cuerpo", () => {
    const r = itemNuevo("relleno")!
    const m = armar([...DOC_INICIO().items, r], NOGAL)
    const suyas = m.piezas.filter((p) => /^R\d+ /.test(p.nombre))
    expect(suyas.length).toBeGreaterThan(1)
    expect(suyas.filter((p) => p.material === NOGAL).map((p) => p.nombre.includes(": Frente"))).toEqual([true])
  })
  test("el costo cuenta las hojas de cada material y la comparación es el precio de un solo material", () => {
    const items = DOC_INICIO().items
    const uno = precioCuarto(armar(items), {}), dos = precioCuarto(armar(items, NOGAL), {})
    expect(dos.porTablero.find((t) => t.nombre.startsWith("Melamina nogal"))?.piezas).toBe(12)
    expect(precioUnSoloMaterial(armar(items, NOGAL), "melamina-blanca", {}, {})).toEqual(uno)
    expect(dos.total).toBeGreaterThanOrEqual(uno.total)
  })
  test("frentes de MDF sobre cuerpo de melamina: las puertas no llevan canto", () => {
    const m = armar(DOC_INICIO().items, "mdf", 18)
    expect(m.piezas.filter((p) => p.rol === "puerta").every((p) => p.material === "mdf" && !p.cantoLados?.length)).toBe(true)
    expect(m.cantoMetros).toBeLessThan(armar(DOC_INICIO().items, undefined, 18).cantoMetros)
    expect(m.cantoMetros).toBeGreaterThan(0)
  })
  test("se guarda, viaja en el archivo y lo raro o repetido se ignora", () => {
    const d = { ...DOC_INICIO(), materialFrentes: NOGAL }
    expect(leerDoc(JSON.parse(JSON.stringify(d)))!.materialFrentes).toBe(NOGAL)
    expect(firma(leerDoc(JSON.parse(JSON.stringify(d)))!)).toBe(firma(d))
    expect(firma(d)).not.toBe(firma(DOC_INICIO()))
    expect(deArchivo(aArchivo("x", d))!.doc.materialFrentes).toBe(NOGAL)
    expect("materialFrentes" in leerDoc({ ...d, materialFrentes: "oro" })!).toBe(false)
    expect("materialFrentes" in leerDoc({ ...d, materialFrentes: d.material })!).toBe(false)
    expect("materialFrentes" in leerDoc(DOC_INICIO())!).toBe(false)
  })
})
