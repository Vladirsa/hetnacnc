// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/engranes-tecnico.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { datosTecnicos } from "./engranes-tecnico"

const base = { dientes: 24, modulo: 1, presion: 20, juego: 0, barreno: 0, espesor: 10, proceso: "impresion" as const, boquilla: 0.4, fresa: 3 }
const cerca = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`)

test("diámetros de un engrane m1 z24", () => {
  const d = datosTecnicos(base)
  cerca(d.primitivo, 24)
  cerca(d.cabeza, 26)
  cerca(d.pie, 21.5)
  cerca(d.base, 22.553)
})

test("medida sobre 3 dientes (Wildhaber) y con juego", () => {
  const d = datosTecnicos({ ...base, juego: 0.1 })
  assert.equal(d.k, 3)
  cerca(d.wk, 7.7165, 0.001)
  cerca(d.wkJuego, 7.7165 - 0.1 * Math.cos((20 * Math.PI) / 180), 0.001)
})

test("par: distancia, relación y recubrimiento", () => {
  const d = datosTecnicos({ ...base, dientesPar: 12, modulo: 2 })
  cerca(d.par!.distancia, 36)
  cerca(d.par!.relacion, 0.5)
  assert.ok(d.par!.recubrimiento > 1.4 && d.par!.recubrimiento < 1.7)
})

test("comprobaciones: socavado, fresa que no entra, barreno grande", () => {
  const d = datosTecnicos({ ...base, dientes: 10, proceso: "cnc", fresa: 6, barreno: 18 })
  const titulos = d.comprobaciones.filter((c) => !c.ok).map((c) => c.titulo)
  assert.ok(titulos.includes("Pie del diente socavado"))
  assert.ok(titulos.includes("La fresa no entra entre los dientes"))
  assert.ok(titulos.includes("Barreno muy grande"))
})

test("un engrane normal para impresión pasa todo", () => {
  const d = datosTecnicos({ ...base, modulo: 2, juego: 0.15, barreno: 8, espesor: 12 })
  assert.deepEqual(d.comprobaciones.filter((c) => !c.ok), [])
})
