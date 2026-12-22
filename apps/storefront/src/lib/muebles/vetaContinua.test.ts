// Pruebas: `cd apps/storefront && bun test src/lib/muebles/vetaContinua.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { acomodarEnTablero } from "@/lib/generador/acomodoHojas"
import { materialDe } from "@/lib/generador/componentes"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"
import { bloquesDeVeta } from "./vetaContinua"

const S = 8.35
const HOJA = { largo: 2440, ancho: 1830, separacion: S, margen: 10, conVeta: true, etiquetas: true }
const rect = (w: number, h: number) => [{ pts: [[0, 0], [w, 0], [w, h], [0, h]] as [number, number][], cerrado: true, capa: "corte" }]
const colocada = (a: ReturnType<typeof acomodarMueble>, i: number) => {
  for (const h of [...a.hojas, ...a.enRetazos.map((r) => r.hoja)]) {
    const c = h.colocadas.find((x) => x.id === `p${i}`)
    if (c) return { ...c, hoja: h }
  }
  throw new Error(`la pieza ${i} no está en ninguna hoja`)
}
const sinEncimar = (cs: { x: number; y: number; w: number; h: number }[]) => cs.every((a, i) => cs.every((b, j) => j <= i || a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01))

test("la cómoda: los cuatro frentes de cajón salen en columna, pegados y en su orden", () => {
  const { mueble } = armar(estadoDe("comoda"))
  assert.ok(materialDe(mueble.piezas[0].material).veta, "la cómoda de inicio es de un tablero con veta")
  const frentes = mueble.piezas.map((p, i) => ({ p, i })).filter((x) => x.p.rol === "frente").map((x) => x.i)
  assert.equal(frentes.length, 4)
  const bloques = bloquesDeVeta(mueble, S)
  assert.deepEqual(bloques.map((b) => [b.sentido, b.idx]), [["columna", frentes]])
  const a = acomodarMueble(mueble, HOJA)
  assert.deepEqual(a.vetaContinua, [frentes])
  const cs = frentes.map((i) => colocada(a, i))
  assert.ok(cs.every((c) => c.hoja === cs[0].hoja), "todos en la misma hoja")
  // seguidos a lo largo de un eje, separados justo por el corte, y alineados en el otro
  const girada = cs[0].girada
  cs.forEach((c, j) => {
    assert.equal(c.girada, girada)
    if (!j) return
    const ant = cs[j - 1]
    if (girada) {
      assert.ok(Math.abs(c.y - ant.y) < 0.01 && Math.abs(ant.x - (c.x + c.w) - S) < 0.01, `frente ${j + 1} pegado al anterior (girado)`)
    } else assert.ok(Math.abs(c.x - ant.x) < 0.01 && Math.abs(c.y - (ant.y + ant.h) - S) < 0.01, `frente ${j + 1} encima del anterior`)
  })
})

test("dos puertas vecinas van lado a lado; como la pieza se tiende en espejo, la derecha queda a la izquierda", () => {
  const { mueble } = armar({ ...estadoDe("ropero"), material: "melamina-nogal" })
  const izq = mueble.piezas.findIndex((p) => p.nombre === "Puerta izquierda"), der = mueble.piezas.findIndex((p) => p.nombre === "Puerta derecha")
  assert.ok(materialDe(mueble.piezas[izq].material).veta)
  const [b] = bloquesDeVeta(mueble, S)
  assert.equal(b.sentido, "fila")
  assert.deepEqual(b.idx, [der, izq])
  const a = acomodarMueble(mueble, HOJA)
  assert.deepEqual(a.vetaContinua, [[der, izq]])
  const d = colocada(a, der), i = colocada(a, izq)
  assert.equal(d.hoja, i.hoja)
  assert.equal(d.girada, i.girada)
  // la veta corre por el alto de las puertas: quedan una junto a la otra, a la misma altura de la veta
  if (d.girada) assert.ok(Math.abs(d.x - i.x) < 0.01 && Math.abs(i.y - (d.y + d.h) - S) < 0.01)
  else assert.ok(Math.abs(d.y - i.y) < 0.01 && Math.abs(i.x - (d.x + d.w) - S) < 0.01)
})

