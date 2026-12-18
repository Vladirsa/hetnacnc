// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/cotas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { acotarCaja, geometriaCota, separacionPor } from "./cotas"
import { documentoNuevo, documentoValido } from "./geometria"

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`)

test("cota horizontal: longitud, línea separada y texto centrado", () => {
  const g = geometriaCota({ id: "c", a: [0, 0], b: [100, 0], d: 15 })!
  cerca(g.longitud, 100)
  cerca(g.linea[0][1], 15)
  cerca(g.linea[1][0], 100)
  cerca(g.texto[0], 50)
  cerca(g.texto[1], 15)
  cerca(g.angulo, 0)
  // las extensiones pasan un poco la línea de cota
  cerca(g.extension[0][1][1], 17)
})

test("el texto de una cota que va hacia la izquierda se mantiene legible", () => {
  const g = geometriaCota({ id: "c", a: [100, 0], b: [0, 0], d: 5 })!
  cerca(g.angulo, 0)
  const v = geometriaCota({ id: "c", a: [0, 0], b: [0, 50], d: 5 })!
  cerca(v.angulo, 90)
  const w = geometriaCota({ id: "c", a: [0, 50], b: [0, 0], d: 5 })!
  cerca(w.angulo, 90)
  assert.equal(geometriaCota({ id: "c", a: [1, 1], b: [1, 1], d: 3 }), null)
})

test("separacionPor devuelve de qué lado y a qué distancia pasó el clic", () => {
  cerca(separacionPor([0, 0], [100, 0], [40, 12]), 12)
  cerca(separacionPor([0, 0], [100, 0], [40, -7]), -7)
})

test("acotar una caja da ancho y alto", () => {
  const cs = acotarCaja({ x0: 10, y0: 20, x1: 110, y1: 70 })
  assert.equal(cs.length, 2)
  cerca(geometriaCota(cs[0])!.longitud, 100)
  cerca(geometriaCota(cs[1])!.longitud, 50)
})

test("el documento conserva cotas y guías válidas y descarta las rotas", () => {
  const d = { ...documentoNuevo(), cotas: [{ id: "a", a: [0, 0], b: [5, 5], d: 2 }, { id: "x", a: "mal", b: [1, 1], d: 1 }], guias: [{ id: "g", eje: "x", pos: 30 }, { id: "h", eje: "z", pos: 3 }] }
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.equal(v.cotas!.length, 1)
  assert.equal(v.guias!.length, 1)
})
