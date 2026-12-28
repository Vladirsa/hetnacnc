// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dDron.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { construirMalla, limpiarValores, valoresIniciales } from "./modelos3d"
import { MODELOS_DRON } from "./modelos3dDron"
import { separarCuerpos, volumenMalla } from "./vectores"

let wasm: any = null
async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}
async function revisar(id: string, cambios: Record<string, number> = {}) {
  const m = MODELOS_DRON.find((x) => x.id === id)!
  const v = limpiarValores(m, { ...valoresIniciales(m), ...cambios })
  const que = `${id} ${JSON.stringify(cambios)}`
  const r = await construirMalla(m, v, await manifold())
  assert.ok(r.cerrado, `${que}: no cierra`)
  assert.ok(volumenMalla(r.tris) > 0.05, `${que}: casi sin volumen`)
  assert.equal(separarCuerpos(r.tris).length, 1, `${que}: salió en pedazos`)
  let z = Infinity
  for (let i = 2; i < r.tris.length; i += 3) z = Math.min(z, r.tris[i])
  assert.ok(Math.abs(z) < 1e-6, `${que}: no apoya en la cama`)
  return r
}
/** ¿Pasa libre una recta vertical por (x, y)? */
const libre = (t: number[], x: number, y: number) => {
  for (let i = 0; i < t.length; i += 9) {
    const [ax, ay, , bx, by, , cx, cy] = t.slice(i, i + 9)
    const a = (bx - ax) * (y - ay) - (by - ay) * (x - ax), b = (cx - bx) * (y - by) - (cy - by) * (x - bx), c = (ax - cx) * (y - cy) - (ay - cy) * (x - cx)
    if ((a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0)) return false
  }
  return true
}

for (const m of MODELOS_DRON)
  test(`${m.id}: de fábrica, y con cada medida en sus dos topes`, async () => {
    await revisar(m.id)
    for (const p of m.params) for (const v of [p.min, p.max]) await revisar(m.id, { [p.k]: v })
    await revisar(m.id, Object.fromEntries(m.params.map((p) => [p.k, p.min])))
    await revisar(m.id, Object.fromEntries(m.params.map((p) => [p.k, p.max])))
  })

test("chasis: los motores quedan a la distancia pedida y pasan los tornillos", async () => {
  const r = await revisar("chasis-dron", { diagonal: 200, torre: 25.5, motor: 12 })
  const a = 200 / 2 / Math.SQRT2
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < r.tris.length; i += 3) { x0 = Math.min(x0, r.tris[i]); x1 = Math.max(x1, r.tris[i]); y0 = Math.min(y0, r.tris[i + 1]); y1 = Math.max(y1, r.tris[i + 1]) }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  for (const [s, u] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    assert.ok(libre(r.tris, cx + s * a + 6, cy + u * a + 0.01), "barreno del motor")
    assert.ok(!libre(r.tris, cx + s * a * 0.5, cy + u * a * 0.5 + 0.013), "el brazo es macizo")
    assert.ok(libre(r.tris, cx + s * 12.75, cy + u * 12.75 + 0.01), "barreno de la torre")
  }
})

test("adaptador de torre: ocho barrenos en su lugar", async () => {
  const r = await revisar("adaptador-torre-dron")
  const c = (30.5 + 8) / 2
  let x0 = Infinity
  for (let i = 0; i < r.tris.length; i += 3) x0 = Math.min(x0, r.tris[i])
  for (const l of [30.5, 20]) for (const s of [-1, 1]) for (const u of [-1, 1]) assert.ok(libre(r.tris, x0 + c + (s * l) / 2, x0 + c + (u * l) / 2 + 0.01))
})

test("cámara de acción: la cuna deja su grueso libre a la inclinación pedida", async () => {
  const a = await revisar("cuna-camara-dron", { angulo: 0 })
  assert.ok(Math.abs(a.medidas[2] - 71) < 0.01, "se imprime de lado: el alto es el ancho de la cámara")
  const b = await revisar("cuna-camara-dron", { angulo: 50 })
  assert.ok(b.medidas[1] > a.medidas[1] + 15, "sube al inclinarse")
  // sobre los cuatro tornillos no hay nada que estorbe al desarmador
  for (const angulo of [0, 25, 50]) {
    const r = await revisar("cuna-camara-dron", { angulo, ceja: 20 })
    const deLado = r.tris.map((_, i) => r.tris[i - (i % 3) + [0, 2, 1][i % 3]]) // (x, z): se ve desde arriba ya montada
    const o = (3.3 + 7) / 2, x0 = r.tris.reduce((m, v, i) => (i % 3 ? m : Math.min(m, v)), Infinity)
    for (const x of [x0 + o, x0 + r.medidas[0] - o]) for (const s of [-1, 1]) assert.ok(libre(deLado, x, 35.5 + (s * 30.5) / 2 + 0.01), `tornillo tapado a ${angulo}°`)
  }
})

test("pata de tope: los cuatro tornillos pasan y la cabeza asienta en la base", async () => {
  const r = await revisar("tope-motor-dron")
  const c = r.medidas[0] / 2, x0 = r.tris.reduce((m, v, i) => (i % 3 ? m : Math.min(m, v)), Infinity)
  for (const [s, u] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    assert.ok(libre(r.tris, x0 + c + s * 8 + 0.01, x0 + c + u * 8 + 0.013), "pasa el tornillo")
    assert.ok(!libre(r.tris, x0 + c + s * 8 + 2.3, x0 + c + u * 8 + 0.013), "la cabeza no se va de paso")
  }
})
