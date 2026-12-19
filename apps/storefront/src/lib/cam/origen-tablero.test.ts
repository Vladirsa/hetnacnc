import test from "node:test"
import assert from "node:assert/strict"
import { avisosTablero, mideSobreTablero, referenciaAbsoluta } from "./origen-tablero"
import { dibujoDXF, leerDXF } from "@/lib/generador/vectores"
import { normalizarCampo } from "./proyecto-campos"

// pieza de 200 × 100 mm cuyo dibujo original empieza en (50, 30)
const caja = { x0: 50, y0: 30, ancho: 200, alto: 100 }
const tablero = { origenSobre: "tablero" as const, ancho: 1220, alto: 2440 }

test("sobre la pieza: igual que siempre (esquina de abajo a la izquierda y centro)", () => {
  assert.deepEqual(referenciaAbsoluta(caja, { origenXY: "ai" }), [50, 30])
  assert.deepEqual(referenciaAbsoluta(caja, { origenXY: "cc" }), [150, 80])
})
test("sobre el tablero, esquina de abajo a la izquierda: la esquina de la pieza queda en (piezaX, piezaY)", () => {
  const [rx, ry] = referenciaAbsoluta(caja, { ...tablero, origenXY: "ai", piezaX: 100, piezaY: 40 })
  // la esquina de la pieza (50,30) sale en (50-rx, 30-ry) = (100, 40)
  assert.equal(50 - rx, 100)
  assert.equal(30 - ry, 40)
})
test("sobre el tablero, esquina de arriba a la derecha: la pieza sale con coordenadas negativas", () => {
  const [rx, ry] = referenciaAbsoluta(caja, { ...tablero, origenXY: "sd", piezaX: 100, piezaY: 40 })
  assert.equal(50 - rx, 100 - 1220)
  assert.equal(30 - ry, 40 - 2440)
})
test("sobre el tablero, centro: la esquina de la pieza queda respecto al centro del tablero", () => {
  const [rx, ry] = referenciaAbsoluta(caja, { ...tablero, origenXY: "cc", piezaX: 410, piezaY: 1170 })
  assert.equal(50 - rx, 410 - 610)
  assert.equal(30 - ry, 1170 - 1220)
})
test("sin medidas del tablero se mide sobre la pieza", () => {
  assert.equal(mideSobreTablero({ origenSobre: "tablero" }), false)
  assert.deepEqual(referenciaAbsoluta(caja, { origenSobre: "tablero", origenXY: "ai", piezaX: 100 }), [50, 30])
})
test("avisa si la pieza no cabe en el tablero", () => {
  assert.deepEqual(avisosTablero(caja, { ...tablero, piezaX: 0, piezaY: 0 }), [])
  assert.equal(avisosTablero(caja, { ...tablero, piezaX: 1100, piezaY: 0 }).length, 1)
  assert.equal(avisosTablero(caja, { ...tablero, piezaX: 1100, piezaY: 2400 }).length, 2)
})
test("posición de la pieza: acepta 0, rechaza negativos y vacío", () => {
  assert.equal(normalizarCampo("piezaX", 0), 0)
  assert.equal(normalizarCampo("piezaY", 12.345), 12.35)
  assert.equal(normalizarCampo("piezaX", -1), undefined)
  assert.equal(normalizarCampo("piezaX", ""), undefined)
  assert.equal(normalizarCampo("origenSobre", "tablero"), "tablero")
  assert.equal(normalizarCampo("origenSobre", "mesa"), undefined)
})

test("el DXF con origen sobre el tablero deja la pieza en las coordenadas del tablero", () => {
  const d = { avisos: [], unidades: "mm", trazos: [{ capa: "0", cerrado: true, pts: [[10, 20], [110, 20], [110, 70], [10, 70]] as [number, number][] }] }
  const c = { x0: 10, y0: 20, ancho: 100, alto: 50 }
  const ref = referenciaAbsoluta(c, { ...tablero, origenXY: "ai", piezaX: 300, piezaY: 500 })
  const pts = leerDXF(dibujoDXF(d as never, undefined, [0, 0], ref)).trazos[0].pts
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  assert.deepEqual([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], [300, 500, 400, 550])
})
