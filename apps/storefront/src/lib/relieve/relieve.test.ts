// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/relieve/relieve.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { alturaPerfil, calcularRelieve, distanciaAlBorde, rango, rasterizar, relieveSTL } from "./relieve"

const cuadro = (x: number, y: number, l: number): [number, number][] => [[x, y], [x + l, y], [x + l, y + l], [x, y + l]]

test("rasterizar: par-impar deja los huecos fuera", () => {
  const m = rasterizar([cuadro(0, 0, 10), cuadro(3, 3, 4)], 10, 10, 1)
  assert.equal(m[5 * 10 + 5], 0) // en el hueco
  assert.equal(m[1 * 10 + 1], 1)
  assert.equal(m.reduce((s, v) => s + v, 0), 100 - 16)
})

test("distancia al borde: el centro de un cuadro de 9 está a 5 celdas", () => {
  const m = rasterizar([cuadro(0, 0, 9)], 11, 11, 1)
  const d = distanciaAlBorde(m, 11, 11)
  assert.equal(Math.round(d[4 * 11 + 4]), 5)
  assert.equal(Math.round(d[0]), 1)
})

test("perfiles", () => {
  assert.equal(alturaPerfil({ perfil: "plano", altura: 5, angulo: 45 }, 1, 10), 5)
  assert.ok(Math.abs(alturaPerfil({ perfil: "angulo", altura: 5, angulo: 45 }, 2, 10) - 2) < 1e-9)
  assert.equal(alturaPerfil({ perfil: "angulo", altura: 5, angulo: 45 }, 20, 30), 5)
  assert.ok(Math.abs(alturaPerfil({ perfil: "domo", altura: 8, angulo: 0 }, 10, 10) - 8) < 1e-9)
  assert.equal(alturaPerfil({ perfil: "redondo", altura: 3, angulo: 0 }, 50, 60), 3)
})

test("relieve: domo de un círculo y grabado restado; STL cerrado", () => {
  const circulo = Array.from({ length: 64 }, (_, k) => [50 + 30 * Math.cos((k * Math.PI) / 32), 50 + 30 * Math.sin((k * Math.PI) / 32)] as [number, number])
  const m = calcularRelieve(
    [
      { id: "a", nombre: "A", lazos: [circulo], perfil: "domo", altura: 10, angulo: 45, base: 0, combinar: "sumar" },
      { id: "b", nombre: "B", lazos: [cuadro(80, 80, 15)], perfil: "plano", altura: 2, angulo: 45, base: 0, combinar: "restar" },
    ],
    { ancho: 100, alto: 100 },
    { res: 1 }
  )
  const r = rango(m)
  assert.ok(r.max > 9 && r.max <= 10.01, String(r.max))
  assert.ok(Math.abs(r.min + 2) < 1e-6)
  const stl = relieveSTL(m, 5, 2)
  const n = new DataView(stl).getUint32(80, true)
  assert.equal(stl.byteLength, 84 + n * 50)
  assert.ok(n > 1000)
})

test("perfiles nuevos: llegan a la altura en el centro y arrancan en cero", () => {
  for (const perfil of ["punta", "concavo", "suave"] as const) {
    assert.equal(alturaPerfil({ perfil, altura: 8, angulo: 45 }, 0, 10), 0)
    assert.ok(Math.abs(alturaPerfil({ perfil, altura: 8, angulo: 45 }, 10, 10) - 8) < 1e-9, perfil)
  }
  // a media distancia: la punta va a la mitad, el cóncavo por debajo, el suave justo a la mitad
  assert.equal(alturaPerfil({ perfil: "punta", altura: 8, angulo: 45 }, 5, 10), 4)
  assert.ok(alturaPerfil({ perfil: "concavo", altura: 8, angulo: 45 }, 5, 10) < 4)
  assert.ok(Math.abs(alturaPerfil({ perfil: "suave", altura: 8, angulo: 45 }, 5, 10) - 4) < 1e-9)
})

const base = { id: "a", nombre: "a", angulo: 45, base: 0 }
test("tope: aplana lo que pase de esa altura", () => {
  const m = calcularRelieve([{ ...base, lazos: [cuadro(5, 5, 30)], perfil: "domo", altura: 10, combinar: "sumar", tope: 4 }], { ancho: 40, alto: 40 }, { res: 1 })
  assert.ok(Math.abs(rango(m).max - 4) < 1e-6)
})

test("combinar: reemplazar pisa lo de abajo y lo más bajo recorta", () => {
  const abajo = { ...base, lazos: [cuadro(0, 0, 40)], perfil: "plano" as const, altura: 6, combinar: "sumar" as const }
  const r = calcularRelieve([abajo, { ...base, id: "b", lazos: [cuadro(10, 10, 20)], perfil: "plano", altura: 2, combinar: "reemplazar" }], { ancho: 40, alto: 40 }, { res: 1 })
  assert.equal(r.z[20 * 40 + 20], 2)
  assert.equal(r.z[2 * 40 + 2], 6)
  const mn = calcularRelieve([abajo, { ...base, id: "b", lazos: [cuadro(10, 10, 20)], perfil: "plano", altura: 9, combinar: "minimo" }], { ancho: 40, alto: 40 }, { res: 1 })
  assert.equal(mn.z[20 * 40 + 20], 6)
})

test("inclinación: 45° hacia la derecha sube 1 mm por mm", () => {
  const m = calcularRelieve([{ ...base, lazos: [cuadro(0, 0, 40)], perfil: "plano", altura: 1, combinar: "sumar", inclinacion: 45, rumbo: 0 }], { ancho: 40, alto: 40 }, { res: 1 })
  assert.ok(Math.abs(m.z[20 * 40 + 30] - m.z[20 * 40 + 10] - 20) < 1e-4)
  assert.ok(Math.abs(m.z[5 * 40 + 10] - m.z[30 * 40 + 10]) < 1e-4) // no cambia hacia arriba
})

test("molde: el negativo queda de cero hacia abajo", () => {
  const m = calcularRelieve([{ ...base, lazos: [cuadro(10, 10, 20)], perfil: "plano", altura: 5, combinar: "sumar" }], { ancho: 40, alto: 40 }, { res: 1, molde: true })
  const r = rango(m)
  assert.equal(r.max, 0)
  assert.equal(r.min, -5)
  assert.equal(m.z[20 * 40 + 20], 0) // donde estaba la pieza es la cara de arriba del molde
})
