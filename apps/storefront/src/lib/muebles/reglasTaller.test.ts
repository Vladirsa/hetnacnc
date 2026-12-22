// Pruebas: `cd apps/storefront && bun test src/lib/muebles/reglasTaller.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { LIMITES_REGLAS, REGLAS_TALLER_INICIO, conReglas, reglasDeInicio, reglasTaller, reglasValidas } from "@/lib/generador/reglasTaller"

import { PLANTILLAS, armar, estadoDe } from "./estudio"

const caja = (p: { contorno: [number, number][] }) => {
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), ancho: Math.max(...us) - Math.min(...us), alto: Math.max(...vs) - Math.min(...vs) }
}
const pieza = (e: Parameters<typeof armar>[0], nombre: string) => armar(e).mueble.piezas.find((p) => p.nombre === nombre)!

test("con las reglas de inicio, o sin reglas, el mueble sale exactamente igual", () => {
  for (const pl of PLANTILLAS) {
    const e = estadoDe(pl.id)
    assert.deepEqual(armar({ ...e, reglas: { ...REGLAS_TALLER_INICIO } }).mueble.piezas, armar(e).mueble.piezas, pl.id)
  }
  assert.deepEqual(reglasTaller(), REGLAS_TALLER_INICIO, "al terminar de armar quedan las de inicio")
})

test("holgura de frentes: las puertas se achican y la luz entre ellas va 1 mm más", () => {
  const e = estadoDe("ropero")
  const izq2 = caja(pieza(e, "Puerta izquierda")), der2 = caja(pieza(e, "Puerta derecha"))
  const e3 = { ...e, reglas: { holguraFrentes: 3 } }
  const izq3 = caja(pieza(e3, "Puerta izquierda")), der3 = caja(pieza(e3, "Puerta derecha"))
  assert.ok(Math.abs(der2.u0 - izq2.u1 - 3) < 1e-6 && Math.abs(der3.u0 - izq3.u1 - 4) < 1e-6, "luz entre puertas: 3 mm y luego 4 mm")
  assert.ok(Math.abs(izq3.u0 - izq2.u0 - 0.5) < 1e-6, "la orilla se mete medio milímetro más")
  assert.ok(Math.abs(izq2.ancho - izq3.ancho - 1) < 1e-6 && Math.abs(izq2.alto - izq3.alto - 1) < 1e-6, "cada puerta mide 1 mm menos de ancho y de alto")
})

test("holgura de corredera: la caja del cajón se angosta lo que pide la corredera", () => {
  const e = estadoDe("comoda")
  const ancho = (r?: { holguraCorredera: number }) => {
    const m = armar({ ...e, reglas: r }).mueble
    const izq = m.piezas.find((p) => p.nombre === "Cajón 1: lado izquierdo")!, der = m.piezas.find((p) => p.nombre === "Cajón 1: lado derecho")!
    return der.desfase + der.grosor - izq.desfase
  }
  assert.ok(Math.abs(ancho() - ancho({ holguraCorredera: 13 }) - 0.6) < 1e-6, `${ancho()} → ${ancho({ holguraCorredera: 13 })}`)
  // el frente del cajón no cambia
  assert.deepEqual(caja(pieza({ ...e, reglas: { holguraCorredera: 13 } }, "Cajón 1: frente")), caja(pieza(e, "Cajón 1: frente")))
})

test("orilla de la cazoleta: el barreno de 35 mm se mueve en la puerta y nada más", () => {
  const e = estadoDe("ropero")
  const cazoletas = (r?: { orillaCazoleta: number }) => {
    const p = pieza({ ...e, reglas: r }, "Puerta izquierda"), c = caja(p)
    return p.barrenos.filter((b) => b.d >= 30).map((b) => Math.min(b.u - c.u0, c.u1 - b.u))
  }
  assert.ok(cazoletas().length >= 2 && cazoletas().every((d) => Math.abs(d - 21.5) < 1e-6))
  assert.ok(cazoletas({ orillaCazoleta: 22.5 }).every((d) => Math.abs(d - 22.5) < 1e-6))
  const sinPuertas = (r?: { orillaCazoleta: number }) => armar({ ...e, reglas: r }).mueble.piezas.filter((p) => p.rol !== "puerta")
  assert.deepEqual(sinPuertas({ orillaCazoleta: 22.5 }), sinPuertas(), "costados, repisas y lo demás no cambian")
})

test("holgura de repisa movible: la repisa se angosta por los dos lados", () => {
  const e = estadoDe("ropero")
  const a1 = caja(pieza(e, "Repisa movible 1")).ancho, a2 = caja(pieza({ ...e, reglas: { holguraRepisa: 2 } }, "Repisa movible 1")).ancho
  assert.ok(Math.abs(a1 - a2 - 2) < 1e-6, `${a1} → ${a2}`)
})

test("los límites: un valor fuera de rango se recorta, uno que no es número toma el de inicio", () => {
  assert.deepEqual(reglasValidas({ holguraFrentes: 99, holguraCorredera: 0, orillaCazoleta: Number.NaN, holguraRepisa: "x" as never }), { holguraFrentes: LIMITES_REGLAS.holguraFrentes.max, holguraCorredera: LIMITES_REGLAS.holguraCorredera.min, orillaCazoleta: 21.5, holguraRepisa: 1 })
  assert.ok(reglasDeInicio(undefined) && reglasDeInicio({}) && !reglasDeInicio({ holguraFrentes: 3 }))
  // en los extremos de todas las reglas, todas las plantillas siguen armando
  for (const extremo of ["min", "max"] as const) {
    const reglas = Object.fromEntries(Object.entries(LIMITES_REGLAS).map(([k, l]) => [k, l[extremo]]))
    for (const pl of PLANTILLAS) assert.ok(armar({ ...estadoDe(pl.id), reglas }).mueble.piezas.length > 0, `${pl.id} con reglas al ${extremo}`)
  }
})

test("conReglas deja las reglas como estaban aunque el armado falle", () => {
  assert.throws(() => conReglas({ holguraFrentes: 4 }, () => { assert.equal(reglasTaller().holguraFrentes, 4); throw new Error("falla") }))
  assert.deepEqual(reglasTaller(), REGLAS_TALLER_INICIO)
})
