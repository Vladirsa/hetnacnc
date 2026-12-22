// Pruebas: `cd apps/storefront && bun test src/lib/muebles/interior.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PLANTILLAS, admiteInterior, armar, estadoDe, estadoValido, type EstadoMueble } from "./estudio"
import { cabeOtraRepisa, llegaA, movibleDe, mover, pasoDe, ponerRepisa, posiciones, quitar, REGLAS_INTERIOR } from "./interior"
import { codigoDiseno, disenoDeCodigo } from "./ligaPieza"

const cual = (e: EstadoMueble, re: RegExp) => armar(e).mueble.piezas.findIndex((p) => re.test(p.nombre))
const pines = (e: EstadoMueble) => armar(e).mueble.piezas.find((p) => p.nombre === "Costado izquierdo")!.barrenos.filter((b) => b.tipo === "soporte-repisa").map((b) => b.v + b.d / 2)

test("repisa movible: al subirla queda sobre un pin y las demás no se mueven", () => {
  const e = estadoDe("ropero"), { mueble: m } = armar(e)
  const mv = movibleDe(e, m, cual(e, /^Repisa movible 2$/))!
  assert.ok(mv.topes && mv.topes.length > 5)
  const a = llegaA(mv, 100)
  assert.ok(Math.abs(a - mv.valor - 100) <= 16.1, `${mv.valor} → ${a}`)
  const e2 = { ...e, ...mover(m, mv, a) }, r = armar(e2)
  const antes = posiciones(m).repisas, luego = posiciones(r.mueble).repisas
  assert.deepEqual(luego, [antes[0], a, antes[2]])
  assert.ok(pines(e2).some((v) => Math.abs(v - luego[1]) < 0.11), "descansa en un pin")
  assert.deepEqual(r.avisos, armar(e).avisos, "sin avisos nuevos")
  // un paso = el pin que sigue: 32 mm
  const mv2 = movibleDe(e2, r.mueble, cual(e2, /^Repisa movible 2$/))!
  assert.ok(Math.abs(pasoDe(mv2, 1) - a - 32) < 0.2 && Math.abs(a - pasoDe(mv2, -1) - 32) < 0.2)
})

test("repisa fija: se pone donde se quiera (de 5 en 5, o de 1 en 1 en fino) y sus uniones la siguen", () => {
  const e = { ...estadoDe("librero"), repisasMovibles: false }, { mueble: m } = armar(e)
  const mv = movibleDe(e, m, cual(e, /^Repisa 2$/))!
  assert.equal(mv.topes, undefined)
  assert.equal(llegaA(mv, 43) % 5, 0)
  assert.equal(llegaA(mv, 0), mv.valor)
  const a = llegaA(mv, 43), m2 = armar({ ...e, ...mover(m, mv, a) }).mueble
  assert.equal(posiciones(m2).repisas[1], a)
  const uniones = (x: typeof m, z: number) => x.piezas.find((p) => p.nombre === "Costado izquierdo")!.barrenos.filter((b) => b.v > z && b.v < z + 18).length
  assert.ok(uniones(m, mv.valor) > 0 && uniones(m2, a) === uniones(m, mv.valor), "los barrenos de la unión van con la repisa")
  assert.equal(uniones(m2, mv.valor - 10), 0)
})

test("los topes: no se pega a otra repisa, al piso ni al techo; el espacio libre cuadra", () => {
  const e = estadoDe("ropero"), { mueble: m } = armar(e), pos = posiciones(m).repisas
  const mv = movibleDe(e, m, cual(e, /^Repisa movible 2$/))!
  assert.ok(llegaA(mv, 9999) <= pos[2] - 18 - REGLAS_INTERIOR.claroMin && llegaA(mv, -9999) >= pos[0] + 18 + REGLAS_INTERIOR.claroMin)
  assert.ok(Math.abs(mv.libre[0] - (pos[1] - pos[0] - 18)) < 0.2 && Math.abs(mv.libre[1] - (pos[2] - pos[1] - 18)) < 0.2)
  const abajo = movibleDe(e, m, cual(e, /^Repisa movible 1$/))!
  assert.ok(Math.abs(abajo.libre[0] - (pos[0] - 98)) < 0.2, "la de más abajo mide contra el piso (zoclo 80 + 18)")
})

