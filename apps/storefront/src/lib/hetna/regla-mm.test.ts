// Pruebas: `npx tsx --test src/lib/hetna/regla-mm.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { cadaNumero, marcas, pasoRegla } from "./regla-mm"

test("paso redondo según el largo", () => {
  assert.equal(pasoRegla(220), 20)
  assert.equal(pasoRegla(40), 5)
  assert.equal(pasoRegla(2440), 200)
  assert.equal(pasoRegla(0), 1)
})

test("marcas desde 0 sin pasarse", () => {
  assert.deepEqual(marcas(50, 10), [0, 10, 20, 30, 40, 50])
  assert.deepEqual(marcas(47, 10), [0, 10, 20, 30, 40])
})

test("números sin encimarse", () => {
  assert.equal(cadaNumero(10), 1)
  assert.equal(cadaNumero(23), 2)
  assert.equal(cadaNumero(60), 5)
})
