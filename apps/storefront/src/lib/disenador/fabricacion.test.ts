// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/disenador/fabricacion.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { CAPAS_BASE, type Forma, aplanar, areaPts, cajaDe, circulo, linea, rectangulo } from "./geometria"
import { chaflan, esquinasDePerro, esquinasDificiles, extender, ranura, revisarDiseno } from "./fabricacion"

const cerca = (a: number, b: number, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`)
const hoja = { ancho: 600, alto: 400, espesor: 18 }

test("ranura: caja y área de un estadio", () => {
  const f = ranura([10, 10], [50, 10], 8, "cajeado")!
  const c = cajaDe([f])!
  cerca(c.x1 - c.x0, 48, 0.1)
  cerca(c.y1 - c.y0, 8, 0.1)
  cerca(Math.abs(areaPts(aplanar(f))), Math.PI * 16 + 40 * 8, 0.3)
  assert.equal(f.capa, "cajeado")
  // en diagonal también
  const g = ranura([0, 0], [30, 40], 10)!
  cerca(Math.abs(areaPts(aplanar(g))), Math.PI * 25 + 50 * 10, 0.5)
  assert.equal(ranura([0, 0], [10, 0], 0), null)
})

test("ranura de largo cero es un círculo", () => {
  const f = ranura([5, 5], [5, 5], 6)!
  cerca(Math.abs(areaPts(aplanar(f))), Math.PI * 9, 0.3) // el círculo son 4 curvas: error de 0.6 %
})

test("chaflán corta una esquina recta", () => {
  const r = rectangulo(0, 0, 40, 20)
  const g = chaflan(r, 1, 5)!
  assert.equal(g.nodos.length, r.nodos.length + 1)
  const a = Math.abs(areaPts(aplanar(g)))
  cerca(a, 40 * 20 - (5 * 5) / 2, 0.1)
  // una esquina con curva no se toca
  assert.equal(chaflan(circulo(0, 0, 10), 0, 2), null)
})

test("extender llega hasta el vector que cruza", () => {
  const f = linea([[0, 0], [10, 0]], false)
  const pared = linea([[30, -20], [30, 20]], false)
  const g = extender(f, "fin", [f, pared])!
  assert.deepEqual(g.nodos[1].p.map((v) => Math.round(v * 1000) / 1000), [30, 0])
  const h = extender(f, "inicio", [f, pared])
  assert.equal(h, null) // hacia el otro lado no hay nada
})

test("esquina de perro en un hueco agranda la caja con círculos en las esquinas", () => {
  const f = rectangulo(0, 0, 20, 10)
  assert.equal(esquinasDificiles(f, "hueco").length, 4)
  assert.equal(esquinasDificiles(f, "pieza").length, 0)
  const sol = esquinasDePerro(f, 3, "hueco")
  assert.equal(sol.length, 1)
  const c = cajaDe(sol)!
  cerca(c.x1 - c.x0, 26, 0.1)
  cerca(c.y1 - c.y0, 16, 0.1)
})

test("esquina de perro en una pieza en L quita material en la esquina entrante", () => {
  const L: Forma = linea([[0, 0], [40, 0], [40, 10], [10, 10], [10, 40], [0, 40]], true)
  assert.equal(esquinasDificiles(L, "pieza").length, 1)
  const antes = Math.abs(areaPts(aplanar(L)))
  const sol = esquinasDePerro(L, 2, "pieza")
  const despues = sol.reduce((s, x) => s + Math.abs(areaPts(aplanar(x))), 0)
  assert.ok(despues < antes - 2, `${despues} vs ${antes}`)
})

test("revisor: hueco angosto, esquinas, barreno chico, fuera de hoja y repetidos", () => {
  const capas = CAPAS_BASE
  const ranuraAngosta = rectangulo(10, 10, 40, 4); ranuraAngosta.capa = "cajeado"
  const bolsa = rectangulo(100, 100, 40, 40); bolsa.capa = "cajeado"
  const barreno = circulo(300, 200, 2); barreno.capa = "barrenos"
  const afuera = rectangulo(590, 0, 30, 30)
  const a = rectangulo(200, 20, 10, 10)
  const b = rectangulo(200, 20, 10, 10)
  const av = revisarDiseno([ranuraAngosta, bolsa, barreno, afuera, a, b], capas, hoja, 6)
  const ids = av.map((x) => x.id).sort()
  assert.deepEqual(ids, ["barrenos", "esquinas", "fuera", "nocabe", "repetidos"].sort())
  const esq = av.find((x) => x.id === "esquinas")!
  assert.equal(esq.datos.n, 4)
  assert.equal(esq.arreglo, "perro")
  // una fresa chica no se queja del hueco ni del barreno
  const av2 = revisarDiseno([ranuraAngosta, bolsa, barreno], capas, hoja, 2)
  assert.deepEqual(av2.map((x) => x.id), ["esquinas"])
})

test("revisor: agujero dentro de una pieza de Corte cuenta como hueco", () => {
  const pieza = rectangulo(50, 50, 100, 100)
  const agujero = rectangulo(60, 60, 4, 4)
  const av = revisarDiseno([pieza, agujero], CAPAS_BASE, hoja, 6)
  assert.ok(av.some((x) => x.id === "nocabe"))
})

test("una capa propia con operación Cajeado se revisa y se manda al CAM como Cajeado", async () => {
  const { aDibujo } = await import("./geometria")
  const capas = [...CAPAS_BASE, { id: "bolsas", nombre: "Bolsas", color: "#a855f7", visible: true, maquinar: true, operacion: "cajeado" as const }]
  const angosta = rectangulo(10, 10, 40, 4)
  angosta.capa = "bolsas"
  const av = revisarDiseno([angosta], capas, hoja, 6)
  assert.ok(av.some((x) => x.id === "nocabe"))
  const dib = aDibujo({ formas: [angosta], capas })
  assert.equal(dib.trazos[0].capa, "cajeado")
  // una capa Guía no se manda
  const conGuia = capas.map((c) => (c.id === "bolsas" ? { ...c, operacion: "guia" as const, maquinar: false } : c))
  assert.equal(aDibujo({ formas: [angosta], capas: conGuia }).trazos.length, 0)
})

test("revisor: pared delgada entre un hueco y el borde de la pieza", () => {
  const capas = CAPAS_BASE
  const pieza = rectangulo(0, 0, 100, 100, 0, "corte")
  const cerca = rectangulo(1, 40, 10, 10, 0, "cajeado")
  const lejos = rectangulo(40, 40, 10, 10, 0, "cajeado")
  const a = revisarDiseno([pieza, cerca, lejos], capas, { ancho: 200, alto: 200, espesor: 18 }, 3)
  const f = a.find((x) => x.id === "delgadas")
  assert.ok(f, "debe avisar de la pared delgada")
  assert.equal(f!.datos.n, 1)
  assert.ok(f!.formas.includes(cerca.id) && !f!.formas.includes(lejos.id))
  const b = revisarDiseno([pieza, lejos], capas, { ancho: 200, alto: 200, espesor: 18 }, 3)
  assert.ok(!b.find((x) => x.id === "delgadas"))
})
