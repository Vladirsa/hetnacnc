import { describe, expect, test } from "bun:test"

import { documentoNuevo, documentoValido, type Documento, type Forma } from "./geometria"
import { MAX_HOJAS, agregarHoja, borrarHoja, cambiarHoja, duplicarHoja, figurasPorHoja, hojasDe, renombrarHoja } from "./hojas"

const forma = (id: string): Forma => ({ id, capa: "corte", cerrada: true, nodos: [{ p: [0, 0] }, { p: [10, 0] }, { p: [10, 10] }] })
const base = (): Documento => ({ ...documentoNuevo(), formas: [forma("a"), forma("b")], guias: [{ id: "g1", eje: "x", pos: 50 }] })

describe("varias hojas en un diseño", () => {
  test("un diseño de antes tiene una sola hoja y no cambia", () => {
    const d = base()
    expect(hojasDe(d)).toEqual({ activa: 0, lista: [{ id: "h1", nombre: "Hoja 1" }] })
    expect(cambiarHoja(d, 0)).toBe(d)
    expect(borrarHoja(d, 0)).toBe(d)
  })
  test("agregar: la hoja nueva queda vacía y activa; la anterior guarda su dibujo y sus guías", () => {
    const d = agregarHoja(base())
    expect(hojasDe(d)).toEqual({ activa: 1, lista: [{ id: "h1", nombre: "Hoja 1" }, { id: "h2", nombre: "Hoja 2" }] })
    expect(d.formas).toEqual([])
    expect(d.guias).toBeUndefined()
    expect(figurasPorHoja(d)).toEqual([2, 0])
  })
  test("ir y volver no pierde nada, y lo dibujado en la segunda se queda en la segunda", () => {
    let d = agregarHoja(base())
    d = { ...d, formas: [forma("z")] }
    d = cambiarHoja(d, 0)
    expect(d.formas.map((f) => f.id)).toEqual(["a", "b"])
    expect(d.guias).toEqual([{ id: "g1", eje: "x", pos: 50 }])
    d = cambiarHoja(d, 1)
    expect(d.formas.map((f) => f.id)).toEqual(["z"])
    expect(figurasPorHoja(d)).toEqual([2, 1])
  })
  test("el material y las capas son los mismos en todas las hojas", () => {
    const a = base(), d = agregarHoja(a)
    expect(d.hoja).toEqual(a.hoja)
    expect(d.capas).toEqual(a.capas)
  })
  test("duplicar copia el dibujo en una hoja aparte (sin compartir objetos)", () => {
    const d = duplicarHoja(base())
    expect(hojasDe(d).lista.map((h) => h.nombre)).toEqual(["Hoja 1", "Hoja 1 (copia)"])
    expect(hojasDe(d).activa).toBe(1)
    expect(d.formas.map((f) => f.id)).toEqual(["a", "b"])
    d.formas[0].nodos[0].p[0] = 999
    expect(cambiarHoja(d, 0).formas[0].nodos[0].p[0]).toBe(0)
  })
  test("renombrar", () => {
    const d = renombrarHoja(agregarHoja(base()), 0, "  Puertas  ")
    expect(hojasDe(d).lista[0].nombre).toBe("Puertas")
    expect(renombrarHoja(d, 0, "   ")).toBe(d)
  })
  test("borrar la activa pasa a la de al lado; borrar otra conserva la activa", () => {
    let d = agregarHoja(agregarHoja(base())) // 3 hojas, activa la 3.ª
    d = { ...d, formas: [forma("c3")] }
    const sinPrimera = borrarHoja(d, 0)
    expect(hojasDe(sinPrimera).lista.map((h) => h.nombre)).toEqual(["Hoja 2", "Hoja 3"])
    expect(hojasDe(sinPrimera).activa).toBe(1)
    expect(sinPrimera.formas.map((f) => f.id)).toEqual(["c3"])
    const sinActiva = borrarHoja(d, 2)
    expect(hojasDe(sinActiva).activa).toBe(1)
    expect(sinActiva.formas).toEqual([])
    expect(figurasPorHoja(sinActiva)).toEqual([2, 0])
  })
  test("tope de hojas", () => {
    let d = base()
    for (let i = 0; i < 30; i++) d = agregarHoja(d)
    expect(hojasDe(d).lista.length).toBe(MAX_HOJAS)
  })
  test("guardar y abrir (archivo .hetna): las hojas sobreviven la revisión del documento", () => {
    let d = agregarHoja(base())
    d = { ...d, formas: [forma("z")] }
    const abierto = documentoValido(JSON.parse(JSON.stringify(d)))!
    expect(hojasDe(abierto).activa).toBe(1)
    expect(figurasPorHoja(abierto)).toEqual([2, 1])
    expect(cambiarHoja(abierto, 0).formas.map((f) => f.id)).toEqual(["a", "b"])
  })
  test("las restricciones de una hoja que no está activa sobreviven a guardar y abrir", () => {
    let d: Documento = { ...base(), restricciones: [{ id: "r1", tipo: "igualAncho", a: ["a"], b: ["b"] }] }
    d = agregarHoja(d)
    const abierto = documentoValido(JSON.parse(JSON.stringify(d)))!
    expect(abierto.restricciones).toBeUndefined()
    expect(cambiarHoja(abierto, 0).restricciones).toEqual([{ id: "r1", tipo: "igualAncho", a: ["a"], b: ["b"] }])
  })
  test("hojas con basura adentro se limpian al abrir", () => {
    const d = JSON.parse(JSON.stringify(agregarHoja(base())))
    d.hojas.lista[0].formas.push({ id: 5 }, null, { id: "x", capa: "corte", nodos: [] })
    d.hojas.activa = 99
    const abierto = documentoValido(d)!
    expect(hojasDe(abierto).activa).toBe(1)
    expect(figurasPorHoja(abierto)).toEqual([2, 0])
  })
})
