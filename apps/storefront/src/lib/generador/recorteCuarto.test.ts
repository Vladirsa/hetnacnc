import { describe, expect, test } from "bun:test"

import { leerDoc } from "@/components/hetna/generador/programa/docEstudio"

import { ACCESORIOS } from "./accesorios"
import { armarEscena, CUARTO_INICIO, ESCENA_INICIO, escenaInicio, HUECO, itemNuevo, RELLENO, type ItemEscena } from "./escenaMuebles"
import { llevaZoclo, recorteEnTodos, todosIguales } from "./recorteCuarto"

const nuevo = (id: string) => itemNuevo(id)!
const armar = (items: ItemEscena[], cuarto = CUARTO_INICIO) => armarEscena(items, { ...ESCENA_INICIO, grosor: 18, cuarto })
const conRecorte = (items: ItemEscena[], cuarto = CUARTO_INICIO) => armar(items, cuarto).tableros.filter((t) => t.muesca || t.muescaFrente)

describe("espacio del zoclo en Cuarto completo", () => {
  test("solo en muebles de piso con zoclo", () => {
    for (const id of ["bajo-2p", "fregadero", "cajonera-3", "alacena", "ropero-2p"]) expect(llevaZoclo(nuevo(id))).toBe(true)
    for (const id of ["alto-2p", "repisa-pared", HUECO, RELLENO, ACCESORIOS[0].id]) expect(llevaZoclo(nuevo(id))).toBe(false)
  })
  test("sin tocar nada, el cuarto sale igual que siempre", () => {
    expect(conRecorte(escenaInicio()).length).toBe(0)
  })
  test("poner igual en todos: los tres bajos lo llevan en sus dos costados y los altos no cambian", () => {
    const antes = escenaInicio()
    const items = recorteEnTodos(antes, { recorteFrente: true, recorteAtras: true })
    expect(todosIguales(antes, items[0])).toBe(false)
    expect(todosIguales(items, items[0])).toBe(true)
    const t = conRecorte(items)
    expect(t.length).toBe(6)
    expect(t.every((x) => x.muesca && x.muescaFrente && /Costado/.test(x.nombre))).toBe(true)
    expect(items.slice(3)).toEqual(antes.slice(3))
    // y se puede quitar: queda como al principio
    expect(JSON.stringify(recorteEnTodos(items, {}))).toBe(JSON.stringify(antes))
  })
  test("si la pared tiene zoclo con muesca, atrás manda esa medida y adelante se conserva", () => {
    const t = conRecorte(recorteEnTodos(escenaInicio(), { recorteFrente: true, recorteAtras: true }), { ...CUARTO_INICIO, zoclo: { alto: 80, grueso: 15, solucion: "muesca" } })
    expect(t[0].muesca).toEqual({ atras: 18, abajo: 83 })
    expect(t[0].muescaFrente).toEqual({ frente: 50, abajo: 100 })
  })
  test("se guarda con el proyecto", () => {
    const doc = leerDoc(JSON.parse(JSON.stringify({ items: recorteEnTodos(escenaInicio(), { recorteFrente: true }), cuarto: CUARTO_INICIO })))!
    expect(doc.items[0].recorteFrente).toBe(true)
    expect(doc.items[0].recorteAtras).toBeUndefined()
  })
})
