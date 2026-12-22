// Pruebas: `cd apps/storefront && bun test src/lib/muebles/retazosCuenta.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import type { RetazoGuardado } from "./retazos"
import { anotar, juntarRetazos, notaRetazosValida, subido, type NotaRetazos } from "./retazosCuenta"

const r = (id: string): RetazoGuardado => ({ id, material: "MDF 18 mm", largo: 900, ancho: 400, origen: "Ropero", fecha: "2026-12-21" })
const l = (s: string) => s.split("").map(r)
const v = (x: RetazoGuardado[]) => x.map((q) => q.id).join("")
const nota = (cuenta: string | null, agregar = "", quitar = ""): NotaRetazos => ({ cuenta, agregar: agregar.split("").filter(Boolean), quitar: quitar.split("").filter(Boolean) })
const j = (n: NotaRetazos, aqui: string, alla: string) => {
  const x = juntarRetazos({ nota: n, cuenta: "ana", aqui: l(aqui), alla: l(alla) })
  return [v(x.lista), v(x.agregar), x.quitar.join("")]
}

test("la primera vez que entra, los de este navegador se suman a los de la cuenta", () => {
  assert.deepEqual(j(nota(null), "ab", ""), ["ab", "ab", ""])
  assert.deepEqual(j(nota(null), "ab", "bc"), ["abc", "a", ""])
  assert.deepEqual(j(nota(null), "", "bc"), ["bc", "", ""])
})
test("un retazo que ya usaron en otro equipo no revive", () => {
  assert.deepEqual(j(nota("ana"), "abc", "ac"), ["ac", "", ""])
})
test("lo que se hizo sin conexión se sube al volver", () => {
  assert.deepEqual(j(nota("ana", "d", "a"), "dbc", "abc"), ["dbc", "d", "a"])
  // y si en el otro equipo ya lo habían quitado, no hay nada que mandar
  assert.deepEqual(j(nota("ana", "", "a"), "bc", "bc"), ["bc", "", ""])
})
test("en una computadora compartida no se mezclan dos talleres", () => {
  assert.deepEqual(j(nota("beto", "x", "a"), "xy", "ab"), ["ab", "", ""])
  assert.deepEqual(j(nota("beto"), "xy", ""), ["", "", ""])
})
test("anotar: agregar y luego quitar antes de subir", () => {
  let n = anotar(nota("ana"), l("a"), l("ba"))
  assert.deepEqual([n.agregar, n.quitar], [["b"], []])
  n = anotar(n, l("ba"), l("a"))
  assert.deepEqual([n.agregar, n.quitar], [[], ["b"]])
  assert.deepEqual(anotar(nota(null), l("a"), l("ba")), nota(null), "sin cuenta no se anota")
})
test("lo que se movió mientras se subía sigue pendiente", () => {
  assert.deepEqual(subido(nota("ana", "ab", "cd"), "ana", ["a"], ["c"]), nota("ana", "b", "d"))
})
test("una nota dañada cuenta como navegador nuevo", () => {
  for (const x of [null, 3, "x", { cuenta: 1, agregar: "a", quitar: [1, ""] }]) assert.deepEqual(notaRetazosValida(x), nota(null))
})
