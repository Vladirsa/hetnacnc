import { describe, expect, test } from "bun:test"
import { filtrarProveedores, leerAccesorioProveedor, leerOfertaItem, ACCESORIOS, FILTRO_ACC_VACIO, esAccesorio, filtrarAccesorios, hexValido, tamanoDe } from "./accesorios"
import { leerDoc } from "@/components/hetna/generador/programa/docEstudio"
import { itemDeProveedor, armarEscena, escenaInicio, itemNuevo, modeloDe, sinCaja, ESCENA_INICIO } from "./escenaMuebles"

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

  const cruda = { offer_id: "offer_01ABC", product_id: "prod_01X", titulo: "Refri Mabe 14 pies", handle: "refri-mabe", foto: "https://x.test/a.png", dibujo: "refri", ancho: 700, alto: 1700, fondo: 690, color: "#C9CED4", marca: "Mabe" }
  test("la ficha de un proveedor se lee y se ignora si viene mal", () => {
    expect(leerAccesorioProveedor(cruda)).toMatchObject({ ofertaId: "offer_01ABC", dibujo: "refri", ancho: 700, marca: "Mabe", color: "#C9CED4" })
    expect(leerAccesorioProveedor({ ...cruda, dibujo: "cohete" })).toBeNull()
    expect(leerAccesorioProveedor({ ...cruda, ancho: 50 })).toBeNull()
    expect(leerAccesorioProveedor({ ...cruda, fondo: 1000 })).toBeNull()
    expect(leerAccesorioProveedor({ ...cruda, handle: "../x" })).toBeNull()
    expect(leerAccesorioProveedor({ ...cruda, foto: "javascript:alert(1)" })!.foto).toBeNull()
    expect(leerAccesorioProveedor({ ...cruda, color: "red" })!.color).toBeUndefined()
  })
  test("el producto de proveedor entra al diseño con sus medidas y su oferta, y sobrevive a guardar", () => {
    const a = { ...leerAccesorioProveedor(cruda)!, precio: 12500 }
    const it = itemDeProveedor(a)!
    expect(it).toMatchObject({ modelo: "acc-refri", ancho: 700, alto: 1700, fondo: 690, color: "#C9CED4" })
    expect(it.oferta).toEqual({ id: "offer_01ABC", titulo: "Refri Mabe 14 pies", handle: "refri-mabe", marca: "Mabe" })
    expect(leerDoc({ items: [it] })!.items[0].oferta).toEqual(it.oferta)
    // en los límites de la ficha, el diseño guardado conserva las medidas
    const lim = itemDeProveedor({ ...a, ancho: 3000, alto: 200, fondo: 900 })!
    expect(leerDoc({ items: [lim] })!.items[0]).toMatchObject({ ancho: 3000, alto: 200, fondo: 900 })
    expect(leerOfertaItem({ id: "x", handle: "a", titulo: "t" })).toBeUndefined()
    // en un mueble que no es accesorio se descarta
    expect(leerDoc({ items: [{ ...itemNuevo("bajo-2p")!, oferta: it.oferta }] })!.items[0].oferta).toBeUndefined()
  })
  test("filtros de marca y precio", () => {
    const m = { ...leerAccesorioProveedor(cruda)!, precio: 12500 }
    const o = { ...leerAccesorioProveedor({ ...cruda, offer_id: "offer_02", marca: "LG", dibujo: "mesa", titulo: "Mesa LG" })!, precio: 3000 }
    const todos = [m, o]
    const sinF = { marca: "", precioMax: null }
    expect(filtrarProveedores(todos, FILTRO_ACC_VACIO, sinF)).toHaveLength(2)
    expect(filtrarProveedores(todos, FILTRO_ACC_VACIO, { marca: "LG", precioMax: null })).toEqual([o])
    expect(filtrarProveedores(todos, FILTRO_ACC_VACIO, { marca: "", precioMax: 5000 })).toEqual([o])
    expect(filtrarProveedores(todos, { ...FILTRO_ACC_VACIO, categoria: "Electrodomésticos" }, sinF)).toEqual([m])
    expect(filtrarProveedores(todos, { ...FILTRO_ACC_VACIO, texto: "mabe" }, sinF)).toEqual([m])
  })
})
