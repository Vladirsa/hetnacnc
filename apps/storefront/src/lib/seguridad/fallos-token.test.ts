import { test } from "node:test"
import assert from "node:assert/strict"
import { TOPE_FALLOS, VENTANA_MS, anotarFallo, ipBloqueada, reiniciarFallos, tokenLigaWhatsapp } from "./fallos-token"

test("bloquea una IP tras el tope de fallos y la suelta al pasar la ventana", () => {
  reiniciarFallos()
  const t = 1_000_000
  for (let i = 0; i < TOPE_FALLOS - 1; i++) anotarFallo("1.1.1.1", t)
  assert.equal(ipBloqueada("1.1.1.1", t), false)
  anotarFallo("1.1.1.1", t)
  assert.equal(ipBloqueada("1.1.1.1", t), true)
  assert.equal(ipBloqueada("2.2.2.2", t), false)
  assert.equal(ipBloqueada("1.1.1.1", t + VENTANA_MS + 1), false)
})

test("sin IP no se bloquea", () => {
  reiniciarFallos()
  for (let i = 0; i < TOPE_FALLOS + 5; i++) anotarFallo("", 0)
  assert.equal(ipBloqueada("", 0), false)
})

test("token de WhatsApp: el propio manda si es largo; si no, el de redes", () => {
  const largo = "a".repeat(32)
  assert.deepEqual(tokenLigaWhatsapp({ WA_WEBHOOK_TOKEN: largo, N8N_REDES_TOKEN: "viejo" }), { token: largo, propio: true })
  assert.deepEqual(tokenLigaWhatsapp({ WA_WEBHOOK_TOKEN: "corto", N8N_REDES_TOKEN: "viejo" }), { token: "viejo", propio: false })
  assert.deepEqual(tokenLigaWhatsapp({ N8N_REDES_TOKEN: ' "viejo" ' }), { token: "viejo", propio: false })
})
