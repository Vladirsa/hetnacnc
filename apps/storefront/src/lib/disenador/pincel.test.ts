import assert from "node:assert/strict"
import { test } from "node:test"
import { aplanar, areaPts, cajaDe, anchoEn, type P } from "./geometria"
import { formaDeTrazo, grosorDeTrazo, plumillaCaligrafica, simplificarMuestras, traePresion, type Muestra } from "./pincel"

const recta = (n = 30, presion = 0.5, dt = 10): Muestra[] => Array.from({ length: n }, (_, i) => ({ p: [i * 2, 0] as P, presion, ms: i * dt }))

test("simplificar: una recta con 30 muestras queda en 2", () => {
  assert.equal(simplificarMuestras(recta(), 0.1).length, 2)
})

test("con ratón, ir más rápido adelgaza; con presión real, más presión engruesa", () => {
  const lento = recta(30, 0.5, 40), rapido = recta(30, 0.5, 4)
  // mismo trazo: la parte del medio va a velocidad distinta
  const mixto: Muestra[] = recta(30, 0.5, 10).map((s, i) => ({ ...s, ms: i < 15 ? i * 40 : 600 + (i - 15) * 4 }))
  const g = grosorDeTrazo(mixto, 10)!
  assert.ok(anchoEn(g, 0.25) > anchoEn(g, 0.75), "lento (inicio) más grueso que rápido (final)")
  assert.equal(traePresion(lento), false)
  const pres = recta(30, 0.5, 10).map((s, i) => ({ ...s, presion: 0.1 + (i / 29) * 0.9 }))
  assert.equal(traePresion(pres), true)
  const g2 = grosorDeTrazo(pres, 10)!
  assert.ok(anchoEn(g2, 0.85) > anchoEn(g2, 0.3))
  assert.ok(anchoEn(g2, 0) < anchoEn(g2, 0.5), "los extremos terminan en punta")
  assert.ok(grosorDeTrazo(rapido, 10))
})

test("el trazo a mano se vuelve una forma abierta con grosor", () => {
  const m: Muestra[] = Array.from({ length: 40 }, (_, i) => ({ p: [i, Math.sin(i / 6) * 5] as P, presion: 0.5, ms: i * 8 }))
  const f = formaDeTrazo(m, "corte", 4, 0.2)!
  assert.ok(f && !f.cerrada && f.grosor && f.nodos.length >= 2)
})

test("plumilla caligráfica a 45°: el trazo horizontal sale más grueso que el que va a lo largo de la punta", () => {
  const horiz: P[] = [[0, 0], [40, 0]]
  const diag: P[] = [[0, 0], [28.28, 28.28]] // a lo largo de la punta (45°)
  const h = plumillaCaligrafica(horiz, 6, 45, "corte")
  const d = plumillaCaligrafica(diag, 6, 45, "corte")
  assert.equal(h.length, 1)
  const grosorH = Math.abs(areaPts(aplanar(h[0]))) / 40
  const grosorD = Math.abs(areaPts(aplanar(d[0]))) / 40
  assert.ok(grosorH > 3.5, `horizontal ~4.2 mm (salió ${grosorH.toFixed(2)})`)
  assert.ok(grosorD < 1, `a lo largo de la punta es fino (salió ${grosorD.toFixed(2)})`)
  const c = cajaDe(h)!
  assert.ok(c.x1 - c.x0 > 40)
})
