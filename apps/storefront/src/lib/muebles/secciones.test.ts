// Pruebas: `cd apps/storefront && bun test src/lib/muebles/secciones.test.ts`
// Secciones interiores: divisiones verticales repartidas parejo.
import assert from "node:assert/strict"
import { test } from "node:test"

import { medidasPieza } from "@/lib/generador/planosTaller"

import { arbolEstructura } from "./arbolEstructura"
import { DIVISIONES, PLANTILLAS, acomodarMueble, admiteDivisiones, armar, divisionesDe, estadoDe, estadoValido, maxDivisiones } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: false }
const CON = PLANTILLAS.filter((p) => p.divisiones).map((p) => p.id)

test("los muebles con divisiones son los de un solo hueco con repisas", () => {
  assert.deepEqual([...CON].sort(), ["alacena", "anaquel", "closet", "librero", "ropero", "vitrina", "zapatera"])
})

test("sin divisiones el mueble es exactamente el de antes", () => {
  for (const id of CON) {
    const e = estadoDe(id)
    assert.deepEqual(armar({ ...e, divisiones: 0 }).mueble.piezas.map((p) => p.nombre), armar(e).mueble.piezas.map((p) => p.nombre), id)
  }
})

test("dos divisiones dan tres secciones del mismo ancho que, con las divisiones, suman el ancho interior", () => {
  for (const [grosor, grosorReal] of [[18, undefined], [16, 15.2], [18, 17.6]] as const) {
    const e = { ...estadoDe("ropero"), ancho: 1200, repisas: 2, divisiones: 2, grosor, grosorReal }
    const g = grosorReal ?? grosor
    const { mueble } = armar(e)
    assert.deepEqual(mueble.errores, [])
    const divisiones = mueble.piezas.filter((p) => p.nombre.startsWith("División"))
    assert.equal(divisiones.length, 2)
    const seccion = (1200 - 2 * g - 2 * g) / 3
    // las repisas movibles miden la sección menos 2 mm de holgura
    const repisas = mueble.piezas.filter((p) => p.rol === "repisa")
    assert.equal(repisas.length, 6, "2 repisas en cada una de las 3 secciones")
    for (const r of repisas) {
      const d = medidasPieza(r)
      // (en una sección angosta el fondo de la repisa es su lado largo)
      assert.ok([d.largo, d.ancho].some((v) => Math.abs(v - (seccion - 2)) < 0.11), `${r.nombre}: ${d.largo} × ${d.ancho} vs ${seccion - 2}`)
    }
    assert.ok(Math.abs(3 * seccion + 2 * g - (1200 - 2 * g)) < 1e-6, "secciones + divisiones = ancho interior")
    assert.ok(!mueble.avisos.some((a) => /divisi/i.test(a)), "ninguna división se movió ni se quitó")
  }
})

test("cada mueble con divisiones arma sin errores con 1, 2 y 3, y cabe en hojas", () => {
  for (const id of CON)
    for (const n of [1, 2, 3]) {
      const e = { ...estadoDe(id), divisiones: n }
      const real = divisionesDe(e)
      const { mueble, avisos } = armar(e)
      assert.deepEqual(mueble.errores, [], `${id} con ${n}`)
      assert.equal(mueble.piezas.filter((p) => p.nombre.startsWith("División")).length, real, `${id} con ${n}: lleva las que caben`)
      assert.ok(!avisos.some((a) => /no cabe donde se pidió|se quitaron/.test(a)), `${id} con ${n}: ${avisos.join(" | ")}`)
      assert.deepEqual(acomodarMueble(mueble, HOJA).noCaben, [], `${id} con ${n}`)
    }
})

test("cuántas caben: depende del ancho y del frente", () => {
  const ropero = estadoDe("ropero")
  assert.equal(maxDivisiones({ ...ropero, ancho: 400 }), 0, "en 400 mm no cabe ninguna con secciones de 200")
  assert.equal(maxDivisiones({ ...ropero, ancho: 600 }), 1)
  assert.equal(maxDivisiones({ ...ropero, ancho: 1200 }), DIVISIONES.max)
  assert.equal(divisionesDe({ ...ropero, ancho: 600, divisiones: 3 }), 1, "se acota a lo que cabe")
  assert.equal(admiteDivisiones(estadoDe("comoda")), false, "un mueble de cajones no lleva")
  assert.equal(admiteDivisiones({ ...estadoDe("alacena"), frente: "abatible" }), false, "con puerta abatible tampoco")
  assert.equal(armar({ ...estadoDe("comoda"), divisiones: 2 }).mueble.piezas.some((p) => p.nombre.startsWith("División")), false)
})

test("el estado guardado conserva las divisiones y descarta lo que no es", () => {
  assert.equal(estadoValido({ ...estadoDe("ropero"), divisiones: 2 })?.divisiones, 2)
  assert.equal(estadoValido({ ...estadoDe("ropero"), divisiones: 9 })?.divisiones, DIVISIONES.max)
  assert.equal(estadoValido({ ...estadoDe("ropero"), divisiones: "2" })?.divisiones, undefined)
  assert.equal("divisiones" in JSON.parse(JSON.stringify(estadoValido(estadoDe("ropero")))), false, "sin divisiones no cambia la clave de cobro")
})

