import { test } from "node:test"
import assert from "node:assert/strict"
import { memoConVigencia } from "./memo-vigencia"

test("usa la copia, la renueva por detrás y no guarda lo vacío", async () => {
  let t = 0
  let llamadas = 0
  let respuesta: number[] = [1]
  const m = memoConVigencia(async () => (llamadas++, respuesta), { fresco: 10, maximo: 100, guardarSi: (v) => v.length > 0 }, () => t)
  assert.deepEqual(await Promise.all([m("a"), m("a")]), [[1], [1]])
  assert.equal(llamadas, 1, "una sola consulta aunque lleguen dos visitas")
  t = 5
  await m("a")
  assert.equal(llamadas, 1, "fresca: no consulta")
  t = 50
  respuesta = [2]
  assert.deepEqual(await m("a"), [1], "vieja: entrega la copia sin esperar")
  await new Promise((r) => setImmediate(r))
  assert.equal(llamadas, 2)
  t = 55
  assert.deepEqual(await m("a"), [2], "ya renovada")
  respuesta = []
  t = 500
  assert.deepEqual(await m("a"), [], "vacío: se entrega pero no se guarda")
  respuesta = [3]
  assert.deepEqual(await m("a"), [3])
})

test("si falla, se queda la copia anterior", async () => {
  let t = 0
  let falla = false
  const m = memoConVigencia(async () => {
    if (falla) throw new Error("x")
    return "ok"
  }, { fresco: 10, maximo: 100 }, () => t)
  await m("a")
  falla = true
  t = 50
  assert.equal(await m("a"), "ok")
  await new Promise((r) => setImmediate(r))
  assert.equal(await m("a"), "ok")
})
