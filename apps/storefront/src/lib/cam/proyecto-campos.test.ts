// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/proyecto-campos.test.ts` (o `bun test`)
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { dibujoDXF, leerDXF } from "@/lib/generador/vectores"
import { MEDIDA_MAX_MM, ORIGENES_XY, fraccionOrigen, normalizarCampo, resumenMedidas } from "./proyecto-campos"

describe("datos del proyecto compartido", () => {
  test("espesor: positivo, hasta 200 mm y redondeado a centésimas", () => {
    assert.equal(normalizarCampo("espesor", 18.456), 18.46)
    assert.equal(normalizarCampo("espesor", "12"), 12)
    for (const malo of [0, -3, 201, NaN, "abc", null, undefined]) assert.equal(normalizarCampo("espesor", malo), undefined)
  })
  test("ancho y alto: positivos y hasta el máximo", () => {
    assert.equal(normalizarCampo("ancho", 1220), 1220)
    assert.equal(normalizarCampo("alto", 2440.123), 2440.12)
    assert.equal(normalizarCampo("ancho", MEDIDA_MAX_MM + 1), undefined)
    assert.equal(normalizarCampo("alto", 0), undefined)
    assert.equal(normalizarCampo("alto", Infinity), undefined)
  })
  test("unidades: sólo mm o in", () => {
    assert.equal(normalizarCampo("unidades", "in"), "in")
    assert.equal(normalizarCampo("unidades", "cm"), undefined)
  })
  test("tipo de trabajo: sólo los tres conocidos", () => {
    assert.equal(normalizarCampo("tipoTrabajo", "doble_cara"), "doble_cara")
    assert.equal(normalizarCampo("tipoTrabajo", "giratorio"), "giratorio")
    assert.equal(normalizarCampo("tipoTrabajo", "cuatro_ejes"), undefined)
  })
  test("material: texto corto y no vacío", () => {
    assert.equal(normalizarCampo("material", "pino"), "pino")
    assert.equal(normalizarCampo("material", ""), undefined)
    assert.equal(normalizarCampo("material", "x".repeat(40)), undefined)
  })
  test("resumen de medidas, con guion donde falta el dato", () => {
    assert.equal(resumenMedidas({ ancho: 1220, alto: 2440, espesor: 18 }), "1220 × 2440 × 18 mm")
    assert.equal(resumenMedidas({ espesor: 18 }), "— × — × 18 mm")
  })
})

describe("origen X/Y de 9 puntos y cero Z", () => {
  test("las fracciones de cada punto", () => {
    assert.deepEqual(fraccionOrigen(undefined), [0, 0])
    assert.deepEqual(fraccionOrigen("ai"), [0, 0])
    assert.deepEqual(fraccionOrigen("cc"), [0.5, 0.5])
    assert.deepEqual(fraccionOrigen("sd"), [1, 1])
    assert.deepEqual(fraccionOrigen("ac"), [0.5, 0])
    assert.deepEqual(fraccionOrigen("ci"), [0, 0.5])
    assert.equal(new Set(ORIGENES_XY.map((o) => fraccionOrigen(o).join())).size, 9)
  })
  test("se validan origen y cero Z", () => {
    assert.equal(normalizarCampo("origenXY", "cc"), "cc")
    assert.equal(normalizarCampo("origenXY", "zz"), undefined)
    assert.equal(normalizarCampo("ceroZ", "cama"), "cama")
    assert.equal(normalizarCampo("ceroZ", "arriba"), undefined)
  })
  test("el DXF deja el punto elegido en (0,0)", () => {
    const base = { avisos: [], unidades: "mm", trazos: [{ capa: "0", cerrado: true, pts: [[10, 20], [110, 20], [110, 70], [10, 70]] as [number, number][] }] }
    const caja = (ref?: [number, number]) => {
      const t = leerDXF(dibujoDXF(base as never, undefined, ref)).trazos[0].pts
      const xs = t.map((p) => p[0]), ys = t.map((p) => p[1])
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
    }
    assert.deepEqual(caja(), [0, 0, 100, 50]) // como siempre: esquina de abajo a la izquierda
    assert.deepEqual(caja(fraccionOrigen("cc")), [-50, -25, 50, 25])
    assert.deepEqual(caja(fraccionOrigen("sd")), [-100, -50, 0, 0])
  })
})
