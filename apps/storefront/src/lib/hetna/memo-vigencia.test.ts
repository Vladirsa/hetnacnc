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

test("con respaldo: el API atorado, caído o vacío entrega la copia vieja; sin él, espera", async () => {
  let t = 0
  let que: "bien" | "atorado" | "falla" | "vacio" = "bien"
  const m = memoConVigencia(
    async () => {
      if (que === "atorado") return new Promise<string>(() => {})
      if (que === "falla") throw new Error("x")
      return que === "vacio" ? "" : `ok${t}`
    },
    { fresco: 10, maximo: 100, respaldo: 1000, guardarSi: (v) => v !== "" },
    () => t
  )
  assert.equal(await m("a"), "ok0")
  t = 500
  for (que of ["falla", "vacio"] as const) assert.equal(await m("a"), "ok0", que)
  que = "bien"
  assert.equal(await m("a"), "ok500", "si contesta, entrega lo nuevo")
  t = 1200
  que = "atorado"
  const inicio = Date.now()
  assert.equal(await m("a"), "ok500")
  assert.ok(Date.now() - inicio < 2500)
  t = 5000
  assert.equal(await Promise.race([m("a"), new Promise((r) => setTimeout(() => r("esperando"), 50))]), "esperando", "más vieja que el respaldo no se usa")
})
