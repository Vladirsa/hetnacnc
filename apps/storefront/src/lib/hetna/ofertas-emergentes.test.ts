import assert from "node:assert/strict"
import { test } from "node:test"

import { ofertaPara } from "./ofertas-emergentes"

const clave = (p: string) => ofertaPara(p)?.clave ?? null

test("cada sección tiene su oferta", () => {
  assert.equal(clave("/mx"), "cotizar")
  assert.equal(clave("/mx/products/inserto-ccmt"), "bienvenida")
  assert.equal(clave("/mx/talleres/unete"), "fundadores")
  assert.equal(clave("/mx/trabajos"), "fundadores")
  assert.equal(clave("/mx/herramientas-cnc"), "cotizador")
  assert.equal(clave("/mx/servicios/cotizador-cnc"), "cotizador")
  assert.equal(clave("/mx/servicios/corte-laser"), "cotizar")
  assert.equal(clave("/mx/disenar/imagen-a-3d"), "estudio3d")
  assert.equal(clave("/mx/talleres/taller-x"), "cotizar")
})

test("nunca en carrito, pago, cuenta ni fuera de México", () => {
  for (const p of ["/mx/cart", "/mx/checkout", "/mx/user/orders", "/mx/login", "/mx/cotizar", "/us/products/x", "/es/products/x"]) assert.equal(clave(p), null, p)
})
