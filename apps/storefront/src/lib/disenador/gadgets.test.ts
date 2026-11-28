// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/gadgets.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { GADGETS, valoresIniciales } from "./gadgets"

test("cada gadget (menos el de texto, que necesita fuente) deja trazos con sus valores iniciales", () => {
  for (const g of GADGETS) {
    if (g.fuente) continue
    const r = g.generar(valoresIniciales(g))
    assert.ok(r.trazos.length > 0, `${g.id}: ${r.avisos.join(" ")}`)
    assert.ok(r.trazos.every((t) => t.pts.length >= 2 && t.pts.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]))), g.id)
  }
})

test("matriz de barrenos: columnas × filas", () => {
  const g = GADGETS.find((x) => x.id === "barrenos")!
  assert.equal(g.generar({ ...valoresIniciales(g), columnas: 3, filas: 4 }).trazos.length, 12)
})
