// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/herramientas.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { cajaDe, circulo, largo, linea, rectangulo } from "./geometria"
import { BIBLIOTECA, cortarPorLimite, formasDeVector, fraccionar, imanEn, recortar, reparar } from "./herramientas"

const cerca = (a: number, b: number, t = 0.1) => assert.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`)

test("fraccionar: un rectángulo da 4 líneas", () => {
  const r = fraccionar(rectangulo(0, 0, 10, 20))
  assert.equal(r.length, 4)
  assert.ok(r.every((f) => !f.cerrada && f.nodos.length === 2))
})

test("recortar: el pedazo entre cruces se quita", () => {
  const h = linea([[0, 0], [100, 0]])
  const v1 = linea([[30, -10], [30, 10]]), v2 = linea([[70, -10], [70, 10]])
  const r = recortar(h, [h, v1, v2], [50, 0])!
  assert.equal(r.length, 2)
  cerca(largo(r[0]) + largo(r[1]), 60)
  // una punta: de 0 a 30 se quita
  const p = recortar(h, [h, v1, v2], [10, 0])!
  assert.equal(p.length, 1)
  cerca(largo(p[0]), 70)
  // círculo cortado por una línea: queda el arco del otro lado
  const c = circulo(0, 0, 10)
  const ac = recortar(c, [linea([[-20, 0], [20, 0]])], [0, 10])!
  assert.equal(ac.length, 1)
  cerca(cajaDe(ac)!.y1, 0, 0.2)
  assert.equal(recortar(h, [h], [50, 0]), null)
})

test("cortar por el límite: queda lo de adentro", () => {
  const lim = rectangulo(0, 0, 50, 50)
  const r = cortarPorLimite([linea([[-20, 25], [80, 25]]), circulo(200, 200, 5), lim], lim)
  assert.equal(r.length, 1)
  cerca(largo(r[0]), 50)
})

test("reparar: quita repetidos y une", () => {
  const a = linea([[0, 0], [10, 0]]), b = linea([[10, 0.05], [10, 10]]), c = linea([[10, 10], [0, 0.04]])
  const r = reparar([a, b, c, { ...a, id: "x" }], 0.1)
  assert.equal(r.quitados, 1)
  assert.equal(r.despues, 0)
  assert.equal(r.formas.filter((f) => f.cerrada).length, 1)
})

test("imagen a vectores: curvas en px a mm con Y hacia arriba", () => {
  const v = { ancho: 100, alto: 50, avisos: [], capas: [{ color: "#000", nombre: "c", curvas: [{ inicio: [0, 0] as [number, number], hueco: false, tramos: [{ p: [100, 0] as [number, number] }, { p: [100, 50] as [number, number] }, { p: [0, 0] as [number, number] }] }] }] }
  const f = formasDeVector(v, 200)
  assert.equal(f.length, 1)
  assert.deepEqual(cajaDe(f), { x0: 0, y0: 0, x1: 200, y1: 100 })
})

test("biblioteca e imanes", () => {
  for (const b of BIBLIOTECA) assert.ok(b.crear().nodos.length >= 3, b.id)
  const r = rectangulo(0, 0, 100, 50)
  assert.equal(imanEn([1, 1], [r], new Set(["fin"]), 3)?.tipo, "fin")
  assert.equal(imanEn([50, 1], [r], new Set(["medio"]), 3)?.tipo, "medio")
  assert.equal(imanEn([51, 24], [r], new Set(["centro"]), 3)?.tipo, "centro")
  const x = imanEn([50.5, 0.5], [linea([[0, 0], [100, 0]]), linea([[50, -10], [50, 10]])], new Set(["interseccion"]), 3)!
  assert.equal(x.tipo, "interseccion")
  cerca(x.p[0], 50, 0.01)
})

test("imanes Perp y Tan desde el punto anterior", async () => {
  const { imanEn } = await import("./herramientas")
  // línea horizontal y=0 de 0 a 100; desde (40, 50) la perpendicular cae en (40, 0)
  const l = linea([[0, 0], [100, 0]])
  const perp = imanEn([42, 2], [l], new Set(["perpendicular"]), 5, [40, 50])
  assert.ok(perp && perp.tipo === "perpendicular" && Math.abs(perp.p[0] - 40) < 1e-6 && Math.abs(perp.p[1]) < 1e-6)
  // círculo r=10 en el origen; desde (0, -50) las tangentes tocan cerca de (±9.8, -2)
  const c = circulo(0, 0, 10)
  const tan = imanEn([9.5, -2.5], [c], new Set(["tangente"]), 3, [0, -50])
  assert.ok(tan && tan.tipo === "tangente")
  const d = Math.hypot(tan.p[0], tan.p[1])
  assert.ok(Math.abs(d - 10) < 0.3)
  const dx = tan.p[0], dy = tan.p[1] + 50
  // el radio y la recta tangente son perpendiculares
  assert.ok(Math.abs(tan.p[0] * dx + tan.p[1] * dy) / (d * Math.hypot(dx, dy)) < 0.05)
})
