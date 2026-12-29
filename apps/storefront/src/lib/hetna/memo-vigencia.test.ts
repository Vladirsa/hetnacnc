import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { memoEnDisco } from "./memo-disco"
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

test("con copia en disco: al arrancar entrega la anterior sin esperar y la renueva por detrás", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "memo-"))
  try {
    let t = 1_000
    let version = 1
    let suelta = () => {}
    const arranca = (lento = false) =>
      memoConVigencia(async () => (lento && (await new Promise<void>((r) => (suelta = r))), { v: version }), { fresco: 10, maximo: 100, disco: memoEnDisco<{ v: number }>("prueba", dir) }, () => t)
    await arranca()("mx|es")
    for (let i = 0; i < 50 && !(await readdir(dir)).includes("prueba-mx-es.json"); i++) await new Promise((r) => setTimeout(r, 10))
    assert.deepEqual(await readdir(dir), ["prueba-mx-es.json"])

    // «Reinicio»: memoria vacía y el API no contesta
    version = 2
    t = 1_050
    const m = arranca(true)
    assert.deepEqual(await Promise.all([m("mx|es"), m("mx|es")]), [{ v: 1 }, { v: 1 }])
    suelta()
    await new Promise((r) => setImmediate(r))
    assert.deepEqual(await m("mx|es"), { v: 2 })

    // Demasiado vieja, dañada o con llave rara: se consulta como siempre
    t = 9_000
    version = 3
    assert.deepEqual(await arranca()("mx|es"), { v: 3 })
    await writeFile(path.join(dir, "prueba-us-en.json"), "{a medias")
    assert.deepEqual(await arranca()("us|en"), { v: 3 })
    assert.deepEqual(await arranca()("../x"), { v: 3 })
    await new Promise((r) => setTimeout(r, 50))
    assert.deepEqual((await readdir(dir)).sort(), ["prueba-mx-es.json", "prueba-us-en.json"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
