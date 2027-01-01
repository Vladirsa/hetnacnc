import { test } from "node:test"
import assert from "node:assert/strict"
import { contarCuerpos, leerStl } from "./archivo-cad"

/** Cubo cerrado de lado l con la esquina en (x, y, 0): 12 triángulos */
function cubo(x: number, y: number, l: number): number[] {
  const v = (i: number, j: number, k: number) => [x + i * l, y + j * l, k * l]
  const caras = [
    [v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(0, 1, 0), v(0, 1, 1), v(0, 0, 1)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ]
  return caras.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d])
}

const malla = (...cubos: number[][]) => {
  const t = new Float64Array(cubos.flat())
  return { t, n: t.length / 9 }
}

test("cuenta las piezas sueltas de una malla", () => {
  const una = malla(cubo(0, 0, 10))
  assert.equal(contarCuerpos(una.t, una.n), 1)
  const tres = malla(cubo(0, 0, 10), cubo(30, 0, 10), cubo(60, 0, 10))
  assert.equal(contarCuerpos(tres.t, tres.n), 3)
  // Dos cubos que se tocan en una esquina cuentan como una pieza
  const pegados = malla(cubo(0, 0, 10), cubo(10, 10, 10))
  assert.equal(contarCuerpos(pegados.t, pegados.n), 1)
})

test("un STL con 3 piezas avisa y trae la altura", () => {
  const tris = [cubo(0, 0, 10), cubo(30, 0, 10), cubo(60, 0, 10)].flat()
  let txt = "solid prueba\n"
  for (let k = 0; k < tris.length; k += 9) {
    txt += " facet normal 0 0 0\n  outer loop\n"
    for (let j = 0; j < 9; j += 3) txt += `   vertex ${tris[k + j]} ${tris[k + j + 1]} ${tris[k + j + 2]}\n`
    txt += "  endloop\n endfacet\n"
  }
  txt += "endsolid prueba\n"
  const g = leerStl(new TextEncoder().encode(txt).buffer as ArrayBuffer)
  assert.equal(g.cuerpos, 3)
  assert.equal(g.largo, 70)
  assert.equal(g.alto, 10)
  assert.match(g.avisos[0], /trae 3 piezas separadas/)
})
