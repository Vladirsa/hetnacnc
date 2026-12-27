// Ayudantes de las pruebas de los modelos 3D (no entra al sitio).
import assert from "node:assert/strict"
import { resolve } from "node:path"

import { type Modelo3D, construirMalla, limpiarValores, valoresIniciales } from "./modelos3d"
import { type P, separarCuerpos, volumenMalla } from "./vectores"

let wasm: any = null
export async function manifold() {
  if (!wasm) {
    const { default: Module } = await import("manifold-3d")
    wasm = await Module({ locateFile: () => resolve(__dirname, "../../../node_modules/manifold-3d/manifold.wasm") })
    wasm.setup()
  }
  return wasm
}
const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
/** Letras de mentira: `n` cajas de 12 × 20 con hueco, y una tilde suelta arriba de la primera */
export const letrero = (n: number): P[][] => [rect(2, 23, 8, 3), ...Array.from({ length: n }, (_, i) => [rect(i * 15, 0, 12, 20), rect(i * 15 + 4, 6, 4, 8).reverse()]).flat()]
export const caja = (t: number[]) => {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]
  t.forEach((n, i) => { a[i % 3] = Math.min(a[i % 3], n); b[i % 3] = Math.max(b[i % 3], n) })
  return { a, b }
}
export const solido = async (tris: number[]) => {
  const { Manifold, Mesh } = await manifold()
  const malla = new Mesh({ numProp: 3, vertProperties: Float32Array.from(tris), triVerts: Uint32Array.from({ length: tris.length / 3 }, (_, i) => i) })
  malla.merge()
  return new Manifold(malla)
}

/** Arma el modelo y revisa que cierre, que salgan `cuantas` piezas y que todas apoyen en la cama. */
export async function revisar(m: Modelo3D, cuantas: number, cambios: Record<string, number> = {}, nombre?: P[][]) {
  const v = limpiarValores(m, { ...valoresIniciales(m), ...cambios }), que = `${m.id} ${JSON.stringify(cambios)} ${nombre ? "con nombre" : ""}`
  const r = await construirMalla(m, v, await manifold(), nombre)
  assert.ok(r.cerrado, `${que}: no cierra`)
  const piezas = separarCuerpos(r.tris)
  assert.equal(piezas.length, cuantas, `${que}: número de piezas`)
  for (const t of piezas) {
    assert.ok(volumenMalla(t) > 0.05, `${que}: una pieza casi sin volumen`)
    assert.ok(Math.abs(caja(t).a[2]) < 1e-4, `${que}: una pieza no apoya en la cama`)
  }
  return { ...r, piezas, volumen: piezas.reduce((s, t) => s + volumenMalla(t), 0) }
}
/** Qué parte de la superficie cuelga a más de 50° sin tocar la cama (de 0 a 1). */
export function colgando(t: number[]) {
  let s = 0, todo = 0
  for (let i = 0; i < t.length; i += 9) {
    const u = [0, 1, 2].map((k) => t[i + 3 + k] - t[i + k]), v = [0, 1, 2].map((k) => t[i + 6 + k] - t[i + k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n)
    todo += l / 2
    if (l && n[2] / l < -Math.cos((38 * Math.PI) / 180) && Math.max(t[i + 2], t[i + 5], t[i + 8]) > 0.05) s += l / 2
  }
  return s / todo
}
