import assert from "node:assert/strict"
import { test } from "node:test"
import { cajaDe, centro, documentoNuevo, documentoValido, mover, rectangulo, type Documento } from "./geometria"
import { agregarRestriccion, quitarRestriccion, resolverRestricciones } from "./restricciones"

const doc2 = (): Documento => {
  const a = rectangulo(0, 0, 100, 50)
  const b = rectangulo(200, 30, 40, 20)
  return { ...documentoNuevo(), formas: [a, b] }
}
const caja = (d: Documento, i: number) => cajaDe([d.formas[i]])!

test("igual ancho: la segunda toma el ancho de la primera y conserva su centro", () => {
  const d0 = doc2()
  const d = agregarRestriccion(d0, "igualAncho", [d0.formas[0].id, d0.formas[1].id])
  const b = caja(d, 1)
  assert.ok(Math.abs(b.x1 - b.x0 - 100) < 1e-6)
  assert.ok(Math.abs(b.y1 - b.y0 - 20) < 1e-6, "el alto no cambia")
  assert.ok(Math.abs(centro(b)[0] - 220) < 1e-6, "el centro en X se conserva")
})

test("la restricción sigue a la figura que manda cuando ésta cambia", () => {
  const d0 = doc2()
  let d = agregarRestriccion(d0, "centrar", [d0.formas[0].id, d0.formas[1].id])
  assert.ok(Math.abs(centro(caja(d, 1))[0] - 50) < 1e-6 && Math.abs(centro(caja(d, 1))[1] - 25) < 1e-6)
  // se mueve la primera 300 a la derecha: la segunda la sigue
  d = resolverRestricciones({ ...d, formas: [mover(d.formas[0], 300, 0), d.formas[1]] })
  assert.ok(Math.abs(centro(caja(d, 1))[0] - 350) < 1e-6)
})

test("alinear a la derecha y mismo tamaño", () => {
  const d0 = doc2()
  let d = agregarRestriccion(d0, "alinear", [d0.formas[0].id, d0.formas[1].id], "der")
  assert.ok(Math.abs(caja(d, 1).x1 - 100) < 1e-6)
  d = agregarRestriccion(d, "igualTamano", [d.formas[0].id, d.formas[1].id])
  const b = caja(d, 1)
  assert.ok(Math.abs(b.x1 - b.x0 - 100) < 1e-6 && Math.abs(b.y1 - b.y0 - 50) < 1e-6)
})

test("si se borra una figura, la restricción desaparece; si se contradicen, no se cuelga", () => {
  const d0 = doc2()
  const d = agregarRestriccion(d0, "centrar", [d0.formas[0].id, d0.formas[1].id])
  const sin = resolverRestricciones({ ...d, formas: [d.formas[0]] })
  assert.equal(sin.restricciones!.length, 0)
  // A centrada en B y B centrada en A, con A y B movidas: termina igual
  const x = doc2()
  let c = agregarRestriccion(x, "centrar", [x.formas[0].id, x.formas[1].id])
  c = agregarRestriccion(c, "centrar", [c.formas[1].id, c.formas[0].id])
  assert.ok(resolverRestricciones(c))
})

test("las restricciones sobreviven a guardar y abrir; quitar las suelta", () => {
  const d0 = doc2()
  let d = agregarRestriccion(d0, "alinear", [d0.formas[0].id, d0.formas[1].id], "arriba")
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.equal(v.restricciones!.length, 1)
  assert.equal(v.restricciones![0].modo, "arriba")
  d = quitarRestriccion(d, d.restricciones![0].id)
  assert.equal(d.restricciones!.length, 0)
  // un dato roto no entra
  const roto = documentoValido({ ...JSON.parse(JSON.stringify(d)), restricciones: [{ id: 1 }, { id: "x", tipo: "raro", a: [], b: [] }] })!
  assert.equal(roto.restricciones!.length, 0)
})
