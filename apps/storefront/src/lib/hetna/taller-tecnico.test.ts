import { test } from "node:test"
import assert from "node:assert/strict"
import { leerFichaTecnica, tieneFicha } from "./taller-tecnico"

test("vacía", () => {
  const f = leerFichaTecnica(undefined)
  assert.equal(tieneFicha(f), false)
  assert.deepEqual(f.formatos, [])
})

test("filtra lo que no está en las listas y acota números", () => {
  const f = leerFichaTecnica({ tolerancia: " ±0.05 mm ", formatos: ["DXF", "EXE", 3], turnos: 9, lote_min: "10", volumenes: ["prototipo", "x"], software: ["Fusion 360"], urgentes: true })
  assert.equal(f.tolerancia, "±0.05 mm")
  assert.deepEqual(f.formatos, ["DXF"])
  assert.equal(f.turnos, 3)
  assert.equal(f.lote_min, 10)
  assert.deepEqual(f.volumenes, ["prototipo"])
  assert.equal(f.urgentes, true)
  assert.equal(tieneFicha(f), true)
})
