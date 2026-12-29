import { describe, expect, test } from "bun:test"

import { type TableroC, muebleCompleto } from "./componentes"
import { CUARTO_INICIO, ESCENA_INICIO, PLANTILLAS, armarEscena, plantilla } from "./escenaMuebles"
import { herrajeDe } from "./herrajes"
import { type Cuerpo, cuerposDeMueble, daeDeMueble, stlDeMueble } from "./modelo3d"
import { TABLEROS_INICIO } from "./tableros"

const armar = (t: TableroC[]) => muebleCompleto(t, { ...TABLEROS_INICIO, union: "biblioteca", herraje: herrajeDe("confirmat"), herrajes: [], grosor: 16, varios: true, material: "melamina-blanca", tirador: "jaladera", disenoFrente: "liso" } as Parameters<typeof muebleCompleto>[1])
const area = (c: number[][]) => Math.abs(c.reduce((s, [x, y], i) => { const [a, b] = c[(i + 1) % c.length]; return s + x * b - a * y }, 0) / 2)
/** volumen con signo: sólo sale positivo e igual al de la pieza si está cerrada y con las caras hacia afuera */
const volumen = (c: Cuerpo) => c.caras.reduce((s, k) => s + k.slice(2).reduce((t, _, i) => { const [p, q, r] = [c.puntos[k[0]], c.puntos[k[i + 1]], c.puntos[k[i + 2]]]; return t + (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6 }, 0), 0)
const cerrado = (c: Cuerpo) => {
  const o = new Map<string, number>()
  for (const k of c.caras) k.forEach((a, i) => { const b = k[(i + 1) % k.length], id = a < b ? `${a}-${b}` : `${b}-${a}`; o.set(id, (o.get(id) || 0) + (a < b ? 1 : -1)) })
  return [...o.values()].every((v) => v === 0)
}

describe("modelo 3D para SketchUp", () => {
  for (const [id] of PLANTILLAS)
    test(`${id}: cada tabla cerrada, con su volumen y hacia afuera`, () => {
      const pl = plantilla(id)
      const m = armar(armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } }).tableros)
      const c = cuerposDeMueble(m)
      m.piezas.forEach((p, i) => {
        const v = (area(p.contorno) - p.huecos.reduce((s, h) => s + area(h), 0)) * p.grosor
        expect([p.nombre, cerrado(c[i]), Math.abs(volumen(c[i]) - v) < v * 1e-4 + 1]).toEqual([p.nombre, true, true])
      })
      for (const x of c.slice(m.piezas.length)) expect([x.nombre, cerrado(x), volumen(x) > 0]).toEqual([x.nombre, true, true])
    })

  test("DAE: una pieza por tabla, con nombre, color, mueble y milímetros", () => {
    const m = armar(armarEscena(plantilla("recta").items, { ...ESCENA_INICIO, cuarto: CUARTO_INICIO }).tableros)
    const c = cuerposDeMueble(m), d = daeDeMueble(c, "Cocina <de> \"Ana\" & Co")
    expect(d.match(/<geometry /g)).toHaveLength(c.length)
    expect(d).toContain('meter="0.001"')
    expect(d).toContain("Z_UP")
    expect(d).toContain('name="Refuerzo para colgar"')
    expect(d).toContain('name="Cocina &lt;de&gt; &quot;Ana&quot; &amp; Co"')
    expect(d).not.toMatch(/NaN|undefined|Infinity/)
  })

  test("STL: tamaño exacto del archivo y sin triángulos rotos", () => {
    const m = armar(armarEscena(plantilla("recta").items, { ...ESCENA_INICIO, cuarto: CUARTO_INICIO }).tableros)
    const b = stlDeMueble(cuerposDeMueble(m)), v = new DataView(b), n = v.getUint32(80, true)
    expect(b.byteLength).toBe(84 + n * 50)
    for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) expect(Number.isFinite(v.getFloat32(84 + i * 50 + k * 4, true))).toBe(true)
  })

  test("un tramo girado 90° queda en su pared y no se deforma", () => {
    const p = { piezas: [{ nombre: "Tabla", plano: "horizontal" as const, contorno: [[1000, 0], [1600, 0], [1600, 300], [1000, 300]] as [number, number][], huecos: [], desfase: 0, grosor: 16, material: "melamina-blanca" }] }
    const [c] = cuerposDeMueble(p, [{ x0: 900, x1: 2000, origen: 1000, giro: Math.PI / 2, dx: 50, dy: 20 }])
    const de = (k: number) => [Math.min(...c.puntos.map((q) => q[k])), Math.max(...c.puntos.map((q) => q[k]))].map(Math.round)
    expect([de(0), de(1), de(2)]).toEqual([[-250, 50], [20, 620], [0, 16]])
    expect(Math.round(volumen(c))).toBe(600 * 300 * 16)
  })
})

test("cocina en L: el modelo sale en escuadra, no en una sola fila", () => {
  const pl = plantilla("L"), e = armarEscena(pl.items, { ...ESCENA_INICIO, cuarto: { ...CUARTO_INICIO, ...pl.cuarto } }), m = armar(e.tableros)
  const largo = (c: Cuerpo[], k: number) => { const v = c.flatMap((x) => x.puntos.map((q) => q[k])); return Math.max(...v) - Math.min(...v) }
  const recta = cuerposDeMueble(m), ele = cuerposDeMueble(m, e.colocacion)
  expect(largo(ele, 0)).toBeLessThan(largo(recta, 0) - 1000)
  expect(largo(ele, 1)).toBeGreaterThan(1200)
  // ningún mueble de un tramo queda metido en los del otro
  const cajas = ele.filter((c) => c.grupo !== "Herrajes").map((c) => [0, 1, 2].map((k) => [Math.min(...c.puntos.map((q) => q[k])), Math.max(...c.puntos.map((q) => q[k]))]))
  const deA = recta.filter((c) => c.grupo !== "Herrajes").map((c, i) => c.puntos[0][0] === ele[i].puntos[0][0] && c.puntos[0][1] === ele[i].puntos[0][1])
  let choques = 0
  cajas.forEach((a, i) => cajas.forEach((b, j) => { if (deA[i] && !deA[j] && a.every((r, k) => Math.min(r[1], b[k][1]) - Math.max(r[0], b[k][0]) > 1)) choques++ }))
  expect(choques).toBe(0)
})
