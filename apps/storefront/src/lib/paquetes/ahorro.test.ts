import { test } from "node:test"
import assert from "node:assert/strict"
import { ahorroPaquete } from "./ahorro"

test("suma lo que se ahorró por paquete (carrito de la prueba: 6 productos al 10 %)", () => {
  const r = (base: number, precio: number) => ({ quantity: 1, subtotal: precio, metadata: { paquete: { pct: 10, base } } })
  const items = [r(180, 162), r(180, 162), r(180, 162), r(290, 261), r(250, 225), r(180, 162)]
  assert.deepEqual(ahorroPaquete(items), { monto: 126, pct: 10, lista: 1260 })
})

test("sin marca o con 0 % no cuenta", () => {
  assert.deepEqual(ahorroPaquete([{ quantity: 2, subtotal: 200, metadata: {} }, { quantity: 1, subtotal: 100, metadata: { paquete: { pct: 0, base: 100 } } }]), { monto: 0, pct: 0, lista: 0 })
})
