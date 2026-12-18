// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/relieve/pasos.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { type Forma, documentoValido } from "../disenador/geometria"
import { relieveValido } from "./documento"
import { componentesDePasos } from "./pasos"
import { calcularRelieve } from "./relieve"

const cuadro = (id: string, x: number, l: number, grupo?: string): Forma => ({ id, cerrada: true, capa: "corte", grupo, nodos: [[x, x], [x + l, x], [x + l, x + l], [x, x + l]].map((p) => ({ p: p as [number, number] })) })
const paso = (id: string, extra = {}) => ({ id, perfil: "plano" as const, altura: 5, angulo: 45, base: 0, combinar: "sumar" as const, usar: true, ...extra })

test("los pasos salen en su orden y se saltan los apagados o sin forma", () => {
  const formas = [cuadro("a", 0, 30), cuadro("b", 5, 10)]
  const c = componentesDePasos(formas, { suavizado: 0, molde: false, pasos: [paso("b"), paso("ya-no-existe"), paso("a", { usar: false })] })
  assert.deepEqual(c.map((x) => x.id), ["b"])
})

test("el orden importa: reemplazar al final pisa, al principio queda debajo", () => {
  const formas = [cuadro("a", 0, 30), cuadro("b", 10, 10)]
  const hoja = { ancho: 30, alto: 30 }
  const grande = paso("a"), chico = paso("b", { altura: 2, combinar: "reemplazar" })
  const z = (pasos: ReturnType<typeof paso>[]) => calcularRelieve(componentesDePasos(formas, { suavizado: 0, molde: false, pasos }), hoja, { res: 1 }).z[15 * 30 + 15]
  assert.equal(z([grande, chico]), 2)
  assert.equal(z([chico, grande]), 7)
})

test("un grupo (letra con hueco) es un solo paso", () => {
  const formas = [cuadro("o1", 0, 30, "letra"), cuadro("o2", 10, 10, "letra")]
  const c = componentesDePasos(formas, { suavizado: 0, molde: false, pasos: [paso("letra")] })
  assert.equal(c.length, 1)
  assert.equal(c[0].lazos.length, 2)
})

test("el relieve se guarda con el diseño y se limpia al leerlo", () => {
  const d = documentoValido({ version: 1, nombre: "x", formas: [cuadro("a", 0, 30)], capas: [{ id: "corte", nombre: "Corte" }], hoja: { ancho: 100, alto: 100, espesor: 18 }, unidades: "mm", relieve: { pasos: [{ id: "a", perfil: "inventado", altura: 9999 }, { id: "a" }, null], suavizado: 99 } })
  assert.equal(d?.relieve?.pasos.length, 1)
  assert.equal(d?.relieve?.pasos[0].perfil, "domo")
  assert.equal(d?.relieve?.pasos[0].altura, 200)
  assert.equal(d?.relieve?.suavizado, 6)
  assert.equal(relieveValido(null), undefined)
  // un diseño viejo, sin relieve, sigue abriendo igual
  assert.equal(documentoValido({ version: 1, nombre: "x", formas: [], capas: [{ id: "corte", nombre: "Corte" }], hoja: { ancho: 1, alto: 1, espesor: 1 } })?.relieve, undefined)
})
