import { expect, test } from "bun:test"

import type { Dibujo } from "@/lib/generador/vectores"

import { avisosDobleCara, cajaDe, ceroZDeCara, opsDeCara, proyectoDeCaraB, reflejarDibujo } from "./doble-cara"

// Una L: se nota hacia dónde quedó reflejada
const L: Dibujo = { avisos: [], unidades: "mm", trazos: [{ capa: "corte", cerrado: true, pts: [[10, 20], [110, 20], [110, 40], [30, 40], [30, 80], [10, 80]] }] }
const area = (pts: [number, number][]) => pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + (x * y2 - x2 * y) }, 0) / 2

test("el reflejo no mueve ni cambia el tamaño de la caja", () => {
  for (const v of ["horizontal", "vertical"] as const) expect(cajaDe(reflejarDibujo(L, v))).toEqual(cajaDe(L))
})

test("volteo horizontal: lo de la derecha pasa a la izquierda y Y no cambia", () => {
  const r = reflejarDibujo(L, "horizontal").trazos[0].pts
  // el brazo largo de la L estaba abajo a la derecha (x=110); ahora la esquina de abajo a la izquierda es x=10
  expect(r).toContainEqual([10, 20])
  expect(r).toContainEqual([110, 80]) // el poste, que estaba en x=10, quedó en x=110
  expect(r.map((p) => p[1]).sort()).toEqual(L.trazos[0].pts.map((p) => p[1]).sort())
})

test("volteo vertical: lo de arriba pasa abajo y X no cambia", () => {
  const r = reflejarDibujo(L, "vertical").trazos[0].pts
  expect(r).toContainEqual([10, 20]) // la punta del poste (10,80) bajó a (10,20)
  expect(r).toContainEqual([110, 80]) // el brazo, que estaba abajo, subió
  expect(r.map((p) => p[0]).sort()).toEqual(L.trazos[0].pts.map((p) => p[0]).sort())
})

test("conserva el sentido de giro y dos volteos regresan al original", () => {
  const a = area(L.trazos[0].pts)
  const r = reflejarDibujo(L, "horizontal")
  expect(Math.sign(area(r.trazos[0].pts))).toBe(Math.sign(a))
  expect(Math.abs(area(r.trazos[0].pts))).toBeCloseTo(Math.abs(a), 6)
  const ida = reflejarDibujo(r, "horizontal").trazos[0].pts
  expect(ida.length).toBe(L.trazos[0].pts.length)
  for (const p of L.trazos[0].pts) expect(ida).toContainEqual(p)
})

test("sobre el tablero, la pieza cambia de orilla al voltear", () => {
  const p = { origenSobre: "tablero" as const, ancho: 600, alto: 400, piezaX: 50, piezaY: 30 }
  const caja = { ancho: 100, alto: 60 }
  expect(proyectoDeCaraB(p, caja, "horizontal").piezaX).toBe(450) // 600 - 50 - 100
  expect(proyectoDeCaraB(p, caja, "horizontal").piezaY).toBe(30)
  expect(proyectoDeCaraB(p, caja, "vertical").piezaY).toBe(310) // 400 - 30 - 60
  expect(proyectoDeCaraB({ ...p, origenSobre: "pieza" }, caja, "horizontal").piezaX).toBe(50) // sobre la pieza no aplica
})

test("un punto físico del tablero cae en el mismo lugar por las dos caras", () => {
  // Un barreno a 70 mm de la orilla izquierda del tablero, visto desde la cara A.
  const p = { origenSobre: "tablero" as const, ancho: 600, alto: 400, piezaX: 50, piezaY: 30 }
  const d: Dibujo = { avisos: [], unidades: "mm", trazos: [{ capa: "c", cerrado: false, pts: [[0, 0], [100, 60]] }, { capa: "b", cerrado: false, pts: [[20, 10], [20, 10]] }] }
  const caja = cajaDe(d)!
  const enTableroA = 50 + (20 - caja.x0) // 70 mm desde la izquierda
  const b = reflejarDibujo(d, "horizontal")
  const pb = proyectoDeCaraB(p, caja, "horizontal")
  const enTableroB = Number(pb.piezaX) + (b.trazos[1].pts[0][0] - caja.x0)
  expect(enTableroB).toBeCloseTo(600 - enTableroA, 6) // volteado, queda a 70 mm de la orilla derecha
})

