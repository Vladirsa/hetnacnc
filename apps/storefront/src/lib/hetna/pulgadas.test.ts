import { test } from "node:test"
import assert from "node:assert/strict"
import { medidaMm, pulgadasAMm } from "./pulgadas"

test("pulgadas a mm", () => {
  assert.equal(pulgadasAMm('1/4"'), 6.35)
  assert.equal(pulgadasAMm("1/8 in"), 3.18)
  assert.equal(pulgadasAMm("0.25in"), 6.35)
  assert.equal(pulgadasAMm('1-1/2"'), 38.1)
  assert.equal(pulgadasAMm("6"), null)
  assert.equal(medidaMm("6.35"), 6.35)
  assert.equal(medidaMm("abc"), null)
})
