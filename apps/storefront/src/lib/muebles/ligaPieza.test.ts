// Pruebas: `cd apps/storefront && bun test src/lib/muebles/ligaPieza.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { svgQR } from "@/lib/generador/qr"

import { PLANTILLAS, armar, estadoDe } from "./estudio"
import { NOMBRE_MAX, QR_ETIQUETA_MM, codigoDiseno, disenoDeCodigo, ligaPieza } from "./ligaPieza"

test("el diseño va y vuelve por la liga y arma exactamente el mismo mueble", () => {
  for (const pl of PLANTILLAS) {
    const base = estadoDe(pl.id)
    const variantes = [base, { ...base, nombre: "Clóset de Ñoño · niño", ancho: base.ancho - 37, alto: base.alto - 12, material: "melamina-nogal", grosor: 15, grosorReal: 15.4, repisas: Math.max(0, base.repisas - 1) }, { ...base, reglas: { holguraFrentes: 3, orillaCazoleta: 22.5 } }]
    for (const e of variantes) {
      const vuelta = disenoDeCodigo(codigoDiseno(e))
      assert.ok(vuelta, pl.id)
      assert.deepEqual(armar(vuelta).mueble.piezas, armar(e).mueble.piezas, `${pl.id}: mismas piezas`)
      assert.equal(vuelta.nombre, e.nombre.slice(0, NOMBRE_MAX))
    }
  }
})

test("un diseño sin cambios da un código corto, y la liga completa cabe en un QR de etiqueta", () => {
  const e = estadoDe("ropero")
  assert.ok(codigoDiseno(e).length < 40, codigoDiseno(e))
  const cargado = { ...e, nombre: "Ropero de la recámara principal de la casa", ancho: 1130, alto: 2210, fondo: 555, material: "melamina-nogal", grosor: 15, grosorReal: 15.4, divisiones: 2, reglas: { holguraFrentes: 3, holguraCorredera: 13, orillaCazoleta: 22.5, holguraRepisa: 2 } }
  const liga = ligaPieza("https://hetnacnc.com", "mx", cargado, 11, 12)
  assert.ok(liga.startsWith("https://hetnacnc.com/mx/embed/pieza?d=") && liga.endsWith("&i=11&n=12"))
  assert.ok(liga.length < 520, `la liga mide ${liga.length}`)
  // el QR sale y, en el caso más cargado, cada cuadro mide al menos 0.33 mm en la etiqueta
  const cuadros = Number(/viewBox="0 0 (\d+) /.exec(svgQR(liga, 90))![1])
  assert.ok(QR_ETIQUETA_MM / cuadros >= 0.33, `${cuadros} cuadros`)
})

test("un código roto, de otra cosa o con valores fuera de rango no truena ni arma disparates", () => {
  for (const malo of ["", "x", "%%%", "eyJwIjoxfQ", codigoDiseno(estadoDe("ropero")).slice(3)]) assert.equal(disenoDeCodigo(malo), null, malo)
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url")
  assert.equal(disenoDeCodigo(b64({ p: "no-existe" })), null)
  const raro = disenoDeCodigo(b64({ p: "ropero", c: { ancho: 99999, alto: -5, material: "<script>" }, r: { holguraFrentes: 50 } }))!
  const limites = PLANTILLAS.find((p) => p.id === "ropero")!.limites
  assert.ok(raro.ancho <= limites.ancho!.max && raro.alto >= limites.alto!.min)
  assert.equal(raro.material, estadoDe("ropero").material)
  assert.equal(raro.reglas?.holguraFrentes, 4)
})
