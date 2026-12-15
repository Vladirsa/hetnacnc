import assert from "node:assert/strict"
import { test } from "node:test"

import { pedidoPrecioDibujo } from "./precioDibujo"
import type { Dibujo } from "./vectores"

const cuadro = (x: number, y: number, l: number) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l]] as [number, number][]

test("medidas, corte y perforaciones del dibujo; la hoja y el grabado no cuentan", () => {
  const d: Dibujo = {
    trazos: [
      { pts: cuadro(-50, -50, 1000), cerrado: true, capa: "HOJA" },
      { pts: cuadro(0, 0, 100), cerrado: true, capa: "CORTE" },
      { pts: cuadro(10, 10, 20), cerrado: true, capa: "CORTE" },
      { pts: cuadro(50, 50, 20), cerrado: true, capa: "GRABADO" },
    ],
    avisos: [],
    unidades: "mm",
  }
  const r = pedidoPrecioDibujo(d, "mdf", 3)!
  assert.equal(r.pedido.ancho, 10)
  assert.equal(r.pedido.largo, 10)
  assert.equal(r.pedido.corte_mm, 480)
  assert.equal(r.pedido.perforaciones, 1)
  assert.equal(r.pedido.material, "MDF/Madera (3-5mm)")
  assert.equal(r.grabado, true)
})

test("material del Cotizador según el de la simulación", () => {
  const d: Dibujo = { trazos: [{ pts: cuadro(0, 0, 50), cerrado: true, capa: "0" }], avisos: [], unidades: "mm" }
  assert.equal(pedidoPrecioDibujo(d, "mdf", 2)!.pedido.material, "MDF delgado (hasta 2.5mm)")
  assert.equal(pedidoPrecioDibujo(d, "acrilico", 3)!.pedido.material, "Acrílico, cuero, tela u otro")
  assert.equal(pedidoPrecioDibujo(d, "carton", 2)!.pedido.material, "Acrílico, cuero, tela u otro")
  assert.equal(pedidoPrecioDibujo(d, "triplay", 3)!.grabado, false)
})

test("sin nada que cortar no hay precio", () => {
  const d: Dibujo = { trazos: [{ pts: cuadro(0, 0, 50), cerrado: true, capa: "GRABADO" }], avisos: [], unidades: "mm" }
  assert.equal(pedidoPrecioDibujo(d, "mdf", 3), null)
})