test("división: se recorre, las secciones cambian y las repisas de cada lado la siguen", () => {
  const e = { ...estadoDe("ropero"), divisiones: 1 }, { mueble: m } = armar(e)
  const mv = movibleDe(e, m, cual(e, /^División 1$/))!
  assert.equal(mv.eje, 0)
  assert.equal(mv.valor, 500)
  const r = armar({ ...e, ...mover(m, mv, llegaA(mv, 150)) })
  assert.deepEqual(posiciones(r.mueble).divisiones, [650])
  const ancho = (re: RegExp) => { const p = r.mueble.piezas.find((x) => re.test(x.nombre))!, us = p.contorno.map((q) => q[0]); return Math.max(...us) - Math.min(...us) }
  assert.ok(Math.abs(ancho(/hueco 1/) - (650 - 9 - 18 - 2)) < 0.01 && Math.abs(ancho(/hueco 2/) - (982 - 659 - 2)) < 0.01)
  assert.ok(llegaA(mv, 9999) <= 982 - REGLAS_INTERIOR.seccionMin - 9 && llegaA(mv, -9999) >= 18 + REGLAS_INTERIOR.seccionMin + 9)
  // con divisiones, la misma repisa de cada sección se mueve junta
  const rep = movibleDe(e, m, cual(e, /^Repisa movible 1 \(hueco 2\)$/))!
  assert.equal(rep.piezas.length, 2)
})

test("poner una repisa: donde se tocó o en el claro más grande; quitarla deja las otras en su lugar", () => {
  const e = estadoDe("ropero"), { mueble: m } = armar(e), antes = posiciones(m).repisas
  const n = ponerRepisa(e, m, 1700)!
  const e2 = { ...e, ...n.cambio }, m2 = armar(e2).mueble
  assert.equal(e2.repisas, 4)
  assert.equal(m2.piezas[n.indice].nombre, "Repisa movible 4")
  assert.ok(Math.abs(posiciones(m2).repisas[3] - 1691) <= 16.1)
  assert.deepEqual(posiciones(m2).repisas.slice(0, 3), antes)
  const e3 = { ...e2, ...quitar(m2, movibleDe(e2, m2, n.indice)!) }
  assert.deepEqual(posiciones(armar(e3).mueble).repisas, antes)
  // sin punto: a la mitad del claro más grande
  const cero = { ...e, repisas: 0 }, z = ponerRepisa(cero, armar(cero).mueble)!
  assert.ok(Math.abs(posiciones(armar({ ...cero, ...z.cambio }).mueble).repisas[0] - 1031) < 25)
})

test("en todas las plantillas de gabinete se puede llenar de repisas hasta su máximo, sin avisos ni encimadas", () => {
  let probadas = 0
  for (const pl of PLANTILLAS) for (const frente of pl.frentes.length ? pl.frentes : [undefined]) for (const repisasMovibles of [true, false]) {
    let e = { ...estadoDe(pl.id), ...(frente ? { frente } : {}), repisasMovibles } as EstadoMueble
    if (!admiteInterior(e)) { assert.equal(ponerRepisa(e, armar(e).mueble), null); continue }
    const base = armar(e).avisos
    for (let k = 0; k < 10 && cabeOtraRepisa(e); k++) {
      const m = armar(e).mueble, n = ponerRepisa(e, m)
      if (!n) break
      e = { ...e, ...n.cambio }
      const r = armar(e), zs = posiciones(r.mueble).repisas
      assert.equal(zs.length, e.repisas, `${pl.id} ${frente}`)
      assert.ok(zs.every((z, i) => i === 0 || z - zs[i - 1] >= 18 + 20), `${pl.id} ${frente}: ${zs}`)
      assert.ok(r.avisos.every((a) => base.includes(a)), `${pl.id} ${frente}: ${r.avisos}`)
      const mv = movibleDe(e, r.mueble, n.indice)!
      assert.ok(mv.min <= mv.valor && mv.valor <= mv.max)
      probadas++
    }
  }
  assert.ok(probadas > 40, `${probadas}`)
})

test("lo puesto a mano se guarda, viaja en la liga del QR y se suelta si cambia el número de repisas", () => {
  const e = { ...estadoDe("ropero"), repisas: 2, repisasEn: [610.5, 1200], divisiones: 1, divisionesEn: [400] }
  const v = estadoValido(JSON.parse(JSON.stringify(e)))!
  assert.deepEqual([v.repisasEn, v.divisionesEn], [[610.5, 1200], [400]])
  assert.deepEqual(armar(disenoDeCodigo(codigoDiseno(e))!).mueble.piezas, armar(e).mueble.piezas)
  // con otra cantidad ya no corresponden: se reparten parejo
  assert.deepEqual(armar({ ...e, repisas: 3 }).mueble.piezas, armar({ ...e, repisas: 3, repisasEn: undefined }).mueble.piezas)
  for (const mala of [[1], [1, "x"], [-5, 3], [1, 99999], "hola"]) assert.equal(estadoValido({ ...e, repisasEn: mala as never })!.repisasEn, undefined)
  assert.equal("repisasEn" in estadoValido(estadoDe("ropero"))!, false, "un diseño sin tocar no cambia (ni su clave de cobro)")
})
