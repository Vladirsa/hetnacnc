import assert from "node:assert/strict"
import { test } from "node:test"

import { agregadoReciente, hayBusqueda, ofertaPara } from "./ofertas-emergentes"

// 1 de marzo: ninguna temporada de México corriendo
const SIN_TEMPORADA = new Date(2026, 2, 1)
const clave = (p: string, hoy = SIN_TEMPORADA) => ofertaPara(p, hoy)?.clave ?? null

test("cada sección tiene su oferta", () => {
  assert.equal(clave("/mx"), "cotizar")
  assert.equal(clave("/mx/categories/adornos"), "bienvenida")
  assert.equal(clave("/mx/sell-in-mexico"), "fundadores")
  assert.equal(clave("/mx/trabajos"), "fundadores")
  assert.equal(clave("/mx/calculadora-cnc"), null)
  assert.equal(clave("/mx/cotizador"), "cotizador")
  assert.equal(clave("/mx/herramientas-cnc"), null)
  assert.equal(clave("/mx/laboratorio-cam"), null)
  assert.equal(clave("/mx/servicios/cotizador-cnc"), null)
  assert.equal(clave("/mx/servicios/corte-laser"), "cotizar")
  assert.equal(clave("/mx/disenar/imagen-a-3d"), null)
  assert.equal(clave("/mx/disenar"), null)
})

test("nunca en carrito, pago, cuenta ni fuera de México", () => {
  for (const p of ["/mx/cart", "/mx/checkout", "/mx/user/orders", "/mx/login", "/mx/cotizar", "/us/talleres/unete", "/co/herramientas-cnc"]) assert.equal(clave(p), null, p)
})

test("en temporada, tienda e inicio muestran la de la fecha de su país", () => {
  const nov30 = new Date(2026, 10, 30)
  assert.equal(clave("/mx/tienda", nov30), "temporada_mx_navidad_2026")
  assert.equal(clave("/us", nov30), "temporada_us_navidad_2026")
  assert.equal(clave("/mx/calculadora-cnc", nov30), null)
  assert.match(ofertaPara("/co/categories", nov30)?.liga || "", /^\/co\/categories\?query=navidad$/)
})

test("nunca en ayuda, legales, vendedor ni donde ya hay franja de fundadores", () => {
  for (const p of [
    "/mx/talleres/unete",
    "/mx/talleres/fundadores",
    "/mx/preguntas-frecuentes",
    "/mx/contacto",
    "/mx/devoluciones",
    "/mx/aviso-de-privacidad",
    "/mx/terminos-y-condiciones",
    "/mx/terminos-vendedores",
    "/mx/quienes-somos",
    "/mx/reclamaciones",
    "/mx/formas-de-pago",
    "/mx/servicios/envios-hetna",
    "/mx/sellers/hetna-cnc",
    "/mx/user/orders",
    "/mx/register",
  ])
    assert.equal(clave(p, new Date(2026, 11, 6)), null, p)
})

test("con búsqueda en la URL no sale ninguna", () => {
  assert.equal(hayBusqueda("?query=grabado"), true)
  assert.equal(hayBusqueda("query=%20"), false)
  assert.equal(hayBusqueda("?q=router"), true)
  assert.equal(hayBusqueda(""), false)
  assert.equal(ofertaPara("/mx/categories", new Date(2026, 11, 6), "?query=letrero"), null)
  assert.equal(ofertaPara("/mx/categories", SIN_TEMPORADA, "?query=letrero"), null)
})

test("categorías de servicio para empresas: ninguna (ronda 4: se comía el toque en las FAQ)", () => {
  const dic6 = new Date(2026, 11, 6)
  for (const p of ["/mx/categories/maquila", "/mx/categories/maquinado-cnc", "/mx/categories/maquinado-4-y-5-ejes", "/mx/categories/torneado-cnc", "/mx/categories/corte-plasma", "/mx/categories/produccion-por-volumen"])
    assert.equal(clave(p, dic6), null, p)
  assert.equal(clave("/us/categories/maquila", dic6), null)
  assert.equal(clave("/mx/categories/adornos", dic6), "temporada_mx_navidad_2026")
  assert.equal(clave("/mx/categories", dic6), "temporada_mx_navidad_2026")
})

test("ronda 4: nunca en ficha de producto, talleres ni la página de cuenta sin sesión", () => {
  const dic6 = new Date(2026, 11, 6)
  for (const p of ["/mx/products/celosia-hexagonal", "/mx/talleres", "/mx/talleres/taller-x", "/mx/talleres/directorio", "/mx/sin-cuenta"]) {
    assert.equal(clave(p, dic6), null, p)
    assert.equal(clave(p), null, p)
  }
})

test("15 s después de agregar al carrito no sale ninguna", () => {
  const ahora = 1_000_000
  assert.equal(agregadoReciente(String(ahora - 2000), ahora), true)
  assert.equal(agregadoReciente(ahora - 14_999, ahora), true)
  assert.equal(agregadoReciente(ahora - 15_000, ahora), false)
  assert.equal(agregadoReciente(null, ahora), false)
  assert.equal(agregadoReciente("basura", ahora), false)
})
