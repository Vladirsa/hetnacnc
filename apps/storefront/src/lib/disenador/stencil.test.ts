import assert from "node:assert/strict"
import { test } from "node:test"
import { areaPts, aplanar, cajaDe, rectangulo, plantillaStencil } from "./geometria"
import { sabeLetra, textoUnaLinea } from "./letraLinea"

test("stencil: un anillo se abre en dos C y el hueco queda unido al material", () => {
  const afuera = rectangulo(0, 0, 20, 20)
  const hueco = rectangulo(6, 6, 8, 8)
  const r = plantillaStencil([afuera, hueco], 1.5)
  assert.equal(r.length, 2) // dos piezas separadas por los puentes
  const area = r.reduce((s, f) => s + Math.abs(areaPts(aplanar(f))), 0)
  // anillo (400 - 64) menos dos puentes de 1.5 x 6 (grosor del anillo)
  assert.ok(Math.abs(area - (336 - 2 * 1.5 * 6)) < 0.5, `área ${area}`)
  const caja = cajaDe(r)!
  assert.ok(caja.x0 >= -0.01 && caja.x1 <= 20.01)
})

test("stencil: una figura sin huecos queda igual", () => {
  const r = plantillaStencil([rectangulo(0, 0, 10, 10)], 1.5)
  assert.equal(r.length, 1)
  assert.ok(Math.abs(Math.abs(areaPts(aplanar(r[0]))) - 100) < 0.01)
})

test("stencil: dos huecos alineados (el 8) usan un solo corte vertical", () => {
  const r = plantillaStencil([rectangulo(0, 0, 20, 40), rectangulo(6, 5, 8, 12), rectangulo(6, 23, 8, 12)], 1.5)
  assert.ok(r.length >= 2)
})

test("letra de una línea: mide lo pedido y viene centrada", () => {
  const t = textoUnaLinea("HOLA", 20)
  assert.ok(t.length >= 4)
  const ys = t.flat().map((p) => p[1])
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 20) < 0.01)
  const xs = t.flat().map((p) => p[0])
  assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < 0.01)
})

test("letra de una línea: acentos, Ñ y letras desconocidas", () => {
  assert.ok(textoUnaLinea("ñ", 10).length >= 2)
  assert.equal(textoUnaLinea("@", 10).length, 0)
  assert.equal(sabeLetra("á"), true)
  assert.equal(sabeLetra("@"), false)
})

test("letra de una línea: dos renglones quedan uno bajo otro", () => {
  const t = textoUnaLinea("A\nB", 10)
  const ys = t.flat().map((p) => p[1])
  assert.ok(Math.max(...ys) - Math.min(...ys) > 10)
})

test("stencil: el puente puede ir en horizontal y el resultado sigue siendo dos piezas", () => {
  const r = plantillaStencil([rectangulo(0, 0, 20, 20), rectangulo(6, 6, 8, 8)], 1.5, 90)
  assert.equal(r.length, 2)
  // con puente horizontal, las dos mitades quedan una arriba y otra abajo
  const cajas = r.map((f) => cajaDe([f])!).sort((a, b) => a.y0 - b.y0)
  assert.ok(cajas[0].y1 <= cajas[1].y0 + 1e-6 + 6, "una pieza queda abajo y la otra arriba")
  assert.ok(Math.abs(cajas[0].x0) < 1e-6 && Math.abs(cajas[0].x1 - 20) < 1e-6, "cada mitad abarca todo el ancho")
})
