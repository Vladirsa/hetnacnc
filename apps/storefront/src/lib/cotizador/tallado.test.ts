// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/cotizador/tallado.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { estimar, materialesPara, type Pieza } from "./estimador"
import { esBulto, ritmoAcabado, tallar } from "./tallado"

const pino = materialesPara("router_3d").find((m) => /Pino/.test(m.nombre))!
const P = (largo: number, ancho: number, alto: number, volumenCm3 = 0): Pieza => ({ nombre: "x", largo, ancho, alto, metrosCorte: 0, perforaciones: 0, volumenCm3, es3D: true })
const precio = (p: Pieza, cantidad = 1) => {
  const t = tallar(p, pino)
  assert.ok(!("motivo" in t))
  const r = estimar({ servicio: "router_3d", pieza: t.pieza, tallado: t.tallado, material: pino, cantidad })
  assert.ok(r.ok)
  return { ...r, t: t.tallado }
}

test("distingue un relieve de una figura completa, esté parada o acostada", () => {
  assert.equal(esBulto(P(49.6, 86.1, 15.4)), false)
  assert.equal(esBulto(P(300, 300, 26)), false)
  assert.equal(esBulto(P(36, 34, 97)), true)
  assert.equal(esBulto(P(97, 36, 34)), true)
})
test("la posición del archivo no cambia el precio", () => {
  assert.equal(precio(P(36, 34, 97, 45)).total, precio(P(97, 36, 34, 45)).total)
})
test("figura completa: cuatro lados, más preparación y capas pegadas", () => {
  const r = precio(P(36, 34, 97, 45))
  assert.equal(r.t.capas, 2)
  assert.equal(r.t.prepMin, 20)
  assert.ok(Math.abs(r.t.areaCm2 - (2 * 97 * 70) / 100) < 0.01)
  assert.match(r.avisos.join(" "), /figura completa.*2 capas/)
})
test("las capas se cobran", () => {
  assert.equal(precio(P(300, 300, 18, 1000)).t.capas, 1)
  assert.equal(precio(P(300, 300, 26, 1400)).t.capas, 2)
  const t = tallar(P(300, 300, 26, 1400), pino)
  assert.ok(!("motivo" in t))
  const una = estimar({ servicio: "router_3d", pieza: t.pieza, tallado: { ...t.tallado, capas: 1 }, material: pino, cantidad: 1 })
  assert.ok(una.ok && precio(P(300, 300, 26, 1400)).total > una.total)
})
test("pieza chica: punta fina, acabado más lento", () => {
  assert.equal(ritmoAcabado(50), 4.5)
  assert.equal(ritmoAcabado(300), 11)
  assert.ok(ritmoAcabado(140) > 4.5 && ritmoAcabado(140) < 11)
})
test("lo que no cabe en un router no lleva precio inventado", () => {
  assert.ok("motivo" in tallar(P(800, 600, 500), pino))
})
test("sin `tallado` el estimador sigue igual que antes", () => {
  const r = estimar({ servicio: "router_3d", pieza: P(300, 300, 26, 1400), material: pino, cantidad: 1 })
  assert.ok(r.ok && r.min === 1210 && r.max === 1635)
})
