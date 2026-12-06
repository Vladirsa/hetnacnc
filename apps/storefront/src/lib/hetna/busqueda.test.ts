import assert from "node:assert/strict"
import { test } from "node:test"

import { coincide, normalizar, paginasPara } from "./busqueda"

test("sin acentos ni mayúsculas", () => {
  assert.equal(normalizar("Corte LÁSER, Diseño"), "corte laser diseno")
  assert.ok(coincide("Corte láser en MDF", "laser"))
  assert.ok(coincide("Acrílico transparente", "ACRILICO"))
})

test("sinónimos y plurales", () => {
  assert.ok(coincide("Router CNC 1325", "fresadora"))
  assert.ok(coincide("Fresa recta 1/4", "fresas"))
  assert.ok(coincide("Tablero de fibrofácil", "mdf"))
  assert.ok(coincide("Caja de MDF para láser", "una caja de mdf"))
  assert.ok(!coincide("Caja de pino", "caja mdf"))
  assert.ok(!coincide("Cualquier cosa", ""))
})

test("encuentra herramientas, servicios y ayuda", () => {
  const hrefs = (q: string) => paginasPara(q).map((p) => p.href)
  assert.ok(hrefs("g-code").includes("/cam/subir"), "gcode")
  assert.ok(hrefs("calculadora").includes("/calculadora-cnc"), "calculadora")
  assert.ok(hrefs("corte laser").includes("/categories/corte-laser"), "láser")
  assert.ok(hrefs("plasma").includes("/categories/corte-plasma"), "plasma")
  assert.ok(hrefs("torno").length > 0, "torno")
  assert.ok(hrefs("devoluciones").includes("/devoluciones"), "devoluciones")
  assert.ok(hrefs("envios").includes("/servicios/envios-hetna"), "envíos")
  assert.ok(hrefs("preguntas frecuentes").includes("/preguntas-frecuentes"), "faq")
  assert.ok(hrefs("cotizar").includes("/cotizar"), "cotizar")
  assert.equal(paginasPara("zzzz").length, 0)
})
