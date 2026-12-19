// Pruebas: `npx tsx --tsconfig tsconfig.json --test src/lib/relieve/barrido.test.ts`
import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { interpretar } from "@/lib/simulador/gcode"
import { alturaPunta, generarBarrido, simplificar } from "./barrido"
import type { Malla } from "./relieve"

/** Hoja de ancho × alto con celdas de `res` mm y altura h(x, y) en el centro de cada celda. */
function malla(ancho: number, alto: number, res: number, h: (x: number, y: number) => number): Malla {
  const nx = Math.round(ancho / res), ny = Math.round(alto / res)
  const z = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = h((i + 0.5) * res, (j + 0.5) * res)
  return { ancho, alto, nx, ny, res, z }
}
const base = { avance: 1500, rpm: 18000, espesor: 18 }
const ok = (r: ReturnType<typeof generarBarrido>) => {
  assert.equal(r.ok, true, r.ok ? "" : r.motivo)
  return r as Extract<typeof r, { ok: true }>
}
const puntos = (codigo: string) =>
  codigo.split("\n").filter((l) => l.startsWith("G1 X")).map((l) => ({
    x: Number(/X(-?[\d.]+)/.exec(l)![1]), y: Number(/Y(-?[\d.]+)/.exec(l)![1]), z: Number(/Z(-?[\d.]+)/.exec(l)![1]),
  }))

/** Posiciones X/Y en el orden del programa (rápidos y cortes). */
const recorrido = (codigo: string) =>
  codigo.split("\n").filter((l) => /^G[01] X/.test(l)).map((l) => ({ x: Number(/X(-?[\d.]+)/.exec(l)![1]), y: Number(/Y(-?[\d.]+)/.exec(l)![1]) }))

