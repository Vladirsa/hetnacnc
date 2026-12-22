// Pruebas: npx tsx --tsconfig tsconfig.json --test src/lib/generador/mesa.test.ts
// Con letras: FUENTES_DIR=/ruta/@fontsource OPENTYPE_JS=/ruta/opentype.js (como regla.test.ts) o
// FUENTE_TTF=/ruta/fuente.ttf y OPENTYPE_JS. Sin ellas se saltan las pruebas que escriben texto.
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { CRUZ_INICIO, LABERINTO_INICIO, POSAVASOS_INICIO, SOPORTE_INICIO, hacerCruz, hacerLaberinto, hacerPosavasos, hacerSoporte, paredesLaberinto, type FormaPosavasos } from "./mesa"
import { caja, exteriores } from "./poligonos"

const DIR = process.env.FUENTES_DIR || ""
const ruta = process.env.FUENTE_TTF || join(DIR, "anton", "files", "anton-latin-400-normal.woff")
const hayTexto = !!process.env.OPENTYPE_JS && existsSync(ruta)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fuente = () => { const b = readFileSync(ruta); return require(process.env.OPENTYPE_JS!).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }

test("laberinto: un solo camino entre la entrada y la salida (árbol que cubre todas las celdas)", () => {
  for (const [n, semilla] of [[6, 1], [14, 7], [30, 99]] as [number, number][]) {
    const { h, v } = paredesLaberinto(n, semilla)
    // celdas alcanzables desde la entrada
    const visto = new Set<string>(["0,0"])
    const cola: [number, number][] = [[0, 0]]
    let pasillos = 0
    while (cola.length) {
      const [i, j] = cola.pop()!
      const sig: [number, number, boolean][] = [[i - 1, j, !h[i][j]], [i + 1, j, !h[i + 1][j]], [i, j - 1, !v[i][j]], [i, j + 1, !v[i][j + 1]]]
      for (const [a, b, abierto] of sig) {
        if (!abierto || a < 0 || b < 0 || a >= n || b >= n) continue
        pasillos++
        if (!visto.has(`${a},${b}`)) { visto.add(`${a},${b}`); cola.push([a, b]) }
      }
    }
    assert.equal(visto.size, n * n, `${n}: todas las celdas se alcanzan`)
    assert.equal(pasillos / 2, n * n - 1, `${n}: sin ciclos (un solo camino)`)
    assert.equal(h[0][0], false, "entrada")
    assert.equal(h[n][n - 1], false, "salida")
    assert.equal(h[0][n - 1], true, "el resto de la orilla sigue cerrado")
  }
})

test("laberinto: misma semilla, mismo dibujo; otra semilla, otro", () => {
  const a = hacerLaberinto({ ...LABERINTO_INICIO, semilla: 3 }), b = hacerLaberinto({ ...LABERINTO_INICIO, semilla: 3 }), c = hacerLaberinto({ ...LABERINTO_INICIO, semilla: 4 })
  assert.deepEqual(a.errores, [])
  assert.equal(JSON.stringify(a.piezas[0].grabado), JSON.stringify(b.piezas[0].grabado))
  assert.notEqual(JSON.stringify(a.piezas[0].grabado), JSON.stringify(c.piezas[0].grabado))
  const k = caja(a.piezas[0].corte)
  assert.ok(Math.abs(k.x1 - k.x0 - LABERINTO_INICIO.lado) < 0.01)
  // las paredes quedan dentro del cuadro
  const g = caja(a.piezas[0].grabado)
  assert.ok(g.x0 >= k.x0 && g.y0 >= k.y0 && g.x1 <= k.x1 && g.y1 <= k.y1)
})

test("laberinto: rechaza medidas fuera de rango", () => {
  assert.ok(hacerLaberinto({ ...LABERINTO_INICIO, celdas: 5 }).errores.length)
  assert.ok(hacerLaberinto({ ...LABERINTO_INICIO, celdas: 31 }).errores.length)
  assert.ok(hacerLaberinto({ ...LABERINTO_INICIO, lado: 70 }).errores.length)
})

