import { test } from "node:test"
import assert from "node:assert/strict"
import { enRejilla, pasoRejilla, textoMedida, verticeCercano } from "./medir-2d"

test("la rejilla se hace más fina al acercar", () => {
  assert.deepEqual(pasoRejilla(1), { fino: 10, grueso: 50 })
  assert.deepEqual(pasoRejilla(10), { fino: 1, grueso: 5 })
  assert.deepEqual(pasoRejilla(0.1), { fino: 100, grueso: 500 })
  const { fino, grueso } = pasoRejilla(3.3)
  assert.ok(fino * 3.3 >= 8 && grueso * 3.3 >= 40 && grueso > fino)
})

test("se pega al vértice más cercano dentro del radio", () => {
  const pts: [number, number][] = [[0, 0], [10, 0], [10, 10]]
  assert.deepEqual(verticeCercano(pts, 9, 1, 3), [10, 0])
  assert.equal(verticeCercano(pts, 5, 5, 3), null)
})

test("redondea a la rejilla y escribe la medida", () => {
  assert.deepEqual(enRejilla(12.4, 7.6, 5), [10, 10])
  assert.deepEqual(enRejilla(12.4, 7.6, 5, 1, 1), [11, 6])
  assert.equal(textoMedida(123.456), "123.5 mm")
  assert.equal(textoMedida(1081.665), "1081.7 mm")
})
