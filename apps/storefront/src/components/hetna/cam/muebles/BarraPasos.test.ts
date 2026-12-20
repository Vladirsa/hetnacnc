// Pruebas: `cd apps/storefront && bun test src/components/hetna/cam/muebles/BarraPasos.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PASOS_MUEBLE, espacioDePaso, pasoDeEspacio } from "./BarraPasos"

test("son cuatro pasos, en el orden del taller", () => {
  assert.deepEqual(PASOS_MUEBLE.map((p) => `${p.n} ${p.nombre}`), ["1 Diseño", "2 Herrajes", "3 Despiece y hojas", "4 Corte y cotizar"])
})

test("al entrar a un paso se ve lo que le toca", () => {
  assert.equal(espacioDePaso(1, "hojas"), "diseno")
  assert.equal(espacioDePaso(2, "despiece"), "diseno")
  assert.equal(espacioDePaso(3, "diseno"), "despiece", "al paso 3 se llega a la lista de corte")
  assert.equal(espacioDePaso(3, "hojas"), "hojas", "si ya estaban las hojas, se quedan")
  assert.equal(espacioDePaso(4, "diseno"), "hojas")
})

test("cuando algo abre un espacio (Revisor, árbol, una pieza), la barra queda en un paso que lo muestra", () => {
  assert.equal(pasoDeEspacio("diseno", 2), 2, "en Herrajes se sigue viendo el 3D")
  assert.equal(pasoDeEspacio("diseno", 3), 1)
  assert.equal(pasoDeEspacio("diseno", 4), 1)
  assert.equal(pasoDeEspacio("despiece", 1), 3)
  assert.equal(pasoDeEspacio("despiece", 4), 3)
  assert.equal(pasoDeEspacio("hojas", 1), 3)
  assert.equal(pasoDeEspacio("hojas", 4), 4, "en Corte y cotizar las hojas siguen a la vista")
  // ida y vuelta: el espacio de un paso siempre se muestra en ese paso
  for (const n of [1, 2, 3, 4] as const) for (const e of ["diseno", "despiece", "hojas"] as const) assert.equal(pasoDeEspacio(espacioDePaso(n, e), n), n, `paso ${n} desde ${e}`)
})
