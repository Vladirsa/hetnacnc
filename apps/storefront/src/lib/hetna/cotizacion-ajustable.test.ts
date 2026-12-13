// La copia del cálculo en la página debe dar lo mismo que el servidor.
// Correr: npx tsx --test src/lib/hetna/cotizacion-ajustable.test.ts
import assert from "node:assert/strict"
import { test } from "node:test"

import * as servidor from "../../../../../packages/api/src/lib/cotizacion-ajustable-motor"
import { calcular } from "./cotizacion-ajustable"

const op = servidor.validarOpciones(
  {
    lineas: [
      {
        item_id: "a",
        nombre: "Letrero",
        materiales: [{ nombre: "MDF", precio: 120.5 }, { nombre: "Acrílico", precio: 181 }],
        tamanos: [{ nombre: "Chico", factor: 0.6 }, { nombre: "Grande", factor: 2.1 }],
        trabajos: [{ nombre: "Grabado", precio: 30 }, { nombre: "Tallado", precio: 55.25 }],
        cantidad: { min: 1, max: 1000 },
        escalones: [{ desde: 50, factor: 0.85 }, { desde: 100, factor: 0.75 }],
        defecto: { material: 0, tamano: 0, trabajos: [], cantidad: 1 },
      },
    ],
    extras: [{ id: "m", nombre: "Menú", precio: 210, max: 9 }],
    anticipo_min_pct: 50,
  },
  new Set(["a"])
)

test("misma cuenta en la página y en el servidor", () => {
  const bases = [
    { fijas: 0, descuento_pct: 0, descuento_fijo: 0, iva_pct: 16, envio: 0, iva_con_envio: false },
    { fijas: 333.33, descuento_pct: 7, descuento_fijo: 50, iva_pct: 16, envio: 180, iva_con_envio: true },
    { fijas: 10, descuento_pct: 0, descuento_fijo: 0, iva_pct: 0, envio: 99, iva_con_envio: false },
  ]
  for (const b of bases)
    for (const material of [0, 1])
      for (const tamano of [0, 1])
        for (const trabajos of [[], [0], [0, 1]])
          for (const cantidad of [1, 49, 50, 99, 100, 777]) {
            const sel = { lineas: { a: { material, tamano, trabajos, cantidad } }, extras: { m: cantidad % 3 } }
            const s = servidor.calcular(op, servidor.validarSeleccion(op, sel), b)
            const p = calcular(op, sel, b)
            assert.deepEqual([p.subtotal, p.descuento, p.iva, p.total], [s.subtotal, s.descuento, s.iva, s.total])
          }
})
