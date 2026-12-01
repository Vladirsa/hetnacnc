// Prueba con: npx tsx --test src/lib/feeds/catalogo.test.ts
import assert from "node:assert/strict"
import { test } from "node:test"

import { categoriaGoogle } from "./catalogo"

test("categoría de Google sólo cuando es clara", () => {
  assert.equal(categoriaGoogle({ title: "Fresa plana end mill 6 mm", categories: [{ name: "Fresas y brocas" }] }), "Hardware > Tool Accessories")
  assert.equal(categoriaGoogle({ title: "Láser CO2 100 W", metadata: { maquina: { categoria: "laser-co2", ficha: {} } } }), "Business & Industrial > Manufacturing")
  assert.equal(categoriaGoogle({ title: "Impresora 3D Bambu", metadata: { maquina: { categoria: "impresoras-3d", ficha: {} } } }), "Electronics > Print, Copy, Scan & Fax > 3D Printers")
  assert.equal(categoriaGoogle({ title: "Tabla de pino grabada", categories: [{ name: "Regalos" }] }), null)
})
