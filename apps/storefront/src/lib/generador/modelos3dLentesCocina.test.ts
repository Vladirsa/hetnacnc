// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/generador/modelos3dLentesCocina.test.ts`
import assert from "node:assert/strict"
import { resolve } from "node:path"
import { test } from "node:test"

import { construirMalla, limpiarValores, valoresIniciales } from "./modelos3d"
import { MODELOS_COCINA } from "./modelos3dCocina"
import { MODELOS_LENTES, ejeBisagra } from "./modelos3dLentes"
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
/** Cuerpos sueltos que debe traer cada archivo (los demás, uno) */
const cuerpos = (id: string, v: Record<string, number>) => (id.startsWith("armazon-") ? 3 + (v.muestra ? 1 : 0) : ["topes-oreja-lentes", "aros-rodillo"].includes(id) ? 2 : 1)

async function revisar(id: string, cambios: Record<string, number> = {}) {
  const m = [...MODELOS_LENTES, ...MODELOS_COCINA].find((x) => x.id === id)!
  const v = limpiarValores(m, { ...valoresIniciales(m), ...cambios })
  const que = `${id} ${JSON.stringify(cambios)}`
  const r = await construirMalla(m, v, await manifold())
  assert.ok(r.cerrado, `${que}: no cierra`)
  const piezas = separarCuerpos(r.tris)
  assert.equal(piezas.length, cuerpos(id, v), `${que}: número de piezas`)
  for (const t of piezas) {
    assert.ok(volumenMalla(t) > 0.05, `${que}: una pieza casi sin volumen`)
    let z = Infinity
    for (let i = 2; i < t.length; i += 3) z = Math.min(z, t[i])
    assert.ok(Math.abs(z) < 1e-6, `${que}: una pieza no apoya en la cama`)
  }
  return { ...r, piezas }
}
const caja = (t: number[]) => {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]
  t.forEach((n, i) => { a[i % 3] = Math.min(a[i % 3], n); b[i % 3] = Math.max(b[i % 3], n) })
  return { a, b, m: b.map((x, i) => x - a[i]) }
}

for (const m of [...MODELOS_LENTES, ...MODELOS_COCINA])
  test(`${m.id}: de fábrica, y con cada medida en sus dos topes`, async () => {
    await revisar(m.id)
    for (const p of m.params) for (const v of [p.min, p.max]) await revisar(m.id, { [p.k]: v })
    await revisar(m.id, Object.fromEntries(m.params.map((p) => [p.k, p.min])))
    await revisar(m.id, Object.fromEntries(m.params.map((p) => [p.k, p.max])))
  })

test("taza medidora: le caben los mililitros pedidos", async () => {
  for (const ml of [5, 15, 240]) {
    const r = await revisar("taza-medidora", { ml, pared: 2 })
    // lleno hasta el borde: el hueco es lo que le falta al vaso macizo
    const d = Math.cbrt((4 * ml * 1000 * 1.6) / Math.PI), h = (ml * 1000) / ((Math.PI * d * d) / 4)
    assert.ok(Math.abs(r.medidas[2] - h - 2) < 0.01)
    // área del hueco, medida en la malla: triángulos del piso (z = 2) dentro del vaso
    let area = 0
    for (let i = 0; i < r.tris.length; i += 9) {
      const t = r.tris.slice(i, i + 9)
      if ([2, 5, 8].every((j) => Math.abs(t[j] - 2) < 1e-4)) area += ((t[3] - t[0]) * (t[7] - t[1]) - (t[6] - t[0]) * (t[4] - t[1])) / 2
    }
    assert.ok(Math.abs((area * h) / 1000 - ml) < ml * 0.01, `${ml} ml: salen ${(area * h) / 1000}`)
  }
})

/** La varilla del archivo (cara de afuera en la cama) puesta en su bisagra: 90° = abierta, 0° = doblada. */
async function choque(id: string, cambios: Record<string, number>, grados: number[]) {
  const w = await manifold(), m = MODELOS_LENTES.find((x) => x.id === id)!
  const p = limpiarValores(m, { ...valoresIniciales(m), ...cambios }), r = await revisar(id, cambios)
  const [frente, varilla] = [...r.piezas].sort((a, b) => caja(b).b[1] - caja(a).b[1])
  const solido = (t: number[]) => {
    const n = new Map<string, number>(), v: number[] = [], f: number[] = []
    for (let i = 0; i < t.length; i += 3) {
      const c = t.slice(i, i + 3).map((x) => x.toFixed(5)).join()
      if (!n.has(c)) { n.set(c, v.length / 3); v.push(t[i], t[i + 1], t[i + 2]) }
      f.push(n.get(c)!)
    }
    const c: number[] = []
    for (let i = 0; i < f.length; i += 3) if (f[i] !== f[i + 1] && f[i + 1] !== f[i + 2] && f[i] !== f[i + 2]) c.push(f[i], f[i + 1], f[i + 2])
    return w.Manifold.ofMesh({ numProp: 3, vertProperties: new Float32Array(v), triVerts: new Uint32Array(c) })
  }
  const centro = (t: number[], cual: (x: number, z: number) => boolean) => {
    const ys = t.filter((_, i) => i % 3 === 1 && cual(t[i - 1], t[i + 1]))
    return (Math.min(...ys) + Math.max(...ys)) / 2
  }
  const e = ejeBisagra(p), cf = caja(frente), cv = caja(varilla), cx = (cf.a[0] + cf.b[0]) / 2
  const yf = centro(frente, (x, z) => x > cf.b[0] - 1 && z > e.z), yv = centro(varilla, (x) => x < cv.a[0] + 1)
  const F = solido(frente), V = solido(varilla).translate([-cv.a[0] - e.grueso / 2, -yv, -e.grueso / 2])
  assert.ok(F.volume() > 100 && V.volume() > 100)
  return grados.map((a) => {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180)
    const puesta = V.warp((v: number[]) => { const [x, , z] = v; v[0] = -x * c - z * s; v[2] = x * s - z * c })
    return F.intersect(puesta.translate([cx + e.x, yf, e.z])).volume() as number
  })
}