test("cero Z por cara y operaciones por cara", () => {
  expect(ceroZDeCara({}, "A")).toBe("superficie")
  expect(ceroZDeCara({ ceroZ: "cama" }, "B")).toBe("cama")
  expect(ceroZDeCara({ ceroZ: "superficie", ceroZB: "cama" }, "B")).toBe("cama")
  expect(ceroZDeCara({ ceroZ: "superficie", ceroZB: "cama" }, "A")).toBe("superficie")
  const ops = [{ n: 1 }, { n: 2, cara: "B" as const }, { n: 3, cara: "A" as const }]
  expect(opsDeCara(ops, "A").map((o) => o.n)).toEqual([1, 3])
  expect(opsDeCara(ops, "B").map((o) => o.n)).toEqual([2])
})

test("avisa cuando el origen no se mide sobre el tablero o el cero Z cambia entre caras", () => {
  expect(avisosDobleCara({}).length).toBe(1)
  expect(avisosDobleCara({ origenSobre: "tablero", ancho: 600, alto: 400 })).toEqual([])
  expect(avisosDobleCara({ origenSobre: "tablero", ancho: 600, alto: 400, ceroZ: "superficie", ceroZB: "cama" }).length).toBe(1)
})

// ---- barrenos de registro ----
import { avisosRegistro, barrenosDeRegistro, CAPA_REGISTRO, conRegistro } from "./doble-cara"

const CAJA = { x0: 10, y0: 20, ancho: 100, alto: 60 }
const OPC = { margen: 15, asimetria: 10 }

test("los barrenos quedan sobre el eje de volteo: al voltear caen en el mismo lugar", () => {
  const h = barrenosDeRegistro(CAJA, "horizontal", OPC)
  expect(h).toEqual([[60, 5], [60, 105]]) // x = centro de la pieza; abajo a 15 mm, arriba a 15 + 10 mm
  // reflejar X sobre el centro de la pieza (x = 60) los deja donde estaban
  expect(h.map(([x, y]) => [2 * 60 - x, y])).toEqual(h)
  const v = barrenosDeRegistro(CAJA, "vertical", OPC)
  expect(v).toEqual([[-5, 50], [135, 50]])
  expect(v.map(([x, y]) => [x, 2 * 50 - y])).toEqual(v)
})

test("son asimétricos: volteado al revés ya no coinciden", () => {
  const h = barrenosDeRegistro(CAJA, "horizontal", OPC)
  const alReves = h.map(([x, y]) => [x, 2 * 50 - y]) // volteo por el otro eje (o media vuelta)
  for (const p of alReves) expect(h).not.toContainEqual(p)
})

test("el dibujo de la cara B lleva los barrenos en el mismo lugar que el de la cara A", () => {
  const centros = barrenosDeRegistro(cajaDe(L)!, "horizontal", OPC)
  const a = conRegistro(L, centros, 6)
  const b = conRegistro(reflejarDibujo(L, "horizontal"), centros, 6)
  const reg = (d: Dibujo) => d.trazos.filter((t) => t.capa === CAPA_REGISTRO)
  expect(reg(a).length).toBe(2)
  expect(reg(b)).toEqual(reg(a))
  expect(cajaDe({ ...a, trazos: reg(a).slice(0, 1) })!.ancho).toBeCloseTo(6, 6)
  expect(conRegistro(a, centros, 6).trazos.length).toBe(a.trazos.length) // no se duplican
})

test("avisa si un barreno cae fuera del tablero", () => {
  const centros = barrenosDeRegistro(CAJA, "horizontal", OPC)
  const base = { origenSobre: "tablero" as const, ancho: 600, alto: 400 }
  expect(avisosRegistro(CAJA, centros, 6, { ...base, piezaX: 50, piezaY: 30 })).toEqual([])
  expect(avisosRegistro(CAJA, centros, 6, { ...base, piezaX: 50, piezaY: 5 }).length).toBe(1) // el de abajo quedaría en Y = -10
  expect(avisosRegistro(CAJA, centros, 6, {}).length).toBe(1) // sin tablero: recuerda dejar material
})
