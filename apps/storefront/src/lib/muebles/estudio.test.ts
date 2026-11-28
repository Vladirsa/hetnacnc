// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/muebles/estudio.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { listaCorte } from "@/lib/generador/planosTaller"

import { PLANTILLAS, acomodarMueble, arbol, areaM2, armar, estadoDe, estadoValido, paqueteMaquila } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8, margen: 10, conVeta: false, etiquetas: false }

test("cada plantilla arma un mueble sin errores, con sus medidas, y cabe en hojas", () => {
  for (const p of PLANTILLAS) {
    const e = estadoDe(p.id)
    const { mueble } = armar(e)
    assert.deepEqual(mueble.errores, [], p.id)
    assert.ok(mueble.piezas.length >= 5, p.id)
    assert.ok(Math.abs(mueble.medidas.ancho - e.ancho) <= 1, `${p.id} ancho ${mueble.medidas.ancho}`)
    assert.ok(Math.abs(mueble.medidas.alto - e.alto) <= 1, `${p.id} alto ${mueble.medidas.alto}`)
    const a = acomodarMueble(mueble, HOJA)
    assert.deepEqual(a.noCaben, [], p.id)
    assert.equal(a.piezas, mueble.piezas.length, p.id)
    assert.ok(a.hojas.length >= 1 && a.aprovechamiento > 0 && a.aprovechamiento <= 1, p.id)
    // el árbol lista cada pieza una sola vez
    assert.equal(arbol(mueble).reduce((t, g) => t + g.piezas.length, 0), mueble.piezas.length, p.id)
  }
})

test("en los límites de cada plantilla el mueble sigue saliendo bien", () => {
  for (const p of PLANTILLAS)
    for (const k of ["min", "max"] as const) {
      const e = { ...estadoDe(p.id), ancho: p.limites.ancho[k], alto: p.limites.alto[k], fondo: p.limites.fondo[k] }
      const { mueble } = armar(e)
      assert.deepEqual(mueble.errores, [], `${p.id} ${k}`)
      assert.ok(mueble.piezas.length >= 5, `${p.id} ${k}`)
    }
})

test("cambiar una medida cambia las piezas; más repisas, más piezas", () => {
  const e = estadoDe("ropero")
  const a = armar(e).mueble, b = armar({ ...e, ancho: e.ancho + 200 }).mueble
  assert.ok(areaM2(b) > areaM2(a))
  assert.ok(armar({ ...e, repisas: e.repisas + 2 }).mueble.piezas.length > a.piezas.length)
  assert.ok(armar({ ...estadoDe("comoda"), cajones: 5 }).mueble.piezas.length > armar({ ...estadoDe("comoda"), cajones: 3 }).mueble.piezas.length)
})

test("estado guardado: se acota a la plantilla y se rechaza lo que no es", () => {
  assert.equal(estadoValido(null), null)
  assert.equal(estadoValido({ plantilla: "no-existe" }), null)
  const e = estadoValido({ plantilla: "buro", ancho: 99999, alto: -5, frente: "esquinero", grosor: 7, union: "dedos", material: "inventado" })!
  assert.equal(e.ancho, 700)
  assert.equal(e.alto, 350)
  assert.equal(e.frente, "cajones")
  assert.equal(e.grosor, 18)
  assert.equal(e.union, "minifix")
  assert.equal(e.material, "melamina-nogal")
})

test("paquete para maquila: un DXF por pieza distinta y las cantidades suman todas las piezas", () => {
  const { mueble } = armar(estadoDe("comoda"))
  const paq = paqueteMaquila(mueble, "Cómoda", ["2 hojas de Melamina roble 18 mm"])
  assert.equal(paq.piezas.length, listaCorte(mueble).length)
  assert.equal(paq.piezas.reduce((t, p) => t + (p.cantidad || 1), 0), mueble.piezas.length)
  assert.ok(paq.piezas.every((p) => typeof p.contenido === "string" && p.contenido.includes("POLYLINE")))
  assert.ok(paq.nota!.includes("Cómoda") && paq.nota!.length <= 900)
})

test("cada pieza lleva como índice su lugar en la lista (la vista 3D la resalta con ese número)", () => {
  for (const p of PLANTILLAS) {
    const { mueble } = armar(estadoDe(p.id))
    assert.deepEqual(
      mueble.piezas.map((x) => x.indice),
      mueble.piezas.map((_, i) => i),
      p.id
    )
    assert.equal(mueble.tablerosFinales.length, mueble.piezas.length, p.id)
  }
})
