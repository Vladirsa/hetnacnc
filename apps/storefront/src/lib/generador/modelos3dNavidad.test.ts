// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dNavidad.test.ts`
// Cada modelo navideño en sus medidas de fábrica, en las mínimas y en las máximas:
// sólido cerrado, las piezas que debe tener, apoyado en la cama con base de verdad
// y sin paredes colgando de más (lo que no se puede imprimir sin soportes).
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { MODELOS, construirMalla, valoresIniciales } from "./modelos3d"
import { MODELOS_NAVIDAD } from "./modelos3dNavidad"

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}

/** Cuántos cuerpos sueltos tiene la malla (vértices compartidos = mismo cuerpo). */
export function cuerpos(t: number[]): number {
  const id = new Map<string, number>()
  const padre: number[] = []
  const raiz = (a: number): number => (padre[a] === a ? a : (padre[a] = raiz(padre[a])))
  const v = (i: number) => {
    const c = `${Math.round(t[i] * 1e4) + 0},${Math.round(t[i + 1] * 1e4) + 0},${Math.round(t[i + 2] * 1e4) + 0}`
    let n = id.get(c)
    if (n === undefined) id.set(c, (n = padre.push(padre.length) - 1))
    return n
  }
  for (let i = 0; i < t.length; i += 9) {
    const a = raiz(v(i)), b = raiz(v(i + 3)), c = raiz(v(i + 6))
    padre[b] = a
    padre[raiz(c)] = a
  }
  return new Set(padre.map((_, i) => raiz(i))).size
}

/** Área de apoyo en la cama y área que cuelga más de 46° (cara hacia abajo, fuera de la cama), en mm². */
function apoyoYVoladizo(t: number[]) {
  let apoyo = 0, voladizo = 0
  for (let i = 0; i < t.length; i += 9) {
    const ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2]
    const vx = t[i + 6] - t[i], vy = t[i + 7] - t[i + 1], vz = t[i + 8] - t[i + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const a = Math.hypot(nx, ny, nz) / 2
    if (!a) continue
    const cz = nz / (2 * a)
    const zMax = Math.max(t[i + 2], t[i + 5], t[i + 8])
    if (zMax < 1e-4 && cz < -0.99) apoyo += a
    else if (cz < -Math.cos((44 * Math.PI) / 180)) voladizo += a
  }
  return { apoyo, voladizo }
}

const PIEZAS: Record<string, (v: Record<string, number>) => number> = {
  "esfera-espiral": () => 2,
  "esfera-facetada": () => 2,
  // hueca por dentro: la cara de adentro del hueco cerrado cuenta como otra superficie
  "esfera-rodajas": () => 2,
  "esfera-regalo": () => 3,
  "arbol-espiral": () => 1,
  "arbol-estrellas": (v) => Math.round(v.niveles) + 3,
  "estrella-punta": () => 1,
  "casita-vela": () => 1,
}
// voladizo que se acepta (mm²): sólo puentes cortos que la impresora tiende sin soportes —
// la parte de arriba del hueco de las argollas, el techo plano de la esfera abrible, el
// tubo acostado de la estrella y los arcos de las ventanas de la casita
const VOLADIZO_MAX: Record<string, (v: Record<string, number>) => number> = {
  "esfera-espiral": () => 120,
  "esfera-facetada": () => 120,
  "esfera-rodajas": () => 60,
  "esfera-regalo": (v) => 2 * Math.PI * (0.62 * v.diametro / 2) ** 2,
  "arbol-espiral": () => 10,
  "arbol-estrellas": (v) => 60 * v.niveles + 40 * v.poste ** 2,
  "estrella-punta": (v) => Math.PI * (v.punta / 2 + 2.4) * v.largo * 1.1 + 300,
  "casita-vela": () => 1600,
}

test("los modelos navideños están en el catálogo, en su categoría", () => {
  assert.ok(MODELOS_NAVIDAD.length >= 8)
  for (const m of MODELOS_NAVIDAD) {
    assert.equal(m.categoria, "navidad")
    assert.ok(MODELOS.some((x) => x.id === m.id), m.id)
    assert.ok(PIEZAS[m.id], `falta en la prueba: ${m.id}`)
  }
})

for (const m of MODELOS_NAVIDAD) {
  test(`${m.id}: cerrado, con sus piezas, apoyado y sin voladizos de más (fábrica, mínimo y máximo)`, async () => {
    const casos = [valoresIniciales(m), Object.fromEntries(m.params.map((p) => [p.k, p.min])), Object.fromEntries(m.params.map((p) => [p.k, p.max]))]
    for (const v of casos) {
      const t0 = Date.now()
      const r = await construirMalla(m, v, await manifold())
      const ms = Date.now() - t0
      const caso = `${m.id} ${JSON.stringify(v)}`
      assert.ok(r.cerrado, `${caso}: no cierra`)
      assert.equal(cuerpos(r.tris), PIEZAS[m.id](v), `${caso}: piezas`)
      const { apoyo, voladizo } = apoyoYVoladizo(r.tris)
      assert.ok(apoyo > 30, `${caso}: apoyo en la cama ${apoyo.toFixed(0)} mm²`)
      assert.ok(voladizo <= VOLADIZO_MAX[m.id](v), `${caso}: voladizo ${voladizo.toFixed(0)} mm²`)
      assert.ok(r.tris.length / 9 < 250_000, `${caso}: ${r.tris.length / 9} triángulos`)
      if (process.env.VERBOSO) console.log(m.id, JSON.stringify(v), `${r.tris.length / 9}t ${ms}ms apoyo ${apoyo.toFixed(0)} voladizo ${voladizo.toFixed(0)} medidas ${r.medidas.map((x) => x.toFixed(0)).join("x")}`)
    }
  })
}
