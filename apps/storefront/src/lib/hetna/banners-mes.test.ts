import assert from "node:assert/strict"
import { test } from "node:test"

import { BANNERS_DEL_ANIO, bannersDelMes } from "./banners-mes"

test("los 12 meses tienen sus 2 banners con liga interna", () => {
  for (let m = 1; m <= 12; m++) {
    const par = BANNERS_DEL_ANIO[m]
    assert.equal(par.length, 2, `mes ${m}`)
    for (const b of par) {
      assert.match(b.liga, /^\/[^/]/, `mes ${m}: ${b.liga}`)
      assert.ok(b.titulo && b.texto && b.boton, `mes ${m}`)
      // Sólo descuentos que existen: ningún porcentaje inventado
      assert.doesNotMatch(`${b.titulo} ${b.texto}`, /\d+\s*%/, `mes ${m}`)
    }
  }
})

test("toma el mes de México", () => {
  assert.equal(bannersDelMes(new Date("2026-12-01T05:00:00Z"))[0].etiqueta, "Fin de año") // 30 nov, 23:00 en CDMX
  assert.equal(bannersDelMes(new Date("2026-12-01T07:00:00Z"))[0].etiqueta, "Navidad")
})
