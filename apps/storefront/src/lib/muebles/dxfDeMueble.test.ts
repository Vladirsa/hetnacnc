// Pruebas: `cd apps/storefront && bun test src/lib/muebles/dxfDeMueble.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { dibujo } from "@/lib/generador/geo2d"
import { hojasParaFabricar } from "@/lib/generador/hojasFabricar"
import { dibujoDXF, leerDXF } from "@/lib/generador/vectores"

import { grosorDelNombre, leerDxfDeMueble } from "./dxfDeMueble"
import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"
import { hojasParaCam } from "./hojasCam"
import { trabajoDeHoja } from "./trabajoCam"

const OP = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }

test("el DXF descargado, subido a mano, da las mismas operaciones que «Al CAM»", () => {
  for (const pl of PLANTILLAS) {
    const { mueble } = armar(estadoDe(pl.id)), a = acomodarMueble(mueble, OP)
    const buenas = hojasParaCam(mueble, a), r = leerDxfDeMueble(leerDXF(dibujoDXF(dibujo(a.trazos))).trazos, "x.dxf")!
    assert.equal(r.hojas.length, buenas.length, pl.id)
    assert.deepEqual(r.otras, [], pl.id)
    r.hojas.forEach((h, i) => {
      const b = buenas[i], o = { nombre: "x", fresa: 6, parada: true }
      assert.deepEqual([h.piezas, Math.round(h.largo), Math.round(h.ancho)], [b.piezas, Math.round(b.largo), Math.round(b.ancho)], `${pl.id} ${i}`)
      assert.deepEqual(trabajoDeHoja({ ...h, grosor: b.grosor }, o).ops, trabajoDeHoja(b, o).ops, `${pl.id} ${i}`)
      assert.ok(h.hondo <= b.grosor)
    })
  }
})

test("el DXF de una sola hoja se reconoce y toma el grosor del nombre", () => {
  const { mueble } = armar(estadoDe("ropero"))
  const fs = hojasParaFabricar(mueble.piezas, { proyecto: "Ropero", numeros: true }).archivos.filter((f) => f.nombre.endsWith(".dxf"))
  assert.ok(fs.length > 1)
  for (const f of fs) {
    const r = leerDxfDeMueble(leerDXF(f.contenido).trazos, f.nombre)
    assert.ok(r, f.nombre) // también la del fondo, que sólo trae perfiles y números
    assert.equal(r.hojas.length, 1, f.nombre)
    assert.ok(r.grosorNombre > 0, f.nombre)
    for (const t of r.hojas[0].trazos) for (const [x, y] of t.pts) assert.ok(x >= 9.9 && y >= 9.9, f.nombre)
  }
})

test("un dibujo que no es de mueble pasa sin que se le diga nada", () => {
  const cuadro = (capa: string): Parameters<typeof leerDxfDeMueble>[0] => [{ pts: [[0, 0], [100, 0], [100, 50], [0, 50]], cerrado: true, capa }]
  for (const c of ["corte", "0", "grabado", "BARRENOS"]) assert.equal(leerDxfDeMueble(cuadro(c), "a.dxf"), null)
})

test("piezas en fila, sin acomodar: no se ofrece ninguna hoja", () => {
  const r = leerDxfDeMueble([
    { pts: [[0, 0], [2900, 0], [2900, 400], [0, 400]], cerrado: true, capa: "corte" },
    { pts: [[10, 10], [18, 10], [18, 18]], cerrado: true, capa: "BARRENO_D8_P11_ARRIBA" },
  ], "a.dxf")!
  assert.deepEqual([r.sinAcomodar, r.hojas.length], [true, 0])
})

test("las capas que no se conocen se dicen", () => {
  const r = leerDxfDeMueble([
    { pts: [[0, 0], [500, 0], [500, 400], [0, 400]], cerrado: true, capa: "corte" },
    { pts: [[50, 50], [58, 50], [58, 58]], cerrado: true, capa: "BARRENO_D8_P13_5_ARRIBA" },
    { pts: [[90, 50], [98, 50], [98, 58]], cerrado: true, capa: "MI_CAPA" },
  ], "a.dxf")!
  assert.deepEqual([r.otras, r.hojas[0].hondo, r.hojas[0].piezas], [["MI_CAPA"], 13.5, 1])
})

test("grosor en el nombre", () => {
  for (const [n, g] of [["ropero-melamina-blanca-18-mm-hoja-1-de-4.dxf", 18], ["mdf 15mm.dxf", 15], ["x-17-6-mm-hoja-1.dxf", 17.6], ["hdf-3-mm.dxf", 3], ["ropero-2440x1220.dxf", 0], ["mueble-600-mm.dxf", 0], ["ropero.dxf", 0]] as const) assert.equal(grosorDelNombre(n), g, n)
})
