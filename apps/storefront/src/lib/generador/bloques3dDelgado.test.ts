// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/bloques3dDelgado.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { BLOQUES_BASE, type Rejilla, rejillaDeMalla } from "./bloques3d"
import type { Malla } from "./vectores"

const V = 64
/** Sólido de revolución: perfil cerrado [radio, z], en sentido contrario al reloj. */
const revolucion = (perfil: [number, number][]): Malla => {
  const tris: number[] = [], p = (k: number, i: number) => { const [r, z] = perfil[k % perfil.length], a = ((i % V) / V) * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a), z] }
  perfil.forEach((_, k) => { for (let i = 0; i < V; i++) tris.push(...p(k, i), ...p(k, i + 1), ...p(k + 1, i + 1), ...p(k, i), ...p(k + 1, i + 1), ...p(k + 1, i)) })
  return { tris } as Malla
}
/** ¿Desde el centro de la capa se llega a la orilla sin pasar por un bloque? */
const seEscapa = (r: Rejilla, z: number) => {
  const W = r.nx + 2, H = r.ny + 2, lleno = (x: number, y: number) => x > 0 && y > 0 && x <= r.nx && y <= r.ny && !!r.cel[x - 1 + r.nx * (y - 1 + r.ny * z)]
  const visto = new Set<number>(), pila = [Math.floor(W / 2) + W * Math.floor(H / 2)]
  while (pila.length) { const k = pila.pop()!, x = k % W, y = Math.floor(k / W); if (x < 0 || y < 0 || y >= H || visto.has(k) || lleno(x, y)) continue; if (!x || !y || x === W - 1 || y === H - 1) return true; visto.add(k); pila.push(k + 1, k - 1, k + W, k - W) }
  return false
}

test("un vaso delgado sale con la pared cerrada y abierto arriba", () => {
  for (const e of [0.8, 1.6, 2.4, 4]) for (const paso of [8, 10, 12, 16]) for (const boca of [35, 50]) {
    const { rejilla: r, avisos } = rejillaDeMalla(revolucion([[0, 0], [35, 0], [boca, 120], [boca - e, 120], [35 - e, e], [0, e]]), { ...BLOQUES_BASE, paso, medida: 120 }), que = `pared ${e}, bloque ${paso}, boca ${boca}`
    for (let z = 0; z < r.nz; z++) assert.ok(!seEscapa(r, z), `${que}: hoyo en la capa ${z} de ${r.nz}`)
    assert.ok(!r.cel[Math.floor(r.nx / 2) + r.nx * (Math.floor(r.ny / 2) + r.ny * (r.nz - 1))], `${que}: tapado`)
    assert.ok(avisos.length === 1 || e === 4, `${que}: ${avisos}`)
  }
})

test("lo macizo no cambia: ni aviso ni bloques de más", () => {
  const esfera = revolucion(Array.from({ length: 33 }, (_, i): [number, number] => { const a = (i / 32) * Math.PI - Math.PI / 2; return [Math.max(0, 50 * Math.cos(a)), 50 * Math.sin(a)] }))
  const cilindro = revolucion([[0, 0], [40, 0], [40, 60], [0, 60]])
  for (const [m, v] of [[esfera, Math.PI / 6], [cilindro, Math.PI / 4]] as [Malla, number][]) for (const paso of [6, 8, 12, 16]) {
    const { rejilla: r, avisos } = rejillaDeMalla(m, { ...BLOQUES_BASE, paso, medida: 100 }), parte = r.cel.reduce((s, c) => s + c, 0) / r.cel.length
    assert.deepEqual(avisos, [], `bloque ${paso}`)
    assert.ok(Math.abs(parte - v) < 0.11, `bloque ${paso}: ${parte} en vez de ${v}`)
  }
})
