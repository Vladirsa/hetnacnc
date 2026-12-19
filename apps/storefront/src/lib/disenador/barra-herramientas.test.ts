import test from "node:test"
import assert from "node:assert/strict"
import { gruposVisibles, revisarGrupos, type GrupoBarra } from "./barra-herramientas"

const G: GrupoBarra[] = [
  { nombre: "Editar", color: "#60A5FA", ids: ["seleccionar", "nodos"] },
  { nombre: "Dibujar", color: "#34D399", ids: ["linea", "rect"] },
  { nombre: "Texto y medidas", color: "#C084FC", ids: ["texto"] },
]

test("filtro 'todas' muestra los tres grupos", () => {
  assert.equal(gruposVisibles(G, "todas").length, 3)
})
test("un filtro muestra solo su grupo", () => {
  const v = gruposVisibles(G, "Dibujar")
  assert.equal(v.length, 1)
  assert.deepEqual(v[0].ids, ["linea", "rect"])
})
test("un filtro que no existe no deja la barra vacía", () => {
  assert.equal(gruposVisibles(G, "Inventado").length, 3)
})
test("revisarGrupos detecta faltantes y repetidas", () => {
  const r = revisarGrupos(G, ["seleccionar", "nodos", "linea", "rect", "texto", "arco"])
  assert.deepEqual(r.faltan, ["arco"])
  assert.deepEqual(r.repetidas, [])
  const r2 = revisarGrupos([...G, { nombre: "X", color: "#000", ids: ["rect"] }], ["rect"])
  assert.deepEqual(r2.repetidas, ["rect"])
})