test("soporte de celular: una pieza, tantas capas como pidan el ancho y el grueso", () => {
  for (const [espesor, ancho, grosorTel, angulo, alto] of [[3, 70, 12, 68, 95], [6, 80, 16, 60, 110], [3, 100, 9, 75, 80], [12, 60, 20, 55, 150]] as number[][]) {
    const r = hacerSoporte({ espesor, ancho, grosorTel, angulo, alto })
    const caso = `${espesor}/${ancho}/${grosorTel}/${angulo}/${alto}`
    assert.deepEqual(r.errores, [], caso)
    assert.equal(r.piezas.length, Math.ceil(ancho / espesor), caso)
    for (const p of r.piezas) {
      assert.equal(p.corte.length, 1, `${caso}: una sola pieza, sin huecos`)
      assert.equal(exteriores(p.corte).length, 1, caso)
    }
    // el alto del perfil es el pedido
    const k = caja(r.piezas[0].corte)
    assert.ok(Math.abs(k.y1 - k.y0 - alto) < 0.5, `${caso}: alto ${k.y1 - k.y0}`)
  }
})

test("soporte de celular: rechaza medidas fuera de rango", () => {
  assert.ok(hacerSoporte({ ...SOPORTE_INICIO, angulo: 40 }).errores.length)
  assert.ok(hacerSoporte({ ...SOPORTE_INICIO, grosorTel: 30 }).errores.length)
  assert.ok(hacerSoporte({ ...SOPORTE_INICIO, espesor: 1 }).errores.length)
})

test("posavasos: una pieza por nombre, del tamaño pedido, con el nombre dentro", { skip: !hayTexto }, () => {
  const f = fuente()
  for (const forma of ["redonda", "cuadrada", "hexagonal", "corazon"] as FormaPosavasos[]) {
    const r = hacerPosavasos(f, { ...POSAVASOS_INICIO, forma, nombres: ["Rivera", "Ana / Luis", "Los Hernández"] })
    assert.deepEqual(r.errores, [], forma)
    assert.equal(r.piezas.length, 3, forma)
    for (const p of r.piezas) {
      assert.equal(p.corte.length, 1, `${forma}: sin huecos`)
      const k = caja(p.corte), t = caja(p.grabado)
      const ancho = forma === "hexagonal" ? 100 / Math.cos(Math.PI / 6) : 100
      assert.ok(Math.abs(k.x1 - k.x0 - ancho) < 1.5 || forma === "corazon", `${forma}: ancho ${k.x1 - k.x0}`)
      assert.ok(t.x0 >= k.x0 && t.x1 <= k.x1 && t.y0 >= k.y0 && t.y1 <= k.y1, `${forma}: el grabado queda dentro`)
    }
  }
  assert.ok(hacerPosavasos(f, { ...POSAVASOS_INICIO, tam: 50 }).errores.length)
  assert.ok(hacerPosavasos(f, { ...POSAVASOS_INICIO, nombres: ["  "] }).errores.length)
})

test("cruz: una pieza, el nombre en el palo y una base con ranura", { skip: !hayTexto }, () => {
  const f = fuente()
  const r = hacerCruz(f, CRUZ_INICIO)
  assert.deepEqual(r.errores, [])
  assert.equal(r.piezas.length, 2)
  const cruz = r.piezas[0], base = r.piezas[1]
  assert.equal(exteriores(cruz.corte).length, 1)
  assert.equal(base.corte.length, 2, "base con su ranura")
  // el nombre cabe en el palo (no se sale del ancho del palo)
  const t = caja(cruz.grabado), c = caja(cruz.corte)
  assert.ok(t.x1 - t.x0 <= CRUZ_INICIO.grueso + 0.01, `nombre dentro del palo: ${t.x1 - t.x0}`)
  assert.ok(t.y0 >= c.y0 && t.y1 <= c.y1)
  assert.equal(hacerCruz(f, { ...CRUZ_INICIO, base: false }).piezas.length, 1)
  assert.ok(hacerCruz(f, { ...CRUZ_INICIO, alto: 100 }).errores.length)
  assert.ok(hacerCruz(f, { ...CRUZ_INICIO, grueso: 200 }).errores.length)
})

test("proceso: el plasma no graba y quita el grabado; calibres en mm", async () => {
  const { ajustarAProceso, mmDeCalibre, REGLAS_PROCESO } = await import("./procesoCorte")
  assert.equal(mmDeCalibre("14"), 1.9)
  assert.equal(mmDeCalibre("11"), 3.04)
  assert.ok(REGLAS_PROCESO.plasma.holgura > REGLAS_PROCESO.co2.holgura)
  const r = hacerLaberinto(LABERINTO_INICIO)
  const pl = ajustarAProceso(r.dibujo, r.avisos, "plasma")
  assert.ok(!pl.dibujo.trazos.some((t) => t.capa === "grabado"))
  assert.ok(pl.avisos.length > r.avisos.length)
  const co = ajustarAProceso(r.dibujo, r.avisos, "co2")
  assert.ok(co.dibujo.trazos.some((t) => t.capa === "grabado"))
})