test("el árbol muestra una rama por sección con sus repisas", () => {
  const e = { ...estadoDe("ropero"), ancho: 1200, repisas: 2, divisiones: 2 }
  const { mueble } = armar(e)
  const raiz = arbolEstructura(e.nombre, mueble.piezas)
  const secciones = raiz.hijos.filter((h) => h.tipo === "seccion")
  assert.deepEqual(secciones.map((s) => s.nombre), ["Sección 1", "Sección 2", "Sección 3"])
  for (const s of secciones) {
    assert.equal(s.piezas.length, 2)
    assert.deepEqual(s.hijos.map((g) => g.nombre), ["Repisas"])
    assert.ok(s.hijos[0].hijos.every((h) => !/hueco/.test(h.nombre)), "la pieza ya no repite el hueco en su nombre")
  }
  const estructura = raiz.hijos.find((h) => h.id === "mueble/estructura")
  assert.ok(estructura?.hijos.some((h) => h.nombre === "División 1"), "las divisiones cuelgan de la estructura del mueble")
  // cada pieza sigue saliendo una sola vez
  const hojas = (n: typeof raiz): number[] => (n.tipo === "pieza" ? n.piezas : n.hijos.flatMap(hojas))
  assert.deepEqual(hojas(raiz).sort((a, b) => a - b), mueble.piezas.map((_, i) => i))
})

test("al Cuarto completo viajan las divisiones, y de vuelta su número", async () => {
  const { itemDesdeMueble, estadoDesdeItem } = await import("@/lib/generador/muebleACuarto")
  const e = { ...estadoDe("ropero"), ancho: 1200, divisiones: 2 }
  const item = itemDesdeMueble(e)
  assert.ok(item, "el ropero tiene equivalente en el cuarto")
  assert.equal(item.divisionesX?.length, 2)
  assert.ok(Math.abs(item.divisionesX![0] - (18 + (1200 - 4 * 18) / 3 + 9)) <= 1, `primera división en ${item.divisionesX![0]}`)
  assert.equal(estadoDesdeItem(item)?.divisiones, 2)
  assert.equal(itemDesdeMueble(estadoDe("ropero"))?.divisionesX, undefined, "sin divisiones el mueble viaja igual que antes")
})

// ---- lo que encontró la revisión independiente ----
import { buscarAhorroHoja } from "./revisor"

test("repisas movibles: la división lleva los pines pasados, a la misma altura que los del costado", () => {
  for (const id of CON)
    for (const n of [1, 2, 3]) {
      const e = { ...estadoDe(id), divisiones: n, repisasMovibles: true, repisas: Math.max(1, estadoDe(id).repisas) }
      const { mueble } = armar(e)
      const pines = (nombre: string) => mueble.piezas.find((p) => p.nombre === nombre)!.barrenos.filter((b) => b.tipo === "soporte-repisa")
      const costado = pines("Costado izquierdo")
      assert.ok(costado.length > 0, `${id}: el costado lleva pines`)
      const alturas = new Set(costado.map((b) => Math.round(b.v * 10)))
      for (const d of mueble.piezas.filter((p) => p.nombre.startsWith("División"))) {
        const suyos = d.barrenos.filter((b) => b.tipo === "soporte-repisa")
        assert.ok(suyos.length > 0, `${id} ${d.nombre}: lleva pines`)
        assert.ok(suyos.every((b) => b.prof >= d.grosor && b.cara === 1), `${id} ${d.nombre}: pasados y desde arriba (sirven a las dos secciones sin voltear)`)
        assert.ok(suyos.every((b) => alturas.has(Math.round(b.v * 10))), `${id} ${d.nombre}: a la altura de los del costado`)
      }
    }
})

test("con divisiones, repisas fijas y confirmat se avisa del choque de tornillos", () => {
  const base = { ...estadoDe("ropero"), divisiones: 1, repisas: 2 }
  const aviso = (e: typeof base) => armar(e).avisos.some((a) => a.includes("confirmat"))
  assert.equal(aviso({ ...base, repisasMovibles: false, union: "confirmat" }), true)
  assert.equal(aviso({ ...base, repisasMovibles: true, union: "confirmat" }), false)
  assert.equal(aviso({ ...base, repisasMovibles: false, union: "minifix" }), false)
  assert.equal(aviso({ ...base, repisasMovibles: false, union: "confirmat", divisiones: 0 }), false)
})

test("«ahorrar una hoja» nunca se logra quitándole una división al mueble", async () => {
  for (const [id, ancho, divisiones, grosor] of [["anaquel", 680, 2, 18], ["librero", 480, 1, 18], ["anaquel", 680, 2, 16]] as const) {
    const estado = { ...estadoDe(id), ancho, divisiones, grosor, ...(id === "librero" ? { alto: 2400 } : {}) }
    const a = acomodarMueble(armar(estado).mueble, HOJA)
    const s = await buscarAhorroHoja({ estado, hoja: { id: "2440x1220", largo: 2440, ancho: 1220 }, conVeta: false, hojasActuales: a.hojas.length })
    if (!s || s.aplicar?.accion.tipo !== "estado") continue
    const despues = { ...estado, ...s.aplicar.accion.cambio }
    assert.equal(divisionesDe(despues), divisionesDe(estado), `${id} ${ancho}: ${s.detalle}`)
  }
})

test("de vuelta del Cuarto, un mueble que no admite divisiones no se queda con ninguna", async () => {
  const { itemDesdeMueble, estadoDesdeItem, perdidasAlEditarSolo } = await import("@/lib/generador/muebleACuarto")
  const comoda = itemDesdeMueble(estadoDe("comoda"))!
  const conDiv = { ...comoda, divisionesX: [400] }
  assert.equal(estadoDesdeItem(conDiv)?.divisiones, undefined)
  assert.deepEqual(perdidasAlEditarSolo(conDiv), ["las divisiones verticales"])
  // el clóset con divisiones viaja al de repisas, que sí las conserva
  assert.equal(itemDesdeMueble({ ...estadoDe("closet"), divisiones: 1 })?.modelo, "closet-repisas")
  assert.equal(itemDesdeMueble(estadoDe("closet"))?.modelo, "closet-colgar")
})
