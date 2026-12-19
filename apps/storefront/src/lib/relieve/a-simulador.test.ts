import test from "node:test"
import assert from "node:assert/strict"
import { programaRelieveParaSimulador } from "./a-simulador"
import { interpretar } from "../simulador/gcode"
import type { Malla } from "./relieve"

function domo(ancho: number, alto: number, res: number, h: number): Malla {
  const nx = Math.round(ancho / res), ny = Math.round(alto / res)
  const z = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const dx = ((i + 0.5) * res - ancho / 2) / (ancho / 2), dy = ((j + 0.5) * res - alto / 2) / (alto / 2)
      z[j * nx + i] = h * Math.max(0, 1 - dx * dx - dy * dy)
    }
  return { ancho, alto, nx, ny, res, z }
}

test("un relieve chico cabe tal cual y el simulador lo lee sin errores", () => {
  const r = programaRelieveParaSimulador({ malla: domo(60, 40, 0.5, 6), espesor: 18, fresa: { diametro: 6, tipo: "bola" }, avance: 1500, rpm: 18000, pasoLateralPct: 25 })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.programa.fresa.tipo, "bola")
  assert.equal(r.programa.engrosado, false)
  const sim = interpretar(r.programa.codigo, r.programa.material)
  assert.equal(sim.alarmas.filter((a) => a.nivel === "error").length, 0)
})

test("un relieve grande con separación fina se ensancha para caber y lo avisa", () => {
  const r = programaRelieveParaSimulador({ malla: domo(600, 400, 2, 20), espesor: 18, fresa: { diametro: 6, tipo: "bola" }, avance: 1500, rpm: 18000, pasoLateralPct: 5 })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.programa.engrosado, true)
  assert.ok(r.programa.pasoUsadoPct > 5)
  assert.ok(r.programa.avisos.some((a) => /más separadas/.test(a)))
  const sim = interpretar(r.programa.codigo, r.programa.material)
  assert.equal(sim.alarmas.filter((a) => a.nivel === "error").length, 0)
})

test("un relieve plano devuelve el motivo y no insiste", () => {
  const m = domo(40, 40, 1, 0)
  const r = programaRelieveParaSimulador({ malla: m, espesor: 18, fresa: { diametro: 6, tipo: "plana" }, avance: 1500, rpm: 18000 })
  assert.equal(r.ok, false)
})

test("si ni con la separación máxima cabe, lo dice con claridad", () => {
  const r = programaRelieveParaSimulador({ malla: domo(1200, 1200, 4, 20), espesor: 18, fresa: { diametro: 3, tipo: "bola" }, avance: 1500, rpm: 18000 })
  assert.equal(r.ok, false)
  if (!r.ok) assert.match(r.motivo, /demasiado grande/)
})

import { programaDesbasteParaSimulador } from "./a-simulador"

test("el desbaste usa fresa plana y el simulador lo lee sin errores", () => {
  const r = programaDesbasteParaSimulador({ malla: domo(80, 60, 0.5, 8), espesor: 18, diametro: 6, avance: 2000, rpm: 18000 })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.programa.fresa.tipo, "plana")
  assert.equal(interpretar(r.programa.codigo, r.programa.material).alarmas.filter((a) => a.nivel === "error").length, 0)
})

test("un desbaste enorme se espacía para caber y lo avisa", () => {
  const r = programaDesbasteParaSimulador({ malla: domo(600, 400, 2, 25), espesor: 18, diametro: 3, avance: 2000, rpm: 18000, pasada: 0.5, pasoLateralPct: 10 })
  if (r.ok) {
    assert.equal(r.programa.engrosado, true)
    assert.ok(r.programa.avisos.some((a) => /más espaciado/.test(a)))
  } else assert.match(r.motivo, /demasiado grande/)
})