test("en todas las plantillas: nada se encima ni se sale de la hoja, y la veta continua no cuesta hojas", () => {
  let conBloques = 0
  for (const pl of PLANTILLAS) {
    const { mueble } = armar({ ...estadoDe(pl.id), material: "melamina-nogal" })
    const a = acomodarMueble(mueble, HOJA), sin = acomodarMueble(mueble, { ...HOJA, vetaContinua: false })
    assert.ok(a.hojas.length <= sin.hojas.length, `${pl.id}: ${a.hojas.length} hojas con veta continua, ${sin.hojas.length} sin ella`)
    assert.deepEqual(a.noCaben, sin.noCaben, pl.id)
    assert.equal(a.piezas, sin.piezas, pl.id)
    assert.deepEqual(sin.vetaContinua, [])
    for (const h of a.hojas) {
      assert.ok(sinEncimar(h.colocadas), `${pl.id}: piezas encimadas`)
      for (const c of h.colocadas) assert.ok(c.x >= 9.99 && c.y >= 9.99 && c.x + c.w <= HOJA.largo - 9.99 && c.y + c.h <= HOJA.ancho - 9.99, `${pl.id}: ${c.nombre} se sale de la hoja`)
    }
    // cada pieza aparece una sola vez y con número propio
    const ids = a.hojas.flatMap((h) => h.colocadas.map((c) => c.id)), ns = a.hojas.flatMap((h) => h.colocadas.map((c) => c.n))
    assert.equal(new Set(ids).size, ids.length, pl.id)
    assert.equal(new Set(ns).size, ns.length, pl.id)
    if (a.vetaContinua.length) conBloques++
  }
  assert.ok(conBloques >= 10, `sólo ${conBloques} plantillas con veta continua`)
})

test("sin respetar la veta, en un recorte o con tablero liso no se arma ningún bloque", () => {
  const nogal = armar({ ...estadoDe("comoda"), material: "melamina-nogal" }).mueble
  assert.deepEqual(acomodarMueble(nogal, { ...HOJA, conVeta: false }).vetaContinua, [])
  assert.deepEqual(acomodarMueble(nogal, { ...HOJA, solo: [0, 1] }).vetaContinua, [])
  const blanca = armar({ ...estadoDe("comoda"), material: "melamina-blanca" }).mueble
  assert.deepEqual(bloquesDeVeta(blanca, S), [])
})

test("el acomodo: un bloque se coloca entero (también girado) y sin bloques todo sale igual", () => {
  const piezas = [
    { id: "a", nombre: "A", trazos: rect(300, 700), veta: "largo" as const, cantidad: 1, bloque: { id: "v", x: 0, y: 0 } },
    { id: "b", nombre: "B", trazos: rect(300, 700), veta: "largo" as const, cantidad: 1, bloque: { id: "v", x: 310, y: 0 } },
    { id: "c", nombre: "C", trazos: rect(500, 900), veta: "largo" as const, cantidad: 2 },
  ]
  const op = { largo: 2440, ancho: 1220, separacion: 10, margen: 10, conVeta: true, etiquetas: false }
  const r = acomodarEnTablero(piezas, op)
  const cs = r.hojas.flatMap((h) => h.colocadas)
  assert.equal(cs.length, 4)
  assert.equal(r.piezas, 4)
  assert.deepEqual(r.noCaben, [])
  const a = cs.find((c) => c.id === "a")!, b = cs.find((c) => c.id === "b")!
  // veta a lo largo: las piezas (700 de largo) van giradas; el bloque gira completo y B sigue pegada a A
  assert.ok(a.girada && b.girada)
  assert.ok(Math.abs(a.x - b.x) < 0.01 && Math.abs(Math.abs(a.y - b.y) - 310) < 0.01)
  assert.ok(sinEncimar(cs))
  assert.equal(new Set(r.numeradas.map((x) => x.n)).size, 4)
  // un bloque que no cabe en la hoja se deshace y las piezas se acomodan sueltas
  const ancho = [0, 1, 2].map((k) => ({ id: `g${k}`, nombre: `G${k}`, trazos: rect(1000, 2000), veta: "largo" as const, cantidad: 1, bloque: { id: "w", x: 0, y: k * 1010 } }))
  const r2 = acomodarEnTablero(ancho, op)
  assert.deepEqual(r2.noCaben, [])
  assert.equal(r2.hojas.flatMap((h) => h.colocadas).length, 3)
  // sin bloques: mismo resultado que quitando el dato
  const lisas = piezas.map(({ bloque: _b, ...p }) => p)
  assert.deepEqual(acomodarEnTablero(lisas, op), acomodarEnTablero(lisas.map((p) => ({ ...p, bloque: undefined })), op))
})
