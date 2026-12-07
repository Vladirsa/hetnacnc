import assert from "node:assert/strict"
import { test } from "node:test"

import { cabePlano, camaPara, camasDe } from "./cama-elegida"
import { CAMAS } from "./mesa-3d"

const propia = { id: "propia", nombre: "Tu máquina", x: 220, y: 220, z: 250 }

test("automática: la cama más chica donde cabe", () => {
  assert.equal(camaPara({ id: "auto", propia: null }, { x: 100, y: 100, z: 50 }).cama.id, "180")
})

test("la propia va primero y se usa cuando está elegida", () => {
  const e = { id: "propia", propia }
  assert.equal(camasDe(e)[0].id, "propia")
  assert.equal(camasDe(e).length, CAMAS.length + 1)
  const r = camaPara(e, { x: 300, y: 50, z: 10 })
  assert.equal(r.cama.x, 220)
  assert.equal(r.auto.id, "350")
})

test("una cama elegida que ya no existe vuelve a la automática", () => {
  assert.equal(camaPara({ id: "propia", propia: null }, { x: 10, y: 10, z: 10 }).cama.id, "180")
})

test("dibujo plano: cabe derecho o girado", () => {
  const laser = CAMAS.find((c) => c.id === "laser")!
  assert.ok(cabePlano(laser, 590, 390))
  assert.ok(cabePlano(laser, 390, 590))
  assert.ok(!cabePlano(laser, 610, 100))
})
