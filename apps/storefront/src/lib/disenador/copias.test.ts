// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/copias.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { copiasEnCurva, dividirConVector, espiral, inclinar } from "./copias"
import { areaPts, aplanar, cajaDe, centro, circulo, excluir, linea, rectangulo } from "./geometria"

const cerca = (a: number, b: number, t = 1e-6) => assert.ok(Math.abs(a - b) <= t, `${a} ≉ ${b}`)
const area = (fs: ReturnType<typeof rectangulo>[]) => fs.reduce((s, f) => s + Math.abs(areaPts(aplanar(f))), 0)

test("copias en una línea recta: repartidas parejo con los extremos incluidos", () => {
  const cuadro = rectangulo(-1, -1, 2, 2)
  const cs = copiasEnCurva([cuadro], linea([[0, 0], [100, 0]]), { n: 5, girar: false, escalaFin: 1 })
  assert.equal(cs.length, 5)
  const xs = cs.map((f) => centro(cajaDe([f])!)[0])
  xs.forEach((x, i) => cerca(x, 25 * i, 1e-3))
})

test("copias giran con la curva y la escala cambia poco a poco", () => {
  const cuadro = rectangulo(-5, -1, 10, 2)
  const cs = copiasEnCurva([cuadro], linea([[0, 0], [100, 0], [100, 100]]), { n: 3, girar: true, escalaFin: 2 })
  const ultima = cajaDe([cs[2]])!
  // la última va en la esquina de arriba, vertical (giró 90°) y al doble de tamaño
  cerca(ultima.x1 - ultima.x0, 4, 1e-3)
  cerca(ultima.y1 - ultima.y0, 20, 1e-3)
  const primera = cajaDe([cs[0]])!
  cerca(primera.x1 - primera.x0, 10, 1e-3)
})

test("excluir deja un hueco donde se traslapan", () => {
  const a = rectangulo(0, 0, 10, 10)
  const b = rectangulo(5, 5, 10, 10)
  const r = excluir([a, b])
  cerca(area(r), 100 + 100 - 2 * 25, 0.01)
})

test("dividir con un vector parte la forma en dos", () => {
  const caja = rectangulo(0, 0, 100, 50)
  const corte = linea([[40, -10], [40, 60]])
  const partes = dividirConVector([caja], corte)
  assert.equal(partes.length, 2)
  cerca(area(partes), 5000, 1)
  assert.deepEqual(dividirConVector([caja], linea([[200, 0], [200, 50]])), [])
})

test("espiral: empieza y termina en los radios pedidos", () => {
  const e = espiral([0, 0], 2, 20, 3)
  cerca(Math.hypot(...e.nodos[0].p), 2, 1e-6)
  cerca(Math.hypot(...e.nodos[e.nodos.length - 1].p), 20, 1e-6)
  assert.equal(e.cerrada, false)
})

test("inclinar sesga sin cambiar el alto y conserva el área", () => {
  const r = rectangulo(0, 0, 10, 20)
  const i = inclinar(r, 45, "x", [0, 0])
  const c = cajaDe([i])!
  cerca(c.y1 - c.y0, 20, 1e-6)
  cerca(c.x1 - c.x0, 30, 1e-6)
  cerca(Math.abs(areaPts(aplanar(i))), 200, 1e-6)
  void circulo
})

import { ajustarACurva, rectanguloPor3 } from "./copias"

test("rectángulo por 3 puntos: lado, ancho y de qué lado", () => {
  const r = rectanguloPor3([0, 0], [10, 0], [3, 4])!
  const c = cajaDe([r])!
  cerca(c.x1 - c.x0, 10)
  cerca(c.y1 - c.y0, 4)
  cerca(Math.abs(areaPts(aplanar(r))), 40)
  const r2 = rectanguloPor3([0, 0], [10, 10], [0, 10])!
  cerca(Math.abs(areaPts(aplanar(r2))), 10 * Math.SQRT2 * (10 / Math.SQRT2))
  assert.equal(rectanguloPor3([1, 1], [1, 1], [5, 5]), null)
})

test("ajustar a curva: sobre una recta se queda igual, sobre una curva en L dobla", () => {
  const barra = rectangulo(0, 0, 20, 2)
  const [recta] = ajustarACurva([barra], linea([[0, 0], [100, 0]]))
  const c = cajaDe([recta])!
  cerca(c.x1 - c.x0, 20, 1e-6)
  cerca(c.y1 - c.y0, 2, 1e-6)
  // en una curva que sube en vertical la barra queda parada
  const [vertical] = ajustarACurva([barra], linea([[0, 0], [0, 100]]))
  const v = cajaDe([vertical])!
  cerca(v.y1 - v.y0, 20, 1e-6)
  cerca(v.x1 - v.x0, 2, 1e-6)
  // más larga que la curva: sigue en línea recta
  const [larga] = ajustarACurva([rectangulo(0, 0, 200, 2)], linea([[0, 0], [100, 0]]))
  cerca(cajaDe([larga])!.x1, 200, 1e-6)
})
