// Pruebas: `cd apps/storefront && bun test src/lib/muebles/arbolEstructura.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { abiertasDeInicio, arbolEstructura, caminoA, nodoDe, type NodoArbol } from "./arbolEstructura"
import { armar, estadoDe } from "./estudio"

const de = (id: string) => {
  const e = estadoDe(id)
  const { mueble } = armar(e)
  return { mueble, raiz: arbolEstructura(e.nombre, mueble.piezas) }
}
const hojas = (n: NodoArbol): number[] => (n.tipo === "pieza" ? n.piezas : n.hijos.flatMap(hojas))

for (const id of ["ropero", "comoda", "cocina-recta", "closet", "escritorio", "cama-cajones"]) {
  test(`${id}: cada pieza sale una sola vez y cada rama lleva justo lo que le cuelga`, () => {
    const { mueble, raiz } = de(id)
    assert.deepEqual([...hojas(raiz)].sort((a, b) => a - b), mueble.piezas.map((_, i) => i))
    const revisa = (n: NodoArbol) => {
      assert.deepEqual([...n.piezas].sort((a, b) => a - b), [...hojas(n)].sort((a, b) => a - b), n.id)
      n.hijos.forEach(revisa)
    }
    revisa(raiz)
  })
}

test("un ropero: sin secciones, con estructura, repisas, puertas y fondo", () => {
  const { raiz } = de("ropero")
  assert.deepEqual(raiz.hijos.map((h) => h.nombre), ["Estructura", "Repisas", "Puertas y frentes", "Fondo y cubierta"])
  assert.ok(raiz.hijos.every((h) => h.tipo === "grupo"))
})

test("una cómoda: cada cajón es una rama con su frente y sus cinco piezas", () => {
  const { raiz } = de("comoda")
  const cajones = raiz.hijos.find((h) => h.id === "mueble/cajones")
  assert.ok(cajones)
  assert.equal(cajones.hijos[0].nombre, "Cajón 1")
  assert.equal(cajones.hijos[0].tipo, "cajon")
  assert.equal(cajones.hijos[0].piezas.length, 6)
  assert.equal(cajones.hijos[0].hijos[0].nombre, "Frente")
  assert.ok(!raiz.hijos.some((h) => h.id === "mueble/puertas"), "los frentes de cajón no se repiten en Puertas")
})

test("una cocina: una sección por módulo y la cubierta colgando del mueble", () => {
  const { raiz } = de("cocina-recta")
  const secciones = raiz.hijos.filter((h) => h.tipo === "seccion")
  assert.ok(secciones.length >= 3)
  assert.ok(secciones[0].nombre.includes("M1"))
  assert.ok(secciones[0].hijos.some((g) => g.nombre === "Estructura"))
  assert.equal(secciones[0].hijos[0].hijos[0].nombre, "Costado izquierdo", "la pieza ya no repite el nombre del módulo")
  const suelto = raiz.hijos.find((h) => h.id === "mueble/fondo")
  assert.ok(suelto && suelto.hijos[0].nombre === "Cubierta")
})

test("nodoDe, caminoA y abiertasDeInicio", () => {
  const { raiz } = de("comoda")
  assert.equal(nodoDe(raiz, "mueble/cajones")?.nombre, "Cajones")
  assert.equal(nodoDe(raiz, "no-existe"), null)
  assert.deepEqual(caminoA(raiz, 8), ["mueble", "mueble/cajones", "mueble/cajon:Cajón 1"])
  assert.deepEqual(abiertasDeInicio(raiz), ["mueble"], "mueble grande: sólo se abre la raíz")
  assert.ok(abiertasDeInicio(de("ropero").raiz).includes("mueble/repisas"), "mueble chico: grupos abiertos")
})
