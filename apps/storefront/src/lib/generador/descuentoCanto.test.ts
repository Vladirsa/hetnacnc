// Pruebas: `cd apps/storefront && bun test src/lib/generador/descuentoCanto.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "@/lib/muebles/estudio"
import { hojasParaCam } from "@/lib/muebles/hojasCam"
import { bloquesDeVeta } from "@/lib/muebles/vetaContinua"

import { muebleSinCanto, piezaSinCanto } from "./descuentoCanto"
import { htmlPlanos, medidasPieza } from "./planosTaller"

const OP = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }
const mueble = (id: string, cambio = {}) => armar({ ...estadoDe(id), ...cambio }).mueble
const lado = (p: { contorno: [number, number][] }, k: 0 | 1) => Math.max(...p.contorno.map((q) => q[k])) - Math.min(...p.contorno.map((q) => q[k]))

test("cada orilla con canto se corta más chica y nada más ésa; los barrenos no se mueven", () => {
  for (const pl of PLANTILLAS) for (const p of mueble(pl.id).piezas) {
    const c = piezaSinCanto(p, 2), l = p.cantoLados || []
    const du = l.filter((x) => x[0] === "u").length * 2, dv = l.filter((x) => x[0] === "v").length * 2
    assert.ok(Math.abs(lado(p, 0) - lado(c, 0) - du) < 1e-6 && Math.abs(lado(p, 1) - lado(c, 1) - dv) < 1e-6, `${pl.id} ${p.nombre}`)
    assert.deepEqual(c.barrenos, p.barrenos)
    assert.equal(c.huecos, p.huecos)
  }
})

test("en 0 el mueble es el mismo, sin copiar nada", () => {
  const m = mueble("ropero")
  assert.equal(muebleSinCanto(m, 0), m)
  assert.deepEqual(acomodarMueble(m, { ...OP, canto: 0 }), acomodarMueble(m, OP))
})

test("las hojas llevan la medida de corte, con las mismas piezas y sin gastar más hojas", () => {
  for (const pl of PLANTILLAS) for (const conVeta of [false, true]) {
    const m = mueble(pl.id, { material: conVeta ? "melamina-nogal" : "melamina-blanca" })
    const a = acomodarMueble(m, { ...OP, conVeta }), b = acomodarMueble(m, { ...OP, conVeta, canto: 2 })
    assert.equal(b.piezas, a.piezas, pl.id)
    assert.equal(b.noCaben.length <= a.noCaben.length, true, pl.id)
    assert.ok(b.hojas.length <= a.hojas.length, `${pl.id}: ${a.hojas.length} → ${b.hojas.length}`)
    assert.equal(bloquesDeVeta(muebleSinCanto(m, 2), OP.separacion).length, bloquesDeVeta(m, OP.separacion).length, `${pl.id} veta`)
    assert.equal(hojasParaCam(m, b).length, b.hojas.length)
  }
})

test("una puerta con canto de 2 mm sale 4 mm menos por lado en el dibujo; los planos dicen las dos medidas", () => {
  const m = mueble("ropero"), i = m.piezas.findIndex((p) => p.rol === "puerta")
  const final = medidasPieza(m.piezas[i]), corte = medidasPieza(piezaSinCanto(m.piezas[i], 2))
  assert.deepEqual([final.largo - corte.largo, final.ancho - corte.ancho], [4, 4])
  const doc = { nombre: "x", m, union: "Minifix" }
  assert.ok(htmlPlanos({ ...doc, gruesoCanto: 2 }).includes(`corte ${corte.largo}`))
  assert.ok(!htmlPlanos(doc).includes(">corte "))
})

test("las repisas llevan canto al frente", () => {
  const r = mueble("ropero").piezas.filter((p) => p.rol === "repisa")
  assert.ok(r.length > 0 && r.every((p) => p.cantoLados?.join() === "v0"))
})
