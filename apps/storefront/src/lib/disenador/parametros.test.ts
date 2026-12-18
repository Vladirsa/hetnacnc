import assert from "node:assert/strict"
import { test } from "node:test"
import { acotarCaja } from "./cotas"
import { cajaDe, documentoNuevo, documentoValido, rectangulo, type Documento } from "./geometria"
import { aplicarParametro, fijarLongitudCota, ligarParametro, longitudCota, quitarParametro } from "./parametros"

const base = (): Documento => {
  const a = rectangulo(0, 0, 100, 50)
  const b = rectangulo(200, 0, 40, 40)
  const d = documentoNuevo()
  return { ...d, formas: [a, b], cotas: [...acotarCaja(cajaDe([a])!, 10, [a.id]), ...acotarCaja(cajaDe([b])!, 10, [b.id])] }
}
const ancho = (d: Documento, i: number) => d.cotas![i]

test("fijar la longitud de una cota estira la figura y deja fijo el extremo A", () => {
  const d = base()
  const r = fijarLongitudCota(d, d.cotas![0].id, 150)
  const caja = cajaDe([r.formas[0]])!
  assert.ok(Math.abs(caja.x0) < 1e-9 && Math.abs(caja.x1 - 150) < 1e-9)
  assert.ok(Math.abs(caja.y1 - caja.y0 - 50) < 1e-9, "el alto no cambia")
  assert.ok(Math.abs(longitudCota(r, ancho(r, 0)) - 150) < 1e-9, "la cota sigue a la figura")
})

test("un parámetro manda sobre varias cotas a la vez", () => {
  let d = base()
  d = ligarParametro(d, d.cotas![0].id, "ancho") // 100 de la pieza 1
  assert.equal(d.parametros!.ancho, 100)
  d = ligarParametro(d, d.cotas![2].id, "ancho") // la pieza 2 mide 40: toma 100
  assert.ok(Math.abs(longitudCota(d, d.cotas![2]) - 100) < 1e-9)
  d = aplicarParametro(d, "ancho", 80)
  assert.ok(Math.abs(longitudCota(d, d.cotas![0]) - 80) < 1e-9)
  assert.ok(Math.abs(longitudCota(d, d.cotas![2]) - 80) < 1e-9)
  const alto = longitudCota(d, d.cotas![1])
  assert.ok(Math.abs(alto - 50) < 1e-9, "las cotas de alto no se tocan")
})

test("cota entre dos figuras distintas: mueve la del extremo B", () => {
  const a = rectangulo(0, 0, 10, 10)
  const b = rectangulo(30, 0, 10, 10)
  const d0 = documentoNuevo()
  const d: Documento = { ...d0, formas: [a, b], cotas: [{ id: "c", a: [10, 5], b: [30, 5], d: 0, ra: { f: a.id, n: 1 }, rb: { f: b.id, n: 0 } }] }
  const r = fijarLongitudCota(d, "c", 50)
  assert.equal(cajaDe([r.formas[0]])!.x0, 0)
  assert.ok(Math.abs(cajaDe([r.formas[1]])!.x0 - 60) < 1e-9)
})

test("sin pegar a figuras no se puede mandar; quitar el parámetro suelta las cotas", () => {
  const d = { ...base(), cotas: [{ id: "x", a: [0, 0] as [number, number], b: [10, 0] as [number, number], d: 0 }] }
  assert.equal(fijarLongitudCota(d, "x", 20), d)
  const b0 = base()
  let e = ligarParametro(b0, b0.cotas![0].id, "ancho")
  assert.equal(e.cotas![0].par, "ancho")
  e = quitarParametro(e, "ancho")
  assert.equal(e.parametros!.ancho, undefined)
  assert.ok(e.cotas!.every((c) => !c.par))
})

test("los parámetros y las ligas sobreviven a guardar y abrir", () => {
  const b0 = base()
  let d = ligarParametro(b0, b0.cotas![0].id, "ancho")
  d = { ...d, parametros: { ...d.parametros, malo: -3 } }
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.equal(v.parametros!.ancho, 100)
  assert.equal(v.parametros!.malo, undefined)
  assert.equal(v.cotas![0].par, "ancho")
})