describe("barrido de un relieve", () => {
  test("un relieve plano no tiene nada que tallar", () => {
    const r = generarBarrido(malla(40, 40, 0.5, () => 5), { ...base, fresa: { diametro: 3, tipo: "bola" } })
    assert.equal(r.ok, false)
  })

  test("sobre una esfera, la punta de bola sigue la esfera desplazada (sin comerse ni dejar de tallar)", () => {
    const R = 20, c = 25
    const esfera = malla(50, 50, 0.1, (x, y) => Math.sqrt(Math.max(0, R * R - (x - c) ** 2 - (y - c) ** 2)))
    const r = 1.5 // fresa de bola de 3 mm
    for (const d of [0, 5, 10, 15]) {
      const punta = alturaPunta(esfera, c + d, c, { diametro: 3, tipo: "bola" })
      const esperada = Math.sqrt((R + r) ** 2 - d * d) - r // el centro de la bola corre sobre una esfera de radio R + r
      assert.ok(Math.abs(punta - esperada) < 0.06, `d=${d}: punta ${punta} vs ${esperada}`)
    }
  })

  test("fresa plana junto a una pared: sube justo cuando la pared entra al radio de la fresa", () => {
    const pared = malla(40, 20, 0.1, (x) => (x >= 20 ? 5 : 0))
    const f = { diametro: 4, tipo: "plana" as const }
    assert.ok(alturaPunta(pared, 17, 10, f) < 0.01) // a 3 mm de la pared (radio 2): sigue abajo
    assert.ok(Math.abs(alturaPunta(pared, 18.5, 10, f) - 5) < 0.01) // a 1.5 mm: ya sube a la altura de la pared
  })

  test("nunca baja de lo que permite el relieve (sin comerse nada) en un relieve irregular", () => {
    const m = malla(30, 30, 0.25, (x, y) => 3 + 2 * Math.sin(x / 2) * Math.cos(y / 3))
    const f = { diametro: 3, tipo: "bola" as const }
    for (const [x, y] of [[5, 5], [12.3, 7.7], [20, 25], [29.5, 0.5]] as const) {
      const punta = alturaPunta(m, x, y, f)
      // la bola, con su punta ahí, no puede estar adentro de ninguna celda cercana
      for (let j = 0; j < m.ny; j++)
        for (let i = 0; i < m.nx; i++) {
          const d2 = ((i + 0.5) * m.res - x) ** 2 + ((j + 0.5) * m.res - y) ** 2
          if (d2 > 1.5 * 1.5) continue
          const sup = punta + (1.5 - Math.sqrt(1.5 * 1.5 - d2)) // superficie de la bola sobre esa celda
          assert.ok(sup >= m.z[j * m.nx + i] - 1e-4)
        }
    }
  })

  test("el programa lo entiende el simulador, Z0 es lo más alto y todo lo demás queda en Z negativa", () => {
    const m = malla(30, 20, 0.5, (x, y) => 4 * Math.exp(-(((x - 15) / 6) ** 2 + ((y - 10) / 5) ** 2)))
    const r = ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "bola" }, pasoLateralPct: 25 }))
    const p = puntos(r.codigo)
    assert.ok(p.length > 50)
    assert.ok(Math.max(...p.map((q) => q.z)) <= 0.0001)
    assert.ok(Math.min(...p.map((q) => q.z)) < -3) // la cima del domo queda en Z0, el piso unos 4 mm abajo
    assert.ok(r.codigo.startsWith("%") && r.codigo.trim().endsWith("%"))
    const sim = interpretar(r.codigo, { ancho: 30, largo: 20, alto: r.alturaMaterial, cero: "esquina" })
    assert.deepEqual(sim.alarmas.filter((a) => a.nivel === "error"), [])
    assert.ok(Math.abs(r.alturaMaterial - (18 + Math.max(...m.z))) < 0.001) // bloque + lo más alto del relieve
  })

  test("dentro de la hoja: todo X/Y queda entre 0 y el tamaño de la hoja", () => {
    const m = malla(30, 20, 0.5, (x) => x / 10)
    const p = puntos(ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "plana" } })).codigo)
    for (const q of p) assert.ok(q.x >= -1e-6 && q.x <= 30 + 1e-6 && q.y >= -1e-6 && q.y <= 20 + 1e-6)
  })

  test("zigzag alterna el sentido; sin zigzag levanta entre líneas", () => {
    const m = malla(30, 20, 0.5, (x) => x / 10)
    const zz = recorrido(ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "plana" }, pasoLateralPct: 100 })).codigo).slice(0, -1)
    // la primera línea va de izquierda a derecha; la siguiente regresa
    const fila = (y: number) => zz.filter((q) => Math.abs(q.y - y) < 1e-6)
    const ys = [...new Set(zz.map((q) => q.y))]
    const f1 = fila(ys[0]).slice(0, 2), f2 = fila(ys[1]) // (el último G0 X0 Y0 es el regreso a casa)
    assert.ok(f1[f1.length - 1].x > f1[0].x)
    assert.ok(f2[f2.length - 1].x < f2[0].x)
    const sin = ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "plana" }, pasoLateralPct: 100, zigzag: false }))
    const sube = (c: string) => c.split("\n").filter((l) => l.startsWith("G0 Z")).length
    assert.ok(sube(sin.codigo) > sube(ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "plana" }, pasoLateralPct: 100 })).codigo))
  })

  test("en dirección Y las líneas recorren la hoja a lo largo", () => {
    const m = malla(30, 20, 0.5, (_x, y) => y / 5)
    const p = recorrido(ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "plana" }, direccion: "y", pasoLateralPct: 100 })).codigo)
    assert.ok(Math.abs(p[1].x - p[0].x) < 1e-6 && Math.abs(p[1].y - p[0].y) > 5) // X fija y Y recorre la hoja
  })

  test("un programa demasiado largo pide más separación", () => {
    const m = malla(100, 100, 0.5, (x) => x / 10)
    const r = generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "bola" }, pasoLateralPct: 1, maxLineas: 2000 })
    assert.equal(r.ok, false)
  })

  test("avisa si el relieve es muy profundo para sólo acabar con bola", () => {
    const m = malla(40, 40, 0.5, (x) => (x > 20 ? 12 : 0))
    const r = ok(generarBarrido(m, { ...base, fresa: { diametro: 3, tipo: "bola" }, pasoLateralPct: 50 }))
    assert.ok(r.avisos.some((a) => a.includes("desbasta")))
  })

  test("simplificar quita puntos sobre la recta y conserva extremos y esquinas", () => {
    const rec = Array.from({ length: 20 }, (_, i) => [i, i * 0.5] as [number, number])
    assert.equal(simplificar(rec, 0.01).length, 2)
    const esq: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 1], [4, 2]]
    const s = simplificar(esq, 0.01)
    assert.deepEqual(s[0], [0, 0])
    assert.deepEqual(s[s.length - 1], [4, 2])
    assert.ok(s.some((p) => p[0] === 2)) // la esquina se queda
  })
})
