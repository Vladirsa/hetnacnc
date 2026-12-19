import test from "node:test"
import assert from "node:assert/strict"
import { generarDesbaste, pisoFresaPlana } from "./desbaste"
import { generarBarrido } from "./barrido"
import { interpretar } from "../simulador/gcode"
import { rango, type Malla } from "./relieve"

function domo(ancho: number, alto: number, res: number, h: number, hueco = 0): Malla {
  const nx = Math.round(ancho / res), ny = Math.round(alto / res)
  const z = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const dx = ((i + 0.5) * res - ancho / 2) / (ancho / 2), dy = ((j + 0.5) * res - alto / 2) / (alto / 2)
      z[j * nx + i] = h * Math.max(0, 1 - dx * dx - dy * dy) - hueco
    }
  return { ancho, alto, nx, ny, res, z }
}
const base = { diametro: 6, avance: 2000, rpm: 18000, espesor: 18 }

test("relieve plano: error claro", () => {
  const r = generarDesbaste(domo(40, 40, 1, 0), base)
  assert.equal(r.ok, false)
})

test("el desbaste nunca baja de la superficie más el margen (no se clava)", () => {
  const m = domo(80, 60, 0.5, 8)
  const r = generarDesbaste(m, { ...base, margen: 0.5 })
  assert.ok(r.ok)
  if (!r.ok) return
  const max = rango(m).max
  const piso = pisoFresaPlana(m, 6, 0.5, max)
  // cada punto de corte debe estar a la altura del piso o más arriba
  const sim = interpretar(r.codigo, { ancho: 80, largo: 60, alto: r.alturaMaterial, cero: "esquina" })
  assert.equal(sim.alarmas.filter((a) => a.nivel === "error").length, 0)
  for (const mv of sim.movimientos) {
    if (mv.tipo !== "corte") continue
    for (const p of mv.puntos) {
      const i = Math.min(m.nx - 1, Math.max(0, Math.floor(p.x / m.res))), j = Math.min(m.ny - 1, Math.max(0, Math.floor(p.y / m.res)))
      assert.ok(p.z >= piso[j * m.nx + i] - 0.03, `se clava en (${p.x},${p.y}): z=${p.z} piso=${piso[j * m.nx + i]}`)
    }
  }
})

test("deja material para el acabado: más margen, menos profundidad de corte", () => {
  const m = domo(60, 40, 0.5, 8)
  const a = generarDesbaste(m, { ...base, margen: 0.2 })
  const b = generarDesbaste(m, { ...base, margen: 1.5 })
  assert.ok(a.ok && b.ok)
  if (a.ok && b.ok) assert.ok(b.profundidadMax < a.profundidadMax)
})

test("más capas cuando el relieve es más hondo y la capa más delgada", () => {
  const m = domo(60, 40, 0.5, 12)
  const gruesa = generarDesbaste(m, { ...base, pasada: 4 })
  const fina = generarDesbaste(m, { ...base, pasada: 1 })
  assert.ok(gruesa.ok && fina.ok)
  if (gruesa.ok && fina.ok) assert.ok(fina.capas > gruesa.capas)
})

test("el programa se puede acabar con el barrido sobre la misma altura de material", () => {
  const m = domo(60, 40, 0.5, 8)
  const d = generarDesbaste(m, base)
  const b = generarBarrido(m, { fresa: { diametro: 3, tipo: "bola" }, avance: 1500, rpm: 18000, espesor: 18, pasoLateralPct: 25 })
  assert.ok(d.ok && b.ok)
  if (d.ok && b.ok) assert.equal(d.alturaMaterial, b.alturaMaterial)
})

test("tope de líneas", () => {
  const r = generarDesbaste(domo(120, 80, 0.5, 8), { ...base, maxLineas: 50 })
  assert.equal(r.ok, false)
})

test("relieve con grabado (negativos) llega al fondo", () => {
  const m = domo(60, 40, 0.5, 4, 3)
  const r = generarDesbaste(m, base)
  assert.ok(r.ok)
  if (r.ok) assert.ok(r.profundidadMax > 3 && r.profundidadMax <= 4.01)
})
