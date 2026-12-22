// node --test (tsx): npx tsx --tsconfig tsconfig.json --test src/lib/generador/multicapa.test.ts
import assert from "node:assert/strict"
import { test } from "node:test"

import { type P, cajaDibujo, dentro } from "./geo2d"
import { MULTICAPA_INICIO, type CapaMulticapa, type OpcionesMulticapa, hacerMulticapa, muestrear, umbralesAutomaticos } from "./multicapa"
import type { Imagen } from "./trazado"

const imagen = (w: number, h: number, f: (x: number, y: number) => number): Imagen => {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      data[i] = data[i + 1] = data[i + 2] = f(x, y)
      data[i + 3] = 255
    }
  return { data, width: w, height: h }
}
// lomas suaves: muchos tonos, con islas claras y pozos oscuros
const lomas = imagen(300, 200, (x, y) => 127 + 120 * Math.sin(x / 22) * Math.cos(y / 19))
// escalones concéntricos: 5 tonos, el centro oscuro
const anillos = imagen(200, 200, (x, y) => [10, 70, 130, 190, 250][Math.min(4, Math.floor(Math.hypot(x - 100, y - 100) / 18))])

// a media resolución, para las pruebas que no miden la orilla
const rapida = (im: Imagen, o: OpcionesMulticapa) => hacerMulticapa(im, o, undefined, 400)

/** ¿Hay material en p? par-impar sobre los cortes */
const material = (c: CapaMulticapa, p: P) => c.trazos.filter((t) => t.capa === "corte" && dentro(p, t.pts)).length % 2 === 1
/** Material a menos de `r` mm de p */
const cerca = (c: CapaMulticapa, [x, y]: P, r: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => material(c, [x + r * Math.cos((i * Math.PI) / 4), y + r * Math.sin((i * Math.PI) / 4)]))

test("salen las capas pedidas, de 2 a 5, y la 1 es una placa entera", () => {
  for (const n of [2, 3, 4, 5]) {
    const r = rapida(anillos, { ...MULTICAPA_INICIO, capas: n })
    assert.equal(r.capas.length, n)
    assert.equal(r.umbrales.length, n - 1)
    assert.equal(r.capas[0].huecos, 0)
    assert.ok(r.capas.slice(1).every((c) => c.huecos > 0))
  }
})

test("cada capa se apoya en la de abajo, con el fondo oscuro o claro", () => {
  for (const fondo of ["oscuro", "claro"] as const) for (const sueltas of ["pegar", "quitar"] as const) {
    const r = hacerMulticapa(lomas, { ...MULTICAPA_INICIO, capas: 5, fondo, sueltas, barrenos: false })
    assert.equal(r.capas.length, 5)
    let enAire = 0, puntos = 0
    for (let x = 2; x < r.ancho; x += 5) for (let y = 2; y < r.alto; y += 5)
      for (let k = 1; k < r.capas.length; k++) if (material(r.capas[k], [x, y])) { puntos++; if (!material(r.capas[k - 1], [x, y]) && !cerca(r.capas[k - 1], [x, y], 0.4)) enAire++ }
    assert.ok(puntos > 2000)
    // en la orilla se toleran 0.4 mm del redondeo del contorno; más adentro, nada en el aire
    assert.equal(enAire, 0, `${fondo}/${sueltas}: ${enAire} de ${puntos}`)
    // el marco queda completo: ningún corte se le mete
    for (const c of r.capas) for (const t of c.trazos.slice(1)) {
      const b = cajaDibujo([t])
      assert.ok(b.x0 > 11.4 && b.y0 > 11.4 && b.x1 < r.ancho - 11.4 && b.y1 < r.alto - 11.4, "corte dentro del marco")
    }
  }
})

test("lo oscuro queda al fondo; al voltear, lo claro", () => {
  const c: P = [125, 125]
  const osc = rapida(anillos, { ...MULTICAPA_INICIO, capas: 3 })
  assert.ok(!material(osc.capas[2], c) && !material(osc.capas[1], c))
  const cla = rapida(anillos, { ...MULTICAPA_INICIO, capas: 3, fondo: "claro" })
  assert.ok(material(cla.capas[2], c))
})

