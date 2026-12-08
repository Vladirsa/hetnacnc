import { test } from "bun:test"
import assert from "node:assert/strict"

import { comentarioEnIdioma, fraseArchivo, lineaEstimado, opcionArchivoInicial } from "./solicitud-texto"
import { cuRangoConIva, precioConExtra, precioParaMostrar } from "./precio-mostrar"

const fmt = (n: number) => "$" + Math.round(n)

test("ronda 11: sin archivo real no se marca 'archivo profesional'", () => {
  assert.equal(opcionArchivoInicial({ medidas: "600 × 400 mm" }), "Sólo tengo medidas")
  assert.equal(opcionArchivoInicial({ archivos: [], medidas: "1 × 1 mm" }), "Sólo tengo medidas")
  assert.equal(opcionArchivoInicial({ archivo: "/mx/disenar/x.dxf" }), "Tengo archivo profesional")
  assert.equal(opcionArchivoInicial({ archivos: [{}] }), "Tengo archivo profesional")
  assert.equal(fraseArchivo(false), "Sin archivo por ahora; las medidas van arriba.")
})

test("ronda 11: el comentario lleva el mismo total y c/u con IVA que el estimado", () => {
  const v = precioParaMostrar({ min: 540, max: 730, total: 635 }, 10)
  const t = lineaEstimado(v, fmt)
  assert.ok(t.includes("≈ " + fmt(v.totalConIva) + " MXN en total"))
  assert.ok(t.includes("≈ " + fmt(v.cuConIva) + " por pieza"))
  assert.ok(!/sin IVA/.test(t))
})

test("ronda 11: con LED el total y el c/u incluyen el LED", () => {
  const est = { min: 5000, max: 7000, total: 6000 }
  const led = { min: 6700, max: 16400 }
  const sin = precioParaMostrar(est, 10)
  const con = precioConExtra(est, led, 10)
  assert.ok(con.totalConIva > sin.totalConIva)
  assert.equal(Math.round(con.totalConIva), Math.round((6000 + 11550) * 1.16))
  assert.equal(Math.round(con.cuConIva), Math.round(con.totalConIva / 10))
  const t = lineaEstimado(con, fmt, precioParaMostrar(led, 10))
  assert.ok(t.includes("Incluye LED"))
  const en = comentarioEnIdioma("10 piezas de Acrílico 3 mm en Corte láser. " + t, true)
  assert.ok(en.includes("Acrylic 3 mm on laser cutting"), en)
  assert.ok(!/con IVA|piezas|Incluye/.test(en), en)
})

test("ronda 11: c/u de maquinado como rango si el rango es ancho", () => {
  const r = cuRangoConIva(19652, 48828, 200)
  assert.equal(r.ancho, true)
  assert.ok(r.min < r.centro && r.centro < r.max)
  assert.equal(cuRangoConIva(100, 120, 1).ancho, false)
})
