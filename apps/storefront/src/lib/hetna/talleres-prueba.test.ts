import assert from "node:assert/strict"
import { test } from "node:test"

process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ||= "pk_prueba"
const sellers = [
  { id: "1", name: "Normal", handle: "normal", metadata: {} },
  { id: "2", name: "Demo", handle: "demo", metadata: { prueba: true } },
]
globalThis.fetch = (async () => new Response(JSON.stringify({ sellers, count: 2 }), { headers: { "content-type": "application/json" } })) as typeof fetch

// listarTalleres es de donde salen el directorio, el mapa, las búsquedas, las cifras y el sitemap
test("un taller de prueba no sale en el directorio ni tiene página pública; el normal sí", async () => {
  const { listarTalleres, tallerPorHandle } = await import("./talleres")
  const { getSellerByHandle } = await import("../data/seller")
  assert.deepEqual((await listarTalleres()).map((t) => t.handle), ["normal"])
  assert.equal(await tallerPorHandle("demo"), null)
  assert.equal((await tallerPorHandle("normal"))?.handle, "normal")
  assert.equal(await getSellerByHandle("demo"), null)
  assert.equal((await getSellerByHandle("normal"))?.handle, "normal")
})
