// Pruebas: `npx tsx --test src/lib/hetna/mesa-3d.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { camaAuto, medidasDe, medir } from "./mesa-3d"

test("elige la cama más chica donde cabe (también girada)", () => {
  assert.equal(camaAuto({ x: 30, y: 20, z: 5 }).id, "180")
  assert.equal(camaAuto({ x: 230, y: 100, z: 40 }).id, "256")
  assert.equal(camaAuto({ x: 500, y: 300, z: 10 }).id, "laser")
  assert.equal(camaAuto({ x: 5000, y: 10, z: 10 }).id, "cnc")
})

test("acepta la cama donde cabe girada antes que una más grande", () => {
  // 390 × 590 cabe en el láser (600 × 400) sólo girada: mejor eso que la CNC
  assert.equal(camaAuto({ x: 390, y: 590, z: 10 }).id, "laser")
})

test("mide la caja de la malla", () => {
  assert.deepEqual(medidasDe(medir([-10, -5, 3, 10, -5, 3, 0, 5, 8])), { x: 20, y: 10, z: 5 })
})