test("piezas sueltas: pegar deja guía grabada; puente y quitar dejan cada capa de una pieza", () => {
  const base = { ...MULTICAPA_INICIO, capas: 4 }
  const pegar = rapida(lomas, base)
  assert.ok(pegar.capas.some((c) => c.sueltas > 0))
  assert.ok(pegar.dibujo.trazos.some((t) => t.capa === "grabado"))
  for (const sueltas of ["puentes", "quitar"] as const) {
    const r = rapida(lomas, { ...base, sueltas })
    assert.ok(r.capas.every((c) => c.sueltas === 0), sueltas)
    assert.ok(!r.dibujo.trazos.some((t) => t.capa === "grabado"))
  }
})

test("los umbrales que devuelve, puestos a mano, dan lo mismo", () => {
  for (const fondo of ["oscuro", "claro"] as const) {
    const a = rapida(lomas, { ...MULTICAPA_INICIO, capas: 4, fondo })
    const b = rapida(lomas, { ...MULTICAPA_INICIO, capas: 4, fondo, umbrales: a.umbrales })
    assert.deepEqual(b.capas, a.capas)
  }
})

test("mandala: los gajos son iguales entre sí y en espejo", () => {
  const g = Uint8Array.from({ length: 200 * 160 }, (_, i) => (i * 7919) % 251)
  const s = muestrear(g, 200, 160, 101, 101, 4, 20)
  for (let y = 0; y < 101; y++) for (let x = 0; x < 101; x++) {
    assert.ok(Math.abs(s[y * 101 + x] - s[y * 101 + 100 - x]) <= 1)
    assert.ok(Math.abs(s[y * 101 + x] - s[(100 - y) * 101 + x]) <= 1)
  }
})

test("círculo: barrenos en el marco, iguales en todas las capas", () => {
  const r = rapida(lomas, { ...MULTICAPA_INICIO, forma: "circulo", gajos: 8, ancho: 300 })
  assert.equal(r.alto, 300)
  for (const c of r.capas) {
    assert.deepEqual(c.trazos.slice(1, 4), r.capas[0].trazos.slice(1, 4))
    const b = cajaDibujo(c.trazos)
    assert.ok(b.x0 > -0.01 && b.x1 < 300.01)
  }
})

test("imagen lisa o de dos tonos: avisa y no truena", () => {
  const lisa = rapida(imagen(80, 80, () => 200), MULTICAPA_INICIO)
  assert.equal(lisa.capas.length, 1)
  assert.ok(lisa.avisos.some((a) => a.includes("contraste")))
  assert.deepEqual(umbralesAutomaticos(new Uint8Array(100).fill(90), null, 4), [])
  const dos = rapida(imagen(200, 200, (x, y) => (Math.hypot(x - 100, y - 100) < 50 ? 0 : 255)), { ...MULTICAPA_INICIO, capas: 5 })
  assert.ok(dos.capas.length >= 2 && dos.capas.length <= 5)
})

test("silueta de dos tonos: sola pasa a escalones y cada capa abre lo pedido", () => {
  const disco = imagen(300, 300, (x, y) => (Math.hypot(x - 150, y - 150) < 60 ? 0 : 255))
  const r = rapida(disco, { ...MULTICAPA_INICIO, capas: 4, ancho: 300, escalon: 6, barrenos: false })
  assert.equal(r.modo, "escalones")
  const anchos = r.capas.slice(1).map((c) => { const b = cajaDibujo(c.trazos.slice(1)); return b.x1 - b.x0 })
  assert.deepEqual(anchos.map((a) => Math.round(a / 4)), [30, 33, 36]) // 120, 132 y 144 mm
  assert.equal(rapida(lomas, MULTICAPA_INICIO).modo, "tonos")
})
