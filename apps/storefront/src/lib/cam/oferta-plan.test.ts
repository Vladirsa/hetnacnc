import test from "node:test"
import assert from "node:assert/strict"
import { PRECIO_PLAN } from "@/lib/hetna/app-taller"
import { ofertaDePlan } from "./oferta-plan"

test("cada plan de pago tiene su oferta con el precio de la página de planes", () => {
  for (const clave of ["taller", "pro", "industrial"]) {
    const o = ofertaDePlan(clave)!
    assert.equal(o.precio, PRECIO_PLAN[clave])
    assert.match(o.precio, /^\$[\d,]+$/)
    assert.equal(o.nota, "al mes")
    assert.ok(o.incluye.length > 20)
  }
  assert.equal(ofertaDePlan("Taller")!.nombre, "Taller")
  assert.match(ofertaDePlan("industrial")!.incluye, /4 y 5 ejes/)
})
test("sin plan conocido (o el gratis) no hay oferta", () => {
  for (const x of [undefined, null, "", "gratis", "platino"]) assert.equal(ofertaDePlan(x), null)
})
