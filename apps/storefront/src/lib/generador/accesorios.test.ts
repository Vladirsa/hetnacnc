import { describe, expect, test } from "bun:test"
import { ACCESORIOS, FILTRO_ACC_VACIO, esAccesorio, filtrarAccesorios, hexValido, tamanoDe } from "./accesorios"
import { leerDoc } from "@/components/hetna/generador/programa/docEstudio"
import { armarEscena, escenaInicio, itemNuevo, modeloDe, sinCaja, ESCENA_INICIO } from "./escenaMuebles"

describe("accesorios", () => {
  test("cada accesorio es un hueco sin tableros", () => {
    for (const a of ACCESORIOS) {
      expect(esAccesorio(a.id)).toBe(true)
      expect(sinCaja(a.id)).toBe(true)
      expect(modeloDe(a.id)?.medidas).toEqual(a.medidas)
    }
  })
  test("filtros: texto, categoría, tamaño y color", () => {
    expect(filtrarAccesorios(FILTRO_ACC_VACIO).length).toBe(ACCESORIOS.length)
    expect(filtrarAccesorios({ ...FILTRO_ACC_VACIO, texto: "refrigerador" }).every((a) => a.dibujo === "refri")).toBe(true)
    expect(filtrarAccesorios({ ...FILTRO_ACC_VACIO, texto: "SILLÓN" }).length).toBe(1)
    expect(filtrarAccesorios({ ...FILTRO_ACC_VACIO, categoria: "Iluminación" }).map((a) => a.id)).toEqual(["acc-lampara-pie"])
    expect(filtrarAccesorios({ ...FILTRO_ACC_VACIO, tamano: "grande" }).every((a) => tamanoDe(a) === "grande")).toBe(true)
    expect(filtrarAccesorios({ ...FILTRO_ACC_VACIO, color: "madera" }).length).toBeGreaterThan(0)
  })
  test("se dibuja con su color y sin tableros ni piezas", () => {
    const base = escenaInicio()
    const sin = armarEscena(base, ESCENA_INICIO)
    const refri = { ...itemNuevo("acc-refri")!, color: "#A8463C" }
    const e = armarEscena([...base, refri], ESCENA_INICIO)
    expect(e.tableros.length).toBe(sin.tableros.length)
    const ap = e.aparatos.find((a) => a.tipo === "acc-refri")!
    expect(ap.color).toBe("#A8463C")
    expect(ap.hi[2] - ap.lo[2]).toBe(1750)
    expect(e.aparatos.filter((a) => a.tipo.startsWith("acc-")).length).toBe(1)
  })
  test("color sin formato válido se ignora", () => {
    expect(hexValido("#A8463C")).toBe("#A8463C")
    expect(hexValido("red;")).toBeUndefined()
    expect(hexValido(undefined)).toBeUndefined()
  })
  test("el color y el ancho del catálogo sobreviven a guardar y cargar", () => {
    const sofa = { ...itemNuevo("acc-sofa")!, color: "#A8463C" }
    const d = leerDoc({ items: [sofa, { ...itemNuevo("acc-silla")!, color: "red;" }] })!
    expect(d.items[0].color).toBe("#A8463C")
    expect(d.items[0].ancho).toBe(2000)
    expect(d.items[1].color).toBeUndefined()
  })
  test("sofá y mesa de comedor miden lo que dice su ficha", () => {
    const e = armarEscena([itemNuevo("acc-sofa")!, itemNuevo("acc-mesa-comedor")!], ESCENA_INICIO)
    const ancho = (t: string) => { const a = e.aparatos.find((x) => x.tipo === t)!; return a.hi[0] - a.lo[0] }
    expect(ancho("acc-sillon")).toBe(2000)
    expect(ancho("acc-mesa")).toBe(1600)
  })
  test("un accesorio en la isla cuenta su fondo", () => {
    const base = { ...itemNuevo("acc-mesa-chica", "isla")! }
    const e = armarEscena([...escenaInicio(), base], { ...ESCENA_INICIO, cuarto: { ...ESCENA_INICIO.cuarto, isla: true } })
    const ap = e.aparatos.find((x) => x.tipo === "acc-mesa")!
    expect(ap.hi[1] - ap.lo[1]).toBe(800)
    expect(e.islaY![1] - e.islaY![0]).toBeGreaterThanOrEqual(800)
  })
})
