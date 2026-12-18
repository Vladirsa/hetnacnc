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

import { circulo } from "./geometria"
import { circuloDeForma, resolverCota } from "./cotas"

test("cota de radio y de diámetro: siguen al círculo y mandan sobre su tamaño", () => {
  const c = circulo(50, 50, 10)
  const d0 = documentoNuevo()
  const radio = { id: "r", a: [50, 50] as [number, number], b: [60, 50] as [number, number], d: 0, tipo: "radio" as const, rf: c.id }
  const diam = { id: "d", a: [50, 50] as [number, number], b: [60, 50] as [number, number], d: 0, tipo: "diametro" as const, rf: c.id }
  let d: Documento = { ...d0, formas: [c], cotas: [radio, diam] }
  assert.ok(Math.abs(longitudCota(d, radio) - 10) < 0.05)
  assert.ok(Math.abs(longitudCota(d, diam) - 20) < 0.1)
  d = fijarLongitudCota(d, "d", 50) // diámetro 50 → radio 25
  const ci = circuloDeForma(d.formas[0])!
  assert.ok(Math.abs(ci.r - 25) < 0.1 && Math.abs(ci.c[0] - 50) < 0.1, "el círculo creció alrededor de su centro")
  // si el círculo se mueve, la cota lo sigue
  const movido: Documento = { ...d, formas: [{ ...d.formas[0], nodos: d.formas[0].nodos.map((n) => ({ ...n, p: [n.p[0] + 100, n.p[1]] as [number, number], ...(n.a ? { a: [n.a[0] + 100, n.a[1]] as [number, number] } : {}), ...(n.b ? { b: [n.b[0] + 100, n.b[1]] as [number, number] } : {}) })) }] }
  assert.ok(Math.abs(resolverCota(radio, movido.formas).a[0] - 150) < 0.1)
  // un parámetro puede mandar sobre radio y diámetro juntos
  let e: Documento = { ...d0, formas: [circulo(0, 0, 10)], cotas: [{ ...radio, a: [0, 0], b: [10, 0], rf: undefined }] }
  e = { ...e, cotas: [{ ...radio, id: "rr", a: [0, 0], b: [10, 0], rf: e.formas[0].id }] }
  e = ligarParametro(e, "rr", "radio")
  e = aplicarParametro(e, "radio", 15)
  assert.ok(Math.abs(circuloDeForma(e.formas[0])!.r - 15) < 0.1)
})
