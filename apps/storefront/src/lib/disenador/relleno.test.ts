import assert from "node:assert/strict"
import { test } from "node:test"
import { areaPts, aplanar, circulo, linea, rectangulo, celdaEn, celdasDe, regionesDe } from "./geometria"

test("dos líneas que se cruzan dentro de un cuadrado hacen 4 regiones", () => {
  const cuadro = rectangulo(0, 0, 20, 20, 0, "corte")
  const h = linea([[0, 10], [20, 10]], false, "corte")
  const v = linea([[10, 0], [10, 20]], false, "corte")
  const c = celdasDe([cuadro, h, v])
  assert.equal(c.length, 4)
  for (const r of c) assert.ok(Math.abs(areaPts(r[0]) - 100) < 1, `área ${areaPts(r[0])}`)
})

test("clic en una región devuelve solo esa región", () => {
  const cuadro = rectangulo(0, 0, 20, 20, 0, "corte")
  const h = linea([[0, 10], [20, 10]], false, "corte")
  const f = celdaEn([cuadro, h], [5, 5], "guia")
  assert.equal(f.length, 1)
  assert.ok(Math.abs(areaPts(aplanar(f[0])) - 200) < 1)
  assert.equal(celdaEn([cuadro, h], [50, 50], "guia").length, 0, "afuera no hay región")
})

test("un círculo dentro de un cuadrado: la región del cuadrado tiene hueco", () => {
  const cuadro = rectangulo(0, 0, 40, 40, 0, "corte")
  const c = circulo(20, 20, 5, "corte")
  const f = celdaEn([cuadro, c], [3, 3], "guia")
  assert.equal(f.length, 2, "borde + hueco")
  const dentro = celdaEn([cuadro, c], [20, 20], "guia")
  assert.equal(dentro.length, 1)
  assert.ok(Math.abs(areaPts(aplanar(dentro[0])) - Math.PI * 25) < 2)
})

test("dos círculos que se traslapan hacen 3 regiones", () => {
  const r = regionesDe([circulo(0, 0, 10, "corte"), circulo(10, 0, 10, "corte")], "corte")
  assert.equal(r.length, 3)
})
