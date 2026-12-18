import assert from "node:assert/strict"
import { test } from "node:test"
import { documentoNuevo, rectangulo, linea } from "./geometria"
import { pixelesPara, svgDeDocumento, vectorDegradado } from "./imagen"

test("a 300 ppp, 100 mm son 1181 px", () => {
  const p = pixelesPara(100, 50, 300)
  assert.equal(p.w, 1181)
  assert.equal(p.h, 591)
  assert.equal(p.recortado, false)
})

test("una hoja enorme se recorta al límite y avisa", () => {
  const p = pixelesPara(2000, 1000, 300)
  assert.equal(p.recortado, true)
  assert.ok(p.w <= 12000 && p.pppReal < 300)
})

test("degradado: 0° va de izquierda a derecha, 90° de abajo hacia arriba", () => {
  assert.deepEqual(vectorDegradado(0), { x1: 0, y1: 0.5, x2: 1, y2: 0.5 })
  const v = vectorDegradado(90)
  assert.equal(v.x1, 0.5)
  assert.equal(v.y1, 0)
  assert.equal(v.y2, 1)
})

test("el SVG lleva el degradado, no lleva fondo si es transparente y no incluye capas ocultas", () => {
  const d = documentoNuevo()
  const r = { ...rectangulo(0, 0, 20, 10, 0, "guia"), relleno: "#ff0000", degradado: { c2: "#0000ff", angulo: 0 } }
  const oculta = linea([[0, 0], [5, 5]], false, "oculta")
  d.capas.push({ id: "oculta", nombre: "x", color: "#123456", visible: false, maquinar: false })
  d.formas.push(r, linea([[0, 0], [20, 10]], false, "corte"), oculta)
  const out = svgDeDocumento(d, { margen: 1 })!
  assert.ok(out.svg.includes("linearGradient") && out.svg.includes("url(#deg0)"))
  assert.ok(!out.svg.includes("<rect"), "sin fondo")
  assert.ok(!out.svg.includes("#123456"))
  assert.equal(out.ancho, 22)
  assert.ok(svgDeDocumento(d, { fondo: "#ffffff" })!.svg.includes("<rect"))
})

test("pngConPPP agrega el trozo pHYs con 300 ppp justo después de IHDR", async () => {
  const { pngConPPP } = await import("./imagen")
  // PNG mínimo de 1x1
  const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"))
  const out = pngConPPP(png, 300)
  assert.equal(out.length, png.length + 21)
  const dv = new DataView(out.buffer)
  assert.equal(String.fromCharCode(...out.subarray(37, 41)), "pHYs")
  assert.equal(dv.getUint32(41), 11811) // 300 ppp en píxeles por metro
  assert.equal(String.fromCharCode(...out.subarray(out.length - 8, out.length - 4)), "IEND")
})
