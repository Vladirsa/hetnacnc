// Pruebas: `cd apps/storefront && bun test src/lib/generador/presupuestoImagen.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { armar, estadoDe } from "@/lib/muebles/estudio"

import { htmlPresupuesto } from "./planosTaller"

const base = { cliente: "Ana", taller: "Taller", telefono: "", material: 1000, manoObra: 500, margen: 30, iva: true, vigencia: 15, anticipo: 50, entrega: "10 días", nota: "", desglose: false }
const doc = () => ({ nombre: "Ropero", m: armar(estadoDe("ropero")).mueble, union: "Minifix" })
const PNG = "data:image/png;base64,iVBORw0KGgo="

test("la propuesta lleva la foto del mueble cuando viene de la propia herramienta", () => {
  const h = htmlPresupuesto(doc(), { ...base, imagen: PNG })
  assert.ok(h.includes(`<img src="${PNG}"`))
  assert.ok(h.indexOf("<img") < h.indexOf("Importe"), "la foto va antes del importe")
})

test("sin foto, o con una dirección que no es una imagen propia, el documento sale como antes", () => {
  const sin = htmlPresupuesto(doc(), base).replace(/P-[A-Z0-9]+/g, "P-X")
  assert.ok(!sin.includes("<img"))
  for (const mala of ["https://otro.sitio/foto.png", "javascript:alert(1)", 'data:image/png;base64,AAA"><script>x</script>', "data:text/html;base64,AAAA", ""]) {
    assert.equal(htmlPresupuesto(doc(), { ...base, imagen: mala }).replace(/P-[A-Z0-9]+/g, "P-X"), sin, mala)
  }
})
