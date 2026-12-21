import { test } from "node:test"
import assert from "node:assert/strict"
import { RESPUESTAS_INICIALES as R0, descripcionSolicitud, hojasDe, materialTexto, preguntas, procesoDe, queDePagina, respuestasEscribirYo, type Respuestas } from "./asistente"

const r = (x: Partial<Respuestas>): Respuestas => ({ ...R0, ...x })

test("celosía de afuera sin saber material: acero cal. 14 con láser de fibra", () => {
  const x = r({ que: "celosia", lugar: "afuera", material: "no_se", grosor: "no_se", tamano: "muy_grande", cantidad: 2 })
  assert.equal(materialTexto(x), "Acero al carbón Calibre 14 (1.9 mm)")
  const p = procesoDe(x)
  assert.equal(p.servicio, "Corte láser")
  assert.equal(p.maquina, "Láser de fibra")
  assert.match(hojasDe(x) || "", /2 hojas/)
})

test("placa gruesa de metal va a plasma", () => {
  assert.equal(procesoDe(r({ que: "metal", material: "acero", grosor: "14" })).servicio, "Corte plasma")
})

test("MDF delgado chico va a láser; grueso a router; tallado a fresado", () => {
  assert.equal(procesoDe(r({ que: "figura", forma: "recorte", material: "mdf", grosor: "3", tamano: "chico" })).maquina, "Láser CO2")
  assert.equal(procesoDe(r({ que: "mueble", material: "mdf", grosor: "18", tamano: "grande" })).servicio, "Corte CNC")
  assert.equal(procesoDe(r({ que: "relieve", material: "madera" })).servicio, "Fresado de madera")
})

test("sin material ni recomendación: sin servicio (le llega a todos)", () => {
  const x = r({ que: "otro", forma: "no_se", material: "no_se" })
  assert.equal(procesoDe(x).servicio, undefined)
  assert.ok(descripcionSolicitud(x).includes("Que el taller recomiende"))
})

test("las preguntas se adaptan: grabado no pide grosor ni tamaño; 3D no pide material", () => {
  assert.deepEqual(preguntas(r({ que: "grabado", material: "madera" })), ["que", "material", "cantidad", "idea", "datos"])
  assert.ok(!preguntas(r({ que: "impresion3d" })).includes("material"))
  assert.ok(preguntas(r({ que: "letrero" })).includes("lugar"))
})

test("con archivo medido no se pregunta el tamaño y se dice de dónde salieron las medidas", () => {
  const x = r({ que: "celosia", lugar: "adentro", material: "mdf", grosor: "6", tamano: "medidas", ancho: "60", alto: "120", medidasArchivo: true })
  assert.ok(!preguntas(x).includes("tamano"))
  assert.ok(descripcionSolicitud(x).includes("60 × 120 cm (de su archivo)"))
  // sin medidas válidas sí se pregunta
  assert.ok(preguntas({ ...x, ancho: "" }).includes("tamano"))
})

test("si entró por la página de plasma, el metal delgado se queda en plasma (no láser); madera no", () => {
  const x = r({ que: "celosia", lugar: "afuera", material: "acero", grosor: "c14", servicioPagina: "Corte plasma" })
  assert.equal(procesoDe(x).maquina, "Plasma CNC")
  assert.equal(procesoDe(x).servicio, "Corte plasma")
  assert.equal(procesoDe({ ...x, servicioPagina: undefined }).maquina, "Láser de fibra")
  assert.notEqual(procesoDe({ ...x, material: "mdf", grosor: "6" }).maquina, "Plasma CNC")
  assert.ok(procesoDe({ ...x, que: "grabado" }).maquina.startsWith("Láser"))
})

test("la página de entrada que ya dice qué quiere salta la primera pregunta", () => {
  assert.equal(queDePagina("Impresión 3D"), "impresion3d")
  assert.equal(queDePagina("Corte plasma"), "metal")
  assert.equal(queDePagina("Corte láser"), null)
  assert.equal(queDePagina("Corte CNC"), null)
  assert.equal(queDePagina(undefined), null)
})

test("«Mejor lo escribo yo» llega directo a la descripción y respeta lo ya elegido", () => {
  const x = respuestasEscribirYo(r({}))
  assert.equal(x.que, "otro")
  assert.ok(preguntas(x).indexOf("idea") > 0)
  const y = respuestasEscribirYo(r({ que: "letrero", material: "acrilico" }))
  assert.equal(y.que, "letrero")
  assert.equal(y.material, "acrilico")
  assert.equal(y.forma, "no_se")
  // sigue siendo una solicitud válida: pregunta cantidad, idea y datos
  assert.deepEqual(preguntas(y).slice(-3), ["cantidad", "idea", "datos"])
})
