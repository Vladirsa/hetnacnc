// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/cotas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { acotarCaja, anclaEnPunto, circuloDeForma, cotaCerca, geometriaCota, resolverCota, separacionDeCota, separacionPor } from "./cotas"
import { type Cota, circulo, documentoNuevo, documentoValido, escalar, linea, mover, rectangulo } from "./geometria"

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`)

test("cota horizontal: longitud, línea separada y texto centrado", () => {
  const g = geometriaCota({ id: "c", a: [0, 0], b: [100, 0], d: 15 })!
  cerca(g.longitud, 100)
  cerca(g.linea[0][1], 15)
  cerca(g.linea[1][0], 100)
  cerca(g.texto[0], 50)
  cerca(g.texto[1], 15)
  cerca(g.angulo, 0)
  // las extensiones pasan un poco la línea de cota
  cerca(g.extension[0][1][1], 17)
})

test("el texto de una cota que va hacia la izquierda se mantiene legible", () => {
  const g = geometriaCota({ id: "c", a: [100, 0], b: [0, 0], d: 5 })!
  cerca(g.angulo, 0)
  const v = geometriaCota({ id: "c", a: [0, 0], b: [0, 50], d: 5 })!
  cerca(v.angulo, 90)
  const w = geometriaCota({ id: "c", a: [0, 50], b: [0, 0], d: 5 })!
  cerca(w.angulo, 90)
  assert.equal(geometriaCota({ id: "c", a: [1, 1], b: [1, 1], d: 3 }), null)
})

test("separacionPor devuelve de qué lado y a qué distancia pasó el clic", () => {
  cerca(separacionPor([0, 0], [100, 0], [40, 12]), 12)
  cerca(separacionPor([0, 0], [100, 0], [40, -7]), -7)
})

test("acotar una caja da ancho y alto", () => {
  const cs = acotarCaja({ x0: 10, y0: 20, x1: 110, y1: 70 })
  assert.equal(cs.length, 2)
  cerca(geometriaCota(cs[0])!.longitud, 100)
  cerca(geometriaCota(cs[1])!.longitud, 50)
})

test("el documento conserva cotas y guías válidas y descarta las rotas", () => {
  const d = { ...documentoNuevo(), cotas: [{ id: "a", a: [0, 0], b: [5, 5], d: 2 }, { id: "x", a: "mal", b: [1, 1], d: 1 }], guias: [{ id: "g", eje: "x", pos: 30 }, { id: "h", eje: "z", pos: 3 }] }
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.equal(v.cotas!.length, 1)
  assert.equal(v.guias!.length, 1)
})


test("cota pegada a nodos: sigue a la pieza cuando se mueve", () => {
  const r = rectangulo(0, 0, 10, 10, 0, "corte")
  const a = anclaEnPunto([r], [0, 0])
  const b = anclaEnPunto([r], [10, 0])
  assert.ok(a && b)
  const cota = { id: "c1", a: [0, 0] as [number, number], b: [10, 0] as [number, number], d: -5, ra: a, rb: b }
  const movida = mover(r, 30, 7)
  const res = resolverCota(cota, [movida])
  assert.deepEqual(res.a, [30, 7])
  assert.deepEqual(res.b, [40, 7])
})

test("cota de la caja de lo elegido: sigue cuando se escala", () => {
  const r = rectangulo(0, 0, 10, 10, 0, "corte")
  const [ancho] = acotarCaja({ x0: 0, y0: 0, x1: 10, y1: 10 }, 10, [r.id])
  const grande = escalar(r, 2, 2, [0, 0])
  const res = resolverCota(ancho, [grande])
  assert.deepEqual(res.b, [20, 0])
})

test("cota: si la forma ya no existe se queda donde estaba; un punto suelto no se pega", () => {
  const r = rectangulo(0, 0, 10, 10, 0, "corte")
  const cota = { id: "c", a: [0, 0] as [number, number], b: [10, 0] as [number, number], d: 5, ra: anclaEnPunto([r], [0, 0]), rb: anclaEnPunto([r], [10, 0]) }
  assert.deepEqual(resolverCota(cota, []).a, [0, 0])
  assert.equal(anclaEnPunto([r], [3, 3]), undefined)
})

test("cota: las anclas sobreviven a guardar y abrir; las dañadas se descartan", () => {
  const d = { ...documentoNuevo(), cotas: [{ id: "x", a: [0, 0], b: [1, 0], d: 2, ra: { f: "f1", n: 0 }, rb: { f: 5 } }] }
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.deepEqual(v.cotas![0].ra, { f: "f1", n: 0 })
  assert.equal(v.cotas![0].rb, undefined)
})


test("cota de radio y de diámetro", () => {
  const r = geometriaCota({ id: "r", a: [0, 0], b: [10, 0], d: 0, tipo: "radio" })!
  cerca(r.longitud, 10)
  assert.equal(r.prefijo, "R ")
  const d = geometriaCota({ id: "d", a: [0, 0], b: [10, 0], d: 0, tipo: "diametro" })!
  cerca(d.longitud, 20)
  assert.deepEqual(d.linea[0], [-10, 0])
})

test("cota de ángulo: 90° entre dos lados y arco a la distancia pedida", () => {
  const g = geometriaCota({ id: "a", a: [10, 0], b: [0, 10], v: [0, 0], d: 6, tipo: "angulo" })!
  cerca(g.longitud, 90)
  assert.equal(g.unidad, "°")
  assert.ok(g.arco && g.arco.every((p) => Math.abs(Math.hypot(p[0], p[1]) - 6) < 1e-9))
  const g2 = geometriaCota({ id: "a", a: [10, 0], b: [10, 0.0000001], v: [0, 0], d: 6, tipo: "angulo" })
  assert.equal(g2, null)
})

test("círculo de una forma: acepta círculos y rechaza rectángulos", () => {
  const c = circuloDeForma(circulo(5, 5, 12))!
  assert.ok(c && Math.abs(c.r - 12) < 0.05 && Math.abs(c.c[0] - 5) < 0.05)
  assert.equal(circuloDeForma(linea([[0, 0], [10, 0], [10, 10], [0, 10]], true)), null)
})

test("cota especial: tipo y vértice sobreviven a guardar", () => {
  const d = { ...documentoNuevo(), cotas: [{ id: "x", a: [1, 0], b: [0, 1], d: 5, tipo: "angulo", v: [0, 0] }, { id: "y", a: [0, 0], b: [1, 0], d: 0, tipo: "raro", v: [1] }] }
  const v = documentoValido(JSON.parse(JSON.stringify(d)))!
  assert.equal(v.cotas![0].tipo, "angulo")
  assert.deepEqual(v.cotas![0].v, [0, 0])
  assert.equal(v.cotas![1].tipo, undefined)
  assert.equal(v.cotas![1].v, undefined)
})

test("cota horizontal: mide solo X aunque los puntos estén a distinta altura", () => {
  const d = separacionDeCota("horizontal", [0, 0], [100, 40], [50, -10])
  assert.equal(d, -10)
  const g = geometriaCota({ id: "h", a: [0, 0], b: [100, 40], d, tipo: "horizontal" })!
  assert.equal(g.longitud, 100)
  assert.equal(g.angulo, 0)
  assert.deepEqual(g.linea, [[0, -10], [100, -10]])
  // la extensión del segundo punto baja desde el punto real hasta la línea de cota
  assert.deepEqual(g.extension[1][0], [100, 40])
})

test("cota vertical: mide solo Y y la línea de cota queda donde se tocó", () => {
  const d = separacionDeCota("vertical", [0, 0], [30, 80], [-10, 40])
  const g = geometriaCota({ id: "v", a: [0, 0], b: [30, 80], d, tipo: "vertical" })!
  assert.equal(g.longitud, 80)
  assert.equal(g.angulo, 90)
  assert.deepEqual(g.linea, [[-10, 0], [-10, 80]])
  assert.deepEqual(g.texto, [-10, 40])
})

test("una cota horizontal que va hacia la izquierda también mide positivo", () => {
  const g = geometriaCota({ id: "h", a: [100, 0], b: [0, 0], d: 5, tipo: "horizontal" })!
  assert.equal(g.longitud, 100)
  assert.ok(g.angulo >= -90 && g.angulo <= 90)
})

test("las cotas horizontal y vertical sobreviven a guardar y cargar", () => {
  const doc = documentoNuevo()
  doc.cotas = [{ id: "a", a: [0, 0], b: [10, 5], d: 3, tipo: "horizontal" }, { id: "b", a: [0, 0], b: [10, 5], d: 3, tipo: "vertical" }]
  const otra = documentoValido(JSON.parse(JSON.stringify(doc)))
  assert.deepEqual(otra?.cotas?.map((c) => c.tipo), ["horizontal", "vertical"])
})

test("cotaCerca elige la cota más cercana y nada si está lejos", () => {
  const cotas: Cota[] = [
    { id: "a", a: [0, 0], b: [100, 0], d: -10 },
    { id: "b", a: [0, 50], b: [100, 50], d: -10 },
  ]
  assert.equal(cotaCerca(cotas, [], [50, -10.5], 2)?.id, "a")
  assert.equal(cotaCerca(cotas, [], [50, 39.5], 2)?.id, "b")
  assert.equal(cotaCerca(cotas, [], [50, 20], 2), null)
  assert.equal(cotaCerca(cotas, [], [0, -5], 2)?.id, "a") // la línea de extensión también cuenta
})
