// Pruebas: `npx tsx --test src/lib/hetna/mesa-3d.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { CAMAS, camaAuto, medidasDe, medir, ponerEnCama } from "./mesa-3d"

test("elige la cama más chica donde cabe (también girada)", () => {
  assert.equal(camaAuto({ x: 30, y: 20, z: 5 }).id, "180")
  assert.equal(camaAuto({ x: 230, y: 100, z: 40 }).id, "256")
  assert.equal(camaAuto({ x: 500, y: 300, z: 10 }).id, "laser")
  assert.equal(camaAuto({ x: 5000, y: 10, z: 10 }).id, "cnc")
})

test("la pieza queda centrada y apoyada en Z = 0", () => {
  const tris = [-10, -5, 3, 10, -5, 3, 0, 5, 8]
  const cama = CAMAS.find((c) => c.id === "220")!
  const c = medir(ponerEnCama(tris, cama))
  assert.deepEqual(medidasDe(c), { x: 20, y: 10, z: 5 })
  assert.equal((c.x0 + c.x1) / 2, 110)
  assert.equal((c.y0 + c.y1) / 2, 110)
  assert.equal(c.z0, 0)
})
