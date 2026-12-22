// Pruebas: `cd apps/storefront && bun test src/lib/muebles/catalogo.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { CATALOGO, filtrar, filtroPara } from "./catalogo"
import { DISENOS } from "./disenos"
import { CATEGORIAS, PLANTILLAS } from "./estudio"

test("no se pierde ningún mueble: los de blanco más los ya armados, cada uno una vez", () => {
  assert.equal(CATALOGO.length, PLANTILLAS.length + DISENOS.length)
  assert.equal(new Set(CATALOGO.map((x) => x.clave)).size, CATALOGO.length)
  assert.equal(CATEGORIAS.reduce((t, c) => t + filtrar({ lugar: c.id, tipo: null }).length, 0), CATALOGO.length)
  for (const p of PLANTILLAS) {
    const l = filtrar({ lugar: p.categoria, tipo: p.id })
    assert.ok(l[0].blanco && l[0].id === p.id && l.slice(1).every((x) => !x.blanco && x.plantilla === p.id), p.id)
  }
})

test("se busca en todo sin importar la pestaña, con o sin acentos y en el otro idioma", () => {
  const f = { lugar: "taller" as const, tipo: null }
  assert.ok(filtrar({ ...f, texto: "closet" }).some((x) => x.id === "closet" && x.blanco))
  assert.deepEqual(filtrar({ ...f, texto: "CLÓSET" }), filtrar({ ...f, texto: "closet" }))
  const nogal = filtrar({ ...f, texto: "nogal ropero" })
  assert.ok(nogal.length > 0 && nogal.every((x) => x.plantilla === "ropero"))
  assert.ok(filtrar({ ...f, texto: "wardrobe" }, (s) => (s === "Ropero" ? "Wardrobe" : s)).every((x) => x.plantilla === "ropero"))
  assert.deepEqual(filtrar({ ...f, texto: "xyz" }), [])
})

test("al abrir un mueble la pestaña lo sigue sólo si con el filtro de ahora no se vería", () => {
  const todos = { lugar: null, tipo: null }, recamara = { lugar: "recamara" as const, tipo: null }
  assert.equal(filtroPara(todos, "comoda"), todos)
  assert.equal(filtroPara(recamara, "comoda"), recamara)
  assert.deepEqual(filtroPara({ ...recamara, tipo: "ropero" }, "comoda"), { ...recamara, tipo: "comoda" })
  assert.deepEqual(filtroPara(recamara, "librero"), { lugar: "sala", tipo: "librero" })
})
