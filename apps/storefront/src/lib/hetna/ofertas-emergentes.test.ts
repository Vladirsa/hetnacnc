import assert from "node:assert/strict"
import { test } from "node:test"

import { ofertaPara } from "./ofertas-emergentes"

// 1 de marzo: ninguna temporada de México corriendo
const SIN_TEMPORADA = new Date(2026, 2, 1)
const clave = (p: string, hoy = SIN_TEMPORADA) => ofertaPara(p, hoy)?.clave ?? null

test("cada sección tiene su oferta", () => {
  assert.equal(clave("/mx"), "cotizar")
  assert.equal(clave("/mx/products/inserto-ccmt"), "bienvenida")
  assert.equal(clave("/mx/talleres/unete"), "fundadores")
  assert.equal(clave("/mx/trabajos"), "fundadores")
  assert.equal(clave("/mx/calculadora-cnc"), "cotizador")
  assert.equal(clave("/mx/herramientas-cnc"), null)
  assert.equal(clave("/mx/laboratorio-cam"), null)
  assert.equal(clave("/mx/servicios/cotizador-cnc"), null)
  assert.equal(clave("/mx/servicios/corte-laser"), "cotizar")
  assert.equal(clave("/mx/disenar/imagen-a-3d"), "estudio3d")
  assert.equal(clave("/mx/talleres/taller-x"), "cotizar")
})

test("nunca en carrito, pago, cuenta ni fuera de México", () => {
  for (const p of ["/mx/cart", "/mx/checkout", "/mx/user/orders", "/mx/login", "/mx/cotizar", "/us/talleres/unete", "/co/herramientas-cnc"]) assert.equal(clave(p), null, p)
})

test("en temporada, tienda e inicio muestran la de la fecha de su país", () => {
  const nov30 = new Date(2026, 10, 30)
  assert.equal(clave("/mx/products/x", nov30), "temporada_mx_navidad_2026")
  assert.equal(clave("/us", nov30), "temporada_us_navidad_2026")
  assert.equal(clave("/mx/calculadora-cnc", nov30), "cotizador")
  assert.match(ofertaPara("/co/categories", nov30)?.liga || "", /^\/co\/categories\?query=navidad$/)
})
