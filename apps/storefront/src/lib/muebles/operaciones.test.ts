// Pruebas: `cd apps/storefront && bun test src/lib/muebles/operaciones.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { seVoltea } from "@/lib/generador/caraArriba"

import { PLANTILLAS, armar, estadoDe } from "./estudio"
import { operacionesDePieza } from "./operaciones"

const pieza = (plantilla: string, nombre: string) => armar(estadoDe(plantilla)).mueble.piezas.find((p) => p.nombre === nombre)!

test("una puerta: cazoletas por arriba y el contorno al final", () => {
  const ops = operacionesDePieza(pieza("ropero", "Puerta izquierda"))
  const caz = ops.find((o) => o.titulo === "Cazoletas de bisagra")
  assert.ok(caz, JSON.stringify(ops))
  assert.equal(caz.donde, "arriba")
  assert.ok(/^\d+ × Ø35 × \d+(\.\d)? mm$/.test(caz.detalle), caz.detalle)
  assert.ok(ops.every((o) => o.donde !== "abajo"), "la puerta no se voltea")
  const corte = ops.findIndex((o) => o.titulo === "Corte del contorno")
  assert.ok(ops.slice(0, corte).every((o) => o.donde === "arriba"))
  assert.equal(ops[corte].detalle, "4.83 m")
})

test("el costado derecho ya no pide voltear; el piso sí, y lo de abajo va después del contorno", () => {
  assert.ok(operacionesDePieza(pieza("ropero", "Costado derecho")).every((o) => o.donde !== "abajo"))
  const ops = operacionesDePieza(pieza("ropero", "Piso"))
  const corte = ops.findIndex((o) => o.titulo === "Corte del contorno"), abajo = ops.findIndex((o) => o.donde === "abajo")
  assert.ok(abajo > corte, JSON.stringify(ops))
})

test("en todas las plantillas: las cuentas cuadran con la pieza", () => {
  for (const pl of PLANTILLAS) for (const p of armar(estadoDe(pl.id)).mueble.piezas) {
    const ops = operacionesDePieza(p)
    const cuenta = (ts: string[]) => ops.filter((o) => ts.includes(o.titulo)).reduce((t, o) => t + o.detalle.split(" · ").reduce((a, x) => a + Number(x.split(" × ")[0]), 0), 0)
    assert.equal(cuenta(["Barrenos", "Cazoletas de bisagra", "Barrenos pasados"]), p.barrenos.length, `${pl.id} ${p.nombre}: barrenos`)
    assert.equal(cuenta(["Barrenos de canto"]), p.cantos.length, `${pl.id} ${p.nombre}: canto`)
    assert.equal(ops.filter((o) => o.titulo === "Corte del contorno").length, 1)
    assert.equal(ops.some((o) => o.donde === "abajo"), seVoltea(p), `${pl.id} ${p.nombre}: voltear`)
    assert.ok(ops.every((o) => !/NaN|undefined/.test(o.detalle)))
  }
})
