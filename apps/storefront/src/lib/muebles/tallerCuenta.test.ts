// Pruebas: `cd apps/storefront && bun test src/lib/muebles/tallerCuenta.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { decidirReglas, notaValida } from "./tallerCuenta"

const d = (cuenta: string | null, sinSubir: boolean, hayEnCuenta: boolean, cambiadasAqui: boolean) =>
  decidirReglas({ nota: { cuenta, ...(sinSubir ? { reglasSinSubir: true } : {}) }, cuenta: "ana", hayEnCuenta, cambiadasAqui })

test("la primera vez que entra, lo que ya tenía en el navegador se va a su cuenta", () => {
  assert.equal(d(null, false, false, true), "subir")
  assert.equal(d(null, false, false, false), "nada")
})
test("en un equipo nuevo bajan las de su cuenta", () => {
  assert.equal(d(null, false, true, false), "bajar")
  assert.equal(d(null, false, true, true), "bajar", "si las dos tienen, manda la cuenta")
  assert.equal(d("ana", false, true, true), "bajar", "se cambiaron en otro equipo")
})
test("lo que se cambió sin internet no se pierde al volver", () => {
  assert.equal(d("ana", true, true, true), "subir")
  assert.equal(d("ana", true, true, false), "subir", "también si las regresó a las de fábrica")
})
test("en una computadora compartida no se mezclan dos talleres", () => {
  assert.equal(d("beto", false, false, true), "fabrica")
  assert.equal(d("beto", true, false, true), "fabrica")
  assert.equal(d("beto", true, true, true), "bajar")
})
test("una nota dañada cuenta como navegador nuevo", () => {
  for (const x of [null, "hola", 5, {}, { cuenta: 3 }, { cuenta: "" }]) assert.deepEqual(notaValida(x), { cuenta: null })
})
