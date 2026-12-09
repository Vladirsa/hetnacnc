import { test } from "node:test"
import assert from "node:assert/strict"
import { listaServicios, schemaPerfil } from "../perfil-directorio"

test("parte servicios separados por comas y quita repetidos", () => {
  assert.deepEqual(listaServicios("corte láser, grabado en MDF; Corte láser • señalética"), ["Corte láser", "Grabado en MDF", "Señalética"])
})

test("un solo texto largo no se parte (se muestra el párrafo)", () => {
  assert.deepEqual(listaServicios("Maquinados CNC de precisión para la industria automotriz"), [])
  assert.deepEqual(listaServicios(""), [])
})

test("S.A. de C.V. no se rompe", () => {
  assert.deepEqual(listaServicios("Maquinados S.A. de C.V."), [])
})

test("schema sin teléfono ni calificación, con ciudad y migas", () => {
  const [n, b] = schemaPerfil({ empresa: "MAQMA", ciudad: "Celaya", estado: "Guanajuato", servicios: "Maquinados CNC" }, "maqma-mx", { href: "/talleres/en/guanajuato", texto: "Talleres CNC en Guanajuato" }) as any[]
  assert.equal(n["@type"], "LocalBusiness")
  assert.equal(n.address.addressLocality, "Celaya")
  assert.equal(n.telephone, undefined)
  assert.equal(n.aggregateRating, undefined)
  assert.equal(b.itemListElement[1].item, "https://hetnacnc.com/mx/talleres/en/guanajuato")
  assert.equal(b.itemListElement[2].item, "https://hetnacnc.com/mx/talleres/directorio/maqma-mx")
})

test("sin lugar no inventa dirección", () => {
  const [n] = schemaPerfil({ empresa: "X" }, "x", null) as any[]
  assert.equal(n.address, undefined)
})
