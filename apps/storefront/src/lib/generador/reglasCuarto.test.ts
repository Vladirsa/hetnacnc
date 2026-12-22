// Pruebas: `cd apps/storefront && bun test src/lib/generador/reglasCuarto.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { DOC_INICIO, firma, leerDoc } from "@/components/hetna/generador/programa/docEstudio"

import { muebleCompleto } from "./componentes"
import { ESCENA_INICIO, armarEscena } from "./escenaMuebles"
import { conReglas, reglasValidas } from "./reglasTaller"
import { TABLEROS_INICIO } from "./tableros"

const REGLAS = reglasValidas({ holguraFrentes: 3, holguraCorredera: 13, orillaCazoleta: 22.5, holguraRepisa: 2 })
const doc = DOC_INICIO()
const o = { ...TABLEROS_INICIO, union: "biblioteca" as const, grosor: 16, varios: true, material: doc.material, tirador: doc.tirador, disenoFrente: doc.disenoFrente }
const escena = (reglas?: typeof REGLAS) => conReglas(reglas, () => armarEscena(doc.items, { ...ESCENA_INICIO, grosor: 16, cubierta: doc.cubierta, alturaAltos: doc.alturaAltos, cuarto: doc.cuarto })).tableros.map((t) => (reglas ? { ...t, reglas } : t))
const cazoletas = (m: ReturnType<typeof muebleCompleto>) =>
  m.piezas.filter((p) => p.rol === "puerta").flatMap((p) => {
    const us = p.contorno.map((q) => q[0])
    return p.barrenos.filter((b) => b.d === 35).map((b) => Math.round(Math.min(b.u - Math.min(...us), Math.max(...us) - b.u) * 10) / 10)
  })

test("los tableros llevan las reglas: el paso 2 rearma los barrenos con ellas", () => {
  const de = muebleCompleto(escena(), o), con = muebleCompleto(escena(REGLAS), o)
  assert.ok(cazoletas(de).length > 0 && cazoletas(de).every((x) => x === 21.5))
  assert.ok(cazoletas(con).length > 0 && cazoletas(con).every((x) => x === 22.5))
  // y al terminar no dejan nada puesto para el siguiente mueble
  assert.deepEqual(cazoletas(muebleCompleto(escena(), o)), cazoletas(de))
})

test("las puertas salen más chicas con más holgura y no se rompe ninguna pieza", () => {
  const ancho = (r?: typeof REGLAS) => escena(r).filter((t) => t.rol === "puerta").reduce((s, t) => s + t.x1 - t.x0 + t.y1 - t.y0, 0)
  assert.ok(ancho(REGLAS) < ancho())
  assert.deepEqual(muebleCompleto(escena(REGLAS), o).errores, [])
})

test("el proyecto guarda sus reglas; sin ellas es idéntico al de antes", () => {
  const con = { ...doc, reglas: REGLAS }
  assert.deepEqual(leerDoc(JSON.parse(JSON.stringify(con)))?.reglas, REGLAS)
  assert.equal(leerDoc(JSON.parse(JSON.stringify(doc)))?.reglas, undefined)
  // las de fábrica no se guardan, y una regla fuera de rango se topa
  assert.equal(leerDoc({ ...doc, reglas: reglasValidas({}) })?.reglas, undefined)
  assert.equal(leerDoc({ ...doc, reglas: { holguraFrentes: 99 } })?.reglas?.holguraFrentes, 4)
  assert.equal(firma({ ...doc, reglas: REGLAS, grosor: 18 }), firma({ ...doc, grosor: 18, reglas: REGLAS }))
  assert.ok(!JSON.stringify(escena()).includes("reglas"))
})
