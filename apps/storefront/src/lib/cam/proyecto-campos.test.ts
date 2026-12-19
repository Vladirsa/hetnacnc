// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/cam/proyecto-campos.test.ts` (o `bun test`)
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { MEDIDA_MAX_MM, normalizarCampo, resumenMedidas } from "./proyecto-campos"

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