for (const m of MODELOS_LENTES.filter((x) => x.id.startsWith("armazon-")))
  test(`${m.id}: la varilla abre, dobla sin chocar y hace tope`, async () => {
    for (const cambios of [{}, { tornillo: 3.2, mica: 4 }, { talon: 0, nariz: 8 }, { alto: 24, aro: 7 }] as Record<string, number>[]) {
      const libre = await choque(m.id, cambios, [90, 60, 30, 0])
      assert.ok(libre.every((v) => v < 0.05), `${JSON.stringify(cambios)}: choca ${libre.map((v) => v.toFixed(2))}`)
    }
    assert.ok((await choque(m.id, {}, [105]))[0] > 0.2, "al abrir de más debe topar con el frente")
  })

test("armazones: el descanso de la nariz existe en todas las formas y crece con su medida", async () => {
  const w = await manifold()
  const { Manifold, Mesh } = w
  for (const m of MODELOS_LENTES.filter((x) => x.id.startsWith("armazon-")))
    for (const cambios of [{}, { lente: 44, alto: 30, puente: 22 }] as Record<string, number>[]) {
      const alto = async (nariz: number) => {
        const v = limpiarValores(m, { ...valoresIniciales(m), ...cambios, nariz })
        const { piezas } = await revisar(m.id, { ...cambios, nariz })
        const f = [...piezas].sort((a, b) => caja(b).b[1] - caja(a).b[1])[0], b = caja(f), cx = (b.a[0] + b.b[0]) / 2
        const malla = new Mesh({ numProp: 3, vertProperties: Float32Array.from(f), triVerts: Uint32Array.from({ length: f.length / 3 }, (_, i) => i) })
        malla.merge()
        // lo que sobresale hacia la cara, de centro a centro de los lentes
        const g = Math.max(v.grueso, 1.2 + v.mica + 1.3), W = v.lente + v.puente
        const n = new Manifold(malla).trimByPlane([0, 0, 1], g + 0.01).intersect(Manifold.cube([W, 400, 99]).translate([cx - W / 2, -200, 0]))
        return n.isEmpty() ? 0 : n.boundingBox().max[2] - g
      }
      assert.ok(Math.abs((await alto(8)) - 8) < 0.1 && Math.abs((await alto(3)) - 3) < 0.1, `${m.id} ${JSON.stringify(cambios)}: sin descanso de nariz`)
      assert.equal(await alto(0), 0)
    }
})

test("cocina: el embudo entra en el cuello con todo y costillas, y las medidas son las pedidas", async () => {
  for (const tubo of [8, 16, 35]) {
    const r = await revisar("embudo-cocina", { tubo, pared: 1.2 })
    let radio = 0
    for (let i = 0; i < r.tris.length; i += 3) if (r.tris[i + 2] > r.medidas[2] - 10) radio = Math.max(radio, Math.hypot(r.tris[i] - (caja(r.tris).a[0] + r.medidas[0] / 2), r.tris[i + 1] - (caja(r.tris).a[1] + r.medidas[1] / 2)))
    assert.ok(radio * 2 <= tubo + 0.1 && radio * 2 > tubo * 0.75, `tubo ${tubo}: ${radio * 2}`)
  }
  assert.ok(Math.abs((await revisar("raspador-masa", { ancho: 90 })).medidas[1] - 90) < 0.05)
  assert.ok(Math.abs((await revisar("colgador-utensilios", { sale: 32 })).medidas[2] - 37) < 0.05)
})

test("descansa cucharas: el fondo de la muesca queda arriba del piso", async () => {
  const { Manifold, Mesh } = await manifold()
  for (const c of [{ alto: 10 }, { alto: 10, ranura: 20, lugares: 1 }, { alto: 12, ranura: 16, lugares: 1 }, { lugares: 4 }] as Record<string, number>[]) {
    const { tris } = await revisar("descansa-cucharas", c)
    const malla = new Mesh({ numProp: 3, vertProperties: Float32Array.from(tris), triVerts: Uint32Array.from({ length: tris.length / 3 }, (_, i) => i) })
    malla.merge()
    // cortado a 5.5 mm, el plato sigue siendo un anillo cerrado (un contorno afuera y uno adentro)
    assert.equal(new Manifold(malla).slice(5.5).toPolygons().length, 2, JSON.stringify(c))
  }
})
