// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/agregar-en-serie.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { agregarEnSerie, avisoDeSerie } from "./agregar-en-serie"

test("una pieza que falla no detiene a las demás, y se dice cuál faltó", async () => {
  const orden: string[] = []
  const r = await agregarEnSerie(["Ana", "Falla", "Leo"], async (n) => {
    orden.push(n)
    if (n === "Falla") throw new Error("Revisa el nombre")
    return n.length
  })
  assert.deepEqual(orden, ["Ana", "Falla", "Leo"]) // una tras otra, en orden
  assert.deepEqual(r.bien, ["Ana", "Leo"])
  assert.deepEqual(r.fallaron, ["Falla"])
  assert.equal(r.error, "Revisa el nombre")
  assert.equal(r.ultimo, 3)
  assert.deepEqual(avisoDeSerie(["Ana", "Falla", "Leo"], r.fallaron, r.error), { ok: false, titulo: "2 de 3 agregados", detalle: "No entraron: Falla. Revisa el nombre" })
  assert.deepEqual(avisoDeSerie(["Ana", "Leo"], []), { ok: true, titulo: "2 piezas agregadas", detalle: "Ana, Leo" })
})
