import assert from "node:assert/strict"
import { test } from "node:test"
import { cajaDe, centro, rectangulo } from "./geometria"
import { aplicarCopiaAlBloque, colocarEnlazado, copiaDeSeleccion, copiasDe } from "./bloquesEnlazados"

const maestro = () => [rectangulo(-10, -5, 20, 10)]
const ok = () => true

test("colocar: cada copia es un grupo enlazado y queda centrada donde se pide", () => {
  const a = colocarEnlazado(maestro(), "B1", [100, 50], ok, "corte")
  const b = colocarEnlazado(maestro(), "B1", [300, 50], ok, "corte")
  assert.ok(a[0].grupo && b[0].grupo && a[0].grupo !== b[0].grupo)
  assert.equal(a[0].inst?.b, "B1")
  const c = centro(cajaDe(a)!)
  assert.ok(Math.abs(c[0] - 100) < 1e-6 && Math.abs(c[1] - 50) < 1e-6)
  assert.equal(copiasDe([...a, ...b], "B1").size, 2)
})

test("una selección es copia enlazada sólo si es toda de un mismo grupo", () => {
  const a = colocarEnlazado([rectangulo(-5, -5, 4, 4), rectangulo(1, 1, 4, 4)], "B1", [0, 0], ok, "corte")
  assert.deepEqual(copiaDeSeleccion(a, a), { bloque: "B1", grupo: a[0].grupo })
  assert.equal(copiaDeSeleccion(a, [a[0], rectangulo(0, 0, 1, 1)]), null)
})

test("aplicar: las otras copias toman la forma nueva y conservan su lugar", () => {
  const a = colocarEnlazado(maestro(), "B1", [100, 50], ok, "corte")
  const b = colocarEnlazado(maestro(), "B1", [300, 80], ok, "corte")
  // editas la copia A: la haces más ancha (30 en vez de 20)
  const editada = colocarEnlazado([rectangulo(-15, -5, 30, 10)], "B1", [100, 50], ok, "corte").map((f) => ({ ...f, grupo: a[0].grupo }))
  const r = aplicarCopiaAlBloque([...editada, ...b], a[0].grupo!)!
  assert.equal(r.otras, 1)
  const copiaB = [...copiasDe(r.formas, "B1").values()].find((fs) => fs[0].grupo === b[0].grupo)!
  const caja = cajaDe(copiaB)!
  assert.ok(Math.abs(caja.x1 - caja.x0 - 30) < 1e-6, "la copia B ahora mide 30")
  const cb = centro(caja)
  assert.ok(Math.abs(cb[0] - 300) < 1e-6 && Math.abs(cb[1] - 80) < 1e-6, "B se queda en su lugar")
  // el bloque nuevo queda centrado en el origen y sin enlace
  const cm = centro(cajaDe(r.maestro)!)
  assert.ok(Math.abs(cm[0]) < 1e-6 && Math.abs(cm[1]) < 1e-6)
  assert.equal(r.maestro[0].inst, undefined)
  // no se duplican ni se pierden formas
  assert.equal(r.formas.length, 2)
})

test("aplicar sin otras copias sólo actualiza el bloque", () => {
  const a = colocarEnlazado(maestro(), "B1", [10, 10], ok, "corte")
  const r = aplicarCopiaAlBloque(a, a[0].grupo!)!
  assert.equal(r.otras, 0)
  assert.equal(r.formas.length, 1)
})
