// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/medidas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { desplazamiento, leerMedida } from "./medidas"

test("lee número, par y polar", () => {
  assert.deepEqual(leerMedida("50"), { tipo: "numero", valor: 50 })
  assert.deepEqual(leerMedida(" -12.5 mm"), { tipo: "numero", valor: -12.5 })
  assert.deepEqual(leerMedida("80,40"), { tipo: "par", a: 80, b: 40 })
  assert.deepEqual(leerMedida("@80x40"), { tipo: "par", a: 80, b: 40 })
  assert.deepEqual(leerMedida("100<45"), { tipo: "polar", distancia: 100, angulo: 45 })
  assert.equal(leerMedida("hola"), null)
  assert.equal(leerMedida(""), null)
})

test("desplazamiento: dirección del cursor, ejes y polar", () => {
  const a = desplazamiento({ tipo: "numero", valor: 10 }, [3, 4], false)!
  assert.ok(Math.abs(a[0] - 6) < 1e-9 && Math.abs(a[1] - 8) < 1e-9)
  assert.deepEqual(desplazamiento({ tipo: "numero", valor: 10 }, [5, 2], true), [10, 0])
  assert.deepEqual(desplazamiento({ tipo: "numero", valor: -10 }, [1, 5], true), [0, -10])
  assert.equal(desplazamiento({ tipo: "numero", valor: 10 }, [0, 0], false), null)
  assert.deepEqual(desplazamiento({ tipo: "par", a: 7, b: -2 }, [0, 0], false), [7, -2])
  const p = desplazamiento({ tipo: "polar", distancia: 10, angulo: 90 }, [0, 0], false)!
  assert.ok(Math.abs(p[0]) < 1e-9 && Math.abs(p[1] - 10) < 1e-9)
})
