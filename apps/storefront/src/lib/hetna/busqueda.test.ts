import assert from "node:assert/strict"
import { test } from "node:test"

import { coincide, normalizar, paginasPara, puntaje, relevantes, terminos } from "./busqueda"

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

test("prueba 3: varias palabras con coincidencia parcial y relevancia", () => {
  const t = terminos("grabado laser regalo")
  const lista = [
    { id: "a", titulo: "Adorno navideño de corte láser", desc: "" },
    { id: "b", titulo: "Calavera decorativa", desc: "Corte láser en MDF" },
    { id: "c", titulo: "Fresa recta", desc: "Para router" },
  ]
  const r = relevantes(lista, t, (x) => puntaje([{ texto: x.titulo, peso: 3 }, { texto: x.desc, peso: 1 }], t)).map((x) => x.id)
  assert.deepEqual(r, ["a"], "el título pesa más que la descripción y lo irrelevante sale")
  // todas las palabras ganan a una sola
  const t2 = terminos("caja mdf")
  const l2 = [{ titulo: "Caja de MDF" }, { titulo: "Caja de pino" }, { titulo: "Lámina MDF" }]
  assert.deepEqual(relevantes(l2, t2, (x) => puntaje([{ texto: x.titulo, peso: 3 }], t2)).map((x) => x.titulo), ["Caja de MDF"])
  assert.equal(relevantes(l2, terminos("zzzz"), (x) => puntaje([{ texto: x.titulo, peso: 3 }], terminos("zzzz"))).length, 0)
})

test("prueba 3: ayuda y sinónimos en inglés", () => {
  const hrefs = (q: string) => paginasPara(q).map((p) => p.href)
  assert.ok(hrefs("free g-code generator").includes("/cam/subir"), "g-code en inglés")
  assert.ok(hrefs("generador de cajas").includes("/disenar/cajas"), "cajas")
  assert.ok(hrefs("box generator").includes("/disenar/cajas"), "box")
  assert.ok(hrefs("factura CFDI").includes("/contacto?tema=factura"), "factura")
  assert.ok(hrefs("invoice").includes("/contacto?tema=factura"), "invoice")
  assert.ok(hrefs("whatsapp").includes("/contacto"), "whatsapp")
  assert.ok(hrefs("donde esta mi pedido").includes("/rastrear"), "pedido")
  assert.ok(hrefs("track order").includes("/rastrear"), "track")
  assert.ok(hrefs("envio monterrey").includes("/servicios/envios-hetna"), "envío + ciudad")
  assert.ok(hrefs("shipping to USA").includes("/servicios/envios-hetna"), "shipping")
  assert.ok(hrefs("comprar creditos").includes("/user/creditos"), "créditos")
  assert.ok(hrefs("precio plan cotizador taller").includes("/servicios/cotizador-cnc"), "planes")
  assert.ok(hrefs("devoluciones").includes("/devoluciones"), "devoluciones")
})

test("ronda 4: relevancia mínima con varias palabras", () => {
  const t = terminos("letrero acrílico con luz")
  const lista = [
    { id: "calavera", titulo: "Calavera con huesos cruzados", etiquetas: "SVG", desc: "Ideal para cortar en acrílico" },
    { id: "cruz", titulo: "Cruz ornamental de lazos", etiquetas: "acrílico", desc: "" },
    { id: "letrero", titulo: "Letrero LED de acrílico", etiquetas: "", desc: "" },
  ]
  const punt = (x: (typeof lista)[number]) =>
    puntaje([{ texto: x.titulo, peso: 3 }, { texto: x.etiquetas, peso: 2 }, { texto: x.desc, peso: 1 }], t)
  assert.deepEqual(relevantes(lista, t, punt).map((x) => x.id), ["letrero"])
  // Sin el letrero, lo suelto no sale: mejor 0 con salida a cotizar
  assert.deepEqual(relevantes(lista.slice(0, 2), t, punt), [])
  // Sinónimos de letrero y de luz
  assert.ok(coincide("Anuncio luminoso para negocio", "letrero con luz"))
  assert.ok(coincide("Señalética de acrílico", "letrero acrilico"))
})

test("ronda 4: ayuda para contacto, devoluciones y factura", () => {
  const primero = (q: string) => paginasPara(q)[0]?.href
  assert.equal(primero("como devuelvo mi pedido"), "/devoluciones")
  assert.equal(primero("devolucion"), "/devoluciones")
  assert.ok(!paginasPara("como devuelvo mi pedido").some((p) => p.href === "/rastrear"))
  assert.ok(paginasPara("hablar con una persona").some((p) => p.href === "/contacto"))
  assert.ok(paginasPara("contacto").some((p) => p.href === "/contacto"))
  assert.equal(primero("factura"), "/contacto?tema=factura")
})

test("ronda 4: enlace a cotizar desde la búsqueda", async () => {
  const { enlaceCotizar } = await import("./busqueda")
  const u = new URL(`https://x${enlaceCotizar("letrero acrílico con luz")}`)
  assert.equal(u.pathname, "/cotizar")
  assert.equal(u.searchParams.get("descripcion"), "letrero acrílico con luz")
  assert.equal(u.searchParams.get("servicio"), "Corte láser")
  assert.equal(new URL(`https://x${enlaceCotizar("mueble de mdf")}`).searchParams.get("servicio"), "Corte CNC")
  assert.equal(enlaceCotizar(""), "/cotizar")
})
