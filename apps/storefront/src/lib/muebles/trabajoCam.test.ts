// Pruebas: `cd apps/storefront && bun test src/lib/muebles/trabajoCam.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { anchoDeRanura, operacionesDeCapas } from "@/lib/cam/operaciones-de-capas"
import { leerDXF } from "@/lib/generador/vectores"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"
import { MAX_OPS, fresaDeSeparacion, trabajoDeHoja } from "./trabajoCam"
import { hojaParada, hojasDeDibujo, hojasParaCam, piezaParaCam } from "./hojasCam"

const OP = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }
const de = (id: string, cambio = {}) => {
  const { mueble } = armar({ ...estadoDe(id), ...cambio })
  return { mueble, a: acomodarMueble(mueble, OP) }
}
const area = (p: [number, number][]) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2

test("cada hoja sale sola, completa y dentro de sus medidas, en todos los muebles", () => {
  for (const pl of PLANTILLAS) {
    const { mueble, a } = de(pl.id)
    const hs = hojasParaCam(mueble, a)
    assert.equal(hs.length, a.hojas.length, pl.id)
    assert.equal(hs.reduce((s, h) => s + h.piezas, 0), a.piezas, pl.id)
    for (const h of hs)
      for (const v of [h, hojaParada(h)])
        for (const t of v.trazos) for (const [x, y] of t.pts) assert.ok(x > 0 && y > 0 && x < v.largo && y < v.ancho, `${pl.id} ${h.nombre}: ${x}, ${y}`)
  }
})

test("las operaciones: barrenos y ranuras primero, el perfil al final con pestañas, cada una a su profundidad", () => {
  const { mueble, a } = de("ropero")
  const t = trabajoDeHoja(hojasParaCam(mueble, a)[0], { nombre: "ropero", fresa: 6, parada: true })
  assert.deepEqual(t.ops.map((o) => [o.tipo, o.diametro, o.profundidad]), [["barrenado", "5", "12"], ["barrenado", "8", "11"], ["barrenado", "8", "12"], ["cajeado", "3.175", "8"], ["cajeado", "6", "13.5"], ["corte", "6", "18"]])
  assert.ok(t.ops[t.ops.length - 1].pestanas)
  assert.deepEqual([t.espesor, t.origen, t.archivo], ["18", false, "ropero-melamina-blanca-18-mm-hoja-1-de-4.dxf"])
  // el dibujo conserva su margen: la esquina de la hoja es el cero
  const xs = leerDXF(t.dxf).trazos.flatMap((x) => x.pts.map((p) => p[0]))
  assert.ok(Math.min(...xs) >= 9.9 && Math.max(...xs) <= 1220 - 9.9)
})

test("la hoja del fondo lleva su grosor y sólo su perfil (los números no se cortan)", () => {
  const { mueble, a } = de("ropero")
  const h = hojasParaCam(mueble, a).find((x) => x.grosor === 3)!
  const t = trabajoDeHoja(h, { nombre: "x", fresa: 6, parada: true })
  assert.deepEqual(t.ops.map((o) => [o.tipo, o.capa, o.profundidad, o.altoPestana]), [["corte", "corte", "3", "1"]])
})

test("parada se gira, no se espeja", () => {
  const { mueble, a } = de("ropero")
  const h = hojasParaCam(mueble, a)[0], p = hojaParada(h)
  h.trazos.forEach((t, i) => t.cerrado && assert.ok(Math.abs(area(t.pts as [number, number][]) - area(p.trazos[i].pts as [number, number][])) < 0.01))
})

test("lo de la cara de abajo y los cantos no entran al programa", () => {
  const p = operacionesDeCapas(["corte", "BARRENO_D8_P11_ABAJO", "RANURA_P8_ABAJO", "CANTO_D8_P34", "BARRENO_D7_P0_ARRIBA", "ETIQUETA"], 18)
  assert.deepEqual(p.ops.map((o) => [o.capa, o.profundidad]), [["BARRENO_D7_P0_ARRIBA", "18"], ["corte", "18"]])
  assert.deepEqual([p.abajo.length, p.canto.length], [2, 1])
})

test("los barrenos pasados del confirmat van como barrenos, no como contornos con pestañas", () => {
  const { mueble, a } = de("ropero", { union: "confirmat" })
  for (const h of hojasParaCam(mueble, a)) {
    const t = trabajoDeHoja(h, { nombre: "x", fresa: 6, parada: true })
    const chicos = leerDXF(t.dxf).trazos.filter((x) => x.capa === "corte" && Math.max(...x.pts.map((p) => p[0])) - Math.min(...x.pts.map((p) => p[0])) < 40 && x.pts.length > 9)
    assert.equal(chicos.length, 0, h.nombre)
  }
  const ops = hojasParaCam(mueble, a).flatMap((h) => trabajoDeHoja(h, { nombre: "x", fresa: 6, parada: true }).ops)
  assert.ok(ops.some((o) => o.tipo === "barrenado" && o.diametro === "7" && o.profundidad === "18"))
})

test("un dibujo cualquiera no se toca; una profundidad mayor que el tablero se topa", () => {
  assert.deepEqual(operacionesDeCapas(["corte", "0", "grabado"], 18).ops, [])
  assert.equal(operacionesDeCapas(["BARRENO_D8_P30_ARRIBA"], 15).ops[0].profundidad, "15")
  assert.equal(anchoDeRanura([{ capa: "RANURA_P8_ARRIBA", pts: [[0, 0], [500, 0], [500, 4], [0, 4]] }]), 4)
})

test("ningún mueble ni unión pasa de las operaciones que acepta el CAM", () => {
  let max = 0
  for (const pl of PLANTILLAS)
    for (const union of ["minifix", "confirmat", "taquete", "espiga"] as const) {
      const { mueble, a } = de(pl.id, { union })
      for (const h of hojasParaCam(mueble, a)) max = Math.max(max, trabajoDeHoja(h, { nombre: "x", fresa: 6, parada: true }).ops.length)
    }
  assert.ok(max <= MAX_OPS, `${max}`)
})

test("una pieza sola queda a 10 mm del cero; la fresa sale de la separación del taller", () => {
  const { mueble } = de("ropero")
  const h = piezaParaCam(mueble, 0, 1)
  const xs = h.trazos.flatMap((t) => t.pts.map((p) => p[0]))
  assert.ok(Math.abs(Math.min(...xs) - 10) < 0.01)
  assert.deepEqual([fresaDeSeparacion(8.35), fresaDeSeparacion(8), fresaDeSeparacion(1)], [6.35, 6, 3])
})

test("del dibujo solo (Cuarto completo, Diseño libre) salen las mismas hojas que del mueble", () => {
  for (const pl of PLANTILLAS) {
    const { mueble, a } = de(pl.id)
    assert.deepEqual(hojasDeDibujo(a.trazos), hojasParaCam(mueble, a), pl.id)
  }
  // sin acomodo no hay hojas que mandar
  assert.deepEqual(hojasDeDibujo([{ pts: [[0, 0], [10, 0], [10, 10]], cerrado: true, capa: "corte" }]), [])
})
