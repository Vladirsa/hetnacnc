import assert from "node:assert/strict"
import { test } from "node:test"

import { pedirTokenNuevo, tocaRenovar } from "./renovar-sesion"

const DIA = 86400
const ahora = 1_800_000_000
const token = (d: object) => `x.${Buffer.from(JSON.stringify(d)).toString("base64url")}.y`
const con = (edadDias: number, dura = 7) => token({ actor_id: "cus_1", iat: ahora - edadDias * DIA, exp: ahora + (dura - edadDias) * DIA })

test("renueva sólo la llave viva con más de un día", () => {
  assert.equal(tocaRenovar(con(0.5), ahora * 1000), false)
  assert.equal(tocaRenovar(con(2), ahora * 1000), true)
  assert.equal(tocaRenovar(con(8), ahora * 1000), false, "vencida: hay que entrar otra vez")
})

test("sin llave, rota o sin cliente: no se renueva", () => {
  for (const t of [undefined, null, "", "basura", token({ iat: ahora - 2 * DIA, exp: ahora + DIA })]) assert.equal(tocaRenovar(t, ahora * 1000), false)
})

test("si el API falla o rechaza, se queda la llave anterior", async () => {
  const original = globalThis.fetch
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify({ token: "nuevo" }))) as never
    assert.equal(await pedirTokenNuevo("a", "http://api"), "nuevo")
    globalThis.fetch = (async () => new Response("{}", { status: 401 })) as never
    assert.equal(await pedirTokenNuevo("a", "http://api"), null)
    globalThis.fetch = (async () => { throw new Error("caído") }) as never
    assert.equal(await pedirTokenNuevo("a", "http://api"), null)
    assert.equal(await pedirTokenNuevo("a", undefined), null)
  } finally {
    globalThis.fetch = original
  }
})
