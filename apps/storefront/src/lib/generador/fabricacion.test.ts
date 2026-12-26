// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/fabricacion.test.ts`
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { caja, circulo, dibujo, rect } from "./geo2d"
import { circulo as contornoCirculo, restarC } from "./poligonos"
import { agujerosChicos, compensarKerf, materialDeTexto, puenteMinimo, materialFab, revisar, zonasDelgadas } from "./fabricacion"

const medida = (pts: [number, number][]) => {
  const b = caja(pts)
  return [Math.round((b.x1 - b.x0) * 1000) / 1000, Math.round((b.y1 - b.y0) * 1000) / 1000]
}

describe("ingeniería para fabricar", () => {
  test("compensar kerf: la pieza crece y los huecos se achican kerf/2 por lado", () => {
    const d = dibujo([rect(0, 0, 100, 50, 0, "corte"), rect(20, 10, 40, 30, 0, "corte"), rect(60, 10, 80, 30, 0, "grabado")])
    const c = compensarKerf(d, 0.2)
    assert.deepEqual(medida(c.trazos[0].pts as [number, number][]), [100.2, 50.2])
    assert.deepEqual(medida(c.trazos[1].pts as [number, number][]), [19.8, 19.8])
    // el grabado no se toca
    assert.deepEqual(c.trazos[2], d.trazos[2])
    // esquinas agudas: la pieza sigue siendo un rectángulo de 4 esquinas
    assert.equal(c.trazos[0].pts.length, 4)
  })

  test("compensar kerf: una pieza dentro de un hueco vuelve a crecer", () => {
    const d = dibujo([rect(0, 0, 100, 100), rect(10, 10, 90, 90), rect(30, 30, 70, 70)])
    const c = compensarKerf(d, 0.2)
    assert.deepEqual(medida(c.trazos[2].pts as [number, number][]), [40.2, 40.2])
  })

  test("zonas delgadas: un puente de 1 mm entre dos huecos en MDF de 3", () => {
    // placa 60 × 30 con dos huecos separados 1 mm
    const d = dibujo([rect(0, 0, 60, 30), rect(10, 10, 29.5, 20), rect(30.5, 10, 50, 20)])
    const z = zonasDelgadas(d, 3)
    assert.equal(z.length, 1)
    assert.ok(Math.abs(z[0].x - 30) < 0.5)
    // con 6 mm entre huecos, nada
    const ok = dibujo([rect(0, 0, 60, 30), rect(10, 10, 27, 20), rect(33, 10, 50, 20)])
    assert.equal(zonasDelgadas(ok, 3).length, 0)
  })

  test("zonas delgadas: las esquinas de una placa no cuentan", () => {
    const d = dibujo([rect(0, 0, 80, 40), circulo(40, 20, 5)])
    assert.equal(zonasDelgadas(d, 3).length, 0)
  })

  test("zonas delgadas: un barreno chico en medio de la placa no cuenta", () => {
    for (const r of [2, 2.575, 2.9]) for (const lados of [32, 48, 64]) for (const x of [11, 40.3]) assert.equal(zonasDelgadas(dibujo([rect(0, 0, 80, 40), { ...circulo(x, 20, r), pts: restarC([rect(0, 0, 80, 40).pts], [contornoCirculo(x, 20, r, lados)])[1] }]), 6).length, 0, `${r} ${lados} ${x}`)
  })

  test("zonas delgadas: un puente casi cortado sí se marca", () => {
    for (const w of [0.3, 0.4, 1, 3]) assert.equal(zonasDelgadas(dibujo([rect(0, 0, 90, 80), rect(10, 10, 40, 70), rect(40 + w, 10, 80, 70)]), 6).length, 1, `${w}`)
  })

  test("agujeros chicos", () => {
    const d = dibujo([rect(0, 0, 50, 50), circulo(10, 10, 0.5), circulo(30, 30, 4)])
    assert.equal(agujerosChicos(d, 1.5).length, 1)
  })

  test("material desde el texto de la herramienta", () => {
    assert.deepEqual(materialDeTexto("Triplay o MDF de 9 mm"), { id: "mdf", espesor: 9 })
    assert.deepEqual(materialDeTexto("Acrílico 3 mm"), { id: "acrilico", espesor: 3 })
    assert.deepEqual(materialDeTexto(undefined), { id: "mdf", espesor: 3 })
    assert.equal(puenteMinimo(materialFab("mdf"), 3), 3)
    assert.equal(puenteMinimo(materialFab("mdf"), 1), 1.5)
  })

  test("revisión completa", () => {
    const d = dibujo([rect(0, 0, 60, 30), rect(10, 10, 29.5, 20), rect(30.5, 10, 50, 20), circulo(5, 5, 0.4)])
    const r = revisar(d, { material: "mdf", espesor: 3, maquina: "laser" })
    assert.equal(r.delgadas.length, 1)
    assert.equal(r.chicos.length, 1)
    assert.deepEqual(r.real, [2.7, 2.91])
    assert.deepEqual(r.holgura, [0.05, 0.15])
  })
})

test("simplificar: quita puntos en línea recta y conserva las esquinas", async () => {
  const { simplificar } = await import("./fabricacion")
  const lado = (a: [number, number], b: [number, number]) => Array.from({ length: 50 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 50, a[1] + ((b[1] - a[1]) * i) / 50] as [number, number])
  const cuadro = [...lado([0, 0], [10, 0]), ...lado([10, 0], [10, 10]), ...lado([10, 10], [0, 10]), ...lado([0, 10], [0, 0])]
  const s = simplificar(cuadro, 0.01)
  assert.equal(s.length, 4)
})
