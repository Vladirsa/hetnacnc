// Pruebas: `cd apps/storefront && bun test src/lib/muebles/retazosUso.test.ts`
import assert from "node:assert/strict"
import { test } from "node:test"

import { PLANTILLAS, acomodarMueble, armar, estadoDe } from "./estudio"

const HOJA = { largo: 2440, ancho: 1220, separacion: 8.35, margen: 10, conVeta: false, etiquetas: true }
const MEL = "Melamina blanca 18 mm"
const ropero = () => armar(estadoDe("ropero")).mueble

test("sin retazos el acomodo es el mismo de siempre", () => {
  const m = ropero()
  const a = acomodarMueble(m, HOJA), b = acomodarMueble(m, { ...HOJA, retazos: [] })
  assert.deepEqual(a.enRetazos, [])
  assert.deepEqual(b.hojas, a.hojas)
  assert.equal(b.trazos.length, a.trazos.length)
})

test("un retazo grande del mismo material ahorra una hoja nueva", () => {
  const m = ropero()
  const antes = acomodarMueble(m, HOJA)
  const con = acomodarMueble(m, { ...HOJA, retazos: [{ id: "r1", material: MEL, largo: 1866, ancho: 1220 }] })
  assert.equal(con.enRetazos.length, 1)
  assert.equal(con.enRetazos[0].id, "r1")
  assert.ok(con.hojas.length < antes.hojas.length, `${antes.hojas.length} → ${con.hojas.length}`)
  assert.deepEqual(con.noCaben, [])
})

test("cada pieza se corta una sola vez, con número único, y lo del retazo queda dentro del retazo", () => {
  for (const p of PLANTILLAS.slice(0, 20)) {
    const { mueble } = armar(estadoDe(p.id))
    const nombres = [...new Set(acomodarMueble(mueble, HOJA).grupos.map((g) => g.nombre))]
    const retazos = nombres.flatMap((material, i) => [{ id: `a${i}`, material, largo: 900, ancho: 450 }, { id: `b${i}`, material, largo: 1500, ancho: 700 }])
    const a = acomodarMueble(mueble, { ...HOJA, retazos })
    const todas = [...a.hojas, ...a.enRetazos.map((r) => r.hoja)].flatMap((h) => h.colocadas)
    assert.equal(todas.length + a.noCaben.length, mueble.piezas.length, `${p.id}: piezas`)
    assert.equal(new Set(todas.map((c) => c.id)).size, todas.length, `${p.id}: ninguna repetida`)
    assert.equal(new Set(todas.map((c) => c.n)).size, todas.length, `${p.id}: números únicos`)
    assert.equal(a.piezas, mueble.piezas.length)
    for (const r of a.enRetazos)
      for (const c of r.hoja.colocadas) assert.ok(c.x >= HOJA.margen - 1e-6 && c.y >= HOJA.margen - 1e-6 && c.x + c.w <= r.largo - HOJA.margen + 1e-6 && c.y + c.h <= r.ancho - HOJA.margen + 1e-6, `${p.id}: ${c.nombre} se sale del retazo ${r.largo}×${r.ancho}`)
    assert.equal(new Set(a.enRetazos.map((r) => r.id)).size, a.enRetazos.length, `${p.id}: un retazo no se usa dos veces`)
  }
})

test("un retazo de otro material o demasiado chico no se usa", () => {
  const m = ropero()
  const a = acomodarMueble(m, { ...HOJA, retazos: [{ id: "x", material: "Melamina nogal 18 mm", largo: 2000, ancho: 1200 }, { id: "y", material: MEL, largo: 320, ancho: 310 }] })
  assert.deepEqual(a.enRetazos, [])
  assert.equal(a.hojas.length, acomodarMueble(m, HOJA).hojas.length)
})

test("con veta: el retazo se usa en el sentido de su veta, y sin el dato no se usa", () => {
  const m = ropero()
  const veta = { ...HOJA, conVeta: true }
  // tira del final de una hoja: mide 1220 × 503, pero la veta corre por los 503
  const atravesado = acomodarMueble(m, { ...veta, retazos: [{ id: "r", material: MEL, largo: 1220, ancho: 503, vetaLargo: false }] })
  for (const r of atravesado.enRetazos) {
    assert.deepEqual([r.largo, r.ancho], [503, 1220], "el acomodo lo ve con la veta a lo largo de los 503")
    assert.ok(r.hoja.colocadas.every((c) => !c.girada && c.w <= 503 - 2 * HOJA.margen + 1e-6), "ninguna pieza queda atravesada a la veta")
  }
  // los zoclos (964 mm a lo largo de la veta) no caben en 503: no deben ir ahí
  assert.ok(!atravesado.enRetazos.some((r) => r.hoja.colocadas.some((c) => c.nombre.startsWith("Zoclo"))))
  // el mismo retazo con la veta a lo largo sí los recibe
  const derecho = acomodarMueble(m, { ...veta, retazos: [{ id: "r", material: MEL, largo: 1220, ancho: 503, vetaLargo: true }] })
  assert.ok(derecho.enRetazos.some((r) => r.hoja.colocadas.some((c) => c.nombre.startsWith("Zoclo"))))
  // un retazo guardado sin saber su veta no se usa cuando se respeta la veta…
  assert.deepEqual(acomodarMueble(m, { ...veta, retazos: [{ id: "r", material: MEL, largo: 1866, ancho: 1220 }] }).enRetazos, [])
  // …y sí cuando no importa
  assert.equal(acomodarMueble(m, { ...HOJA, retazos: [{ id: "r", material: MEL, largo: 1866, ancho: 1220 }] }).enRetazos.length, 1)
})

test("en el dibujo de corte ningún retazo ni hoja se encima con otro", () => {
  const m = ropero()
  const casos = [
    [{ id: "a", material: MEL, largo: 1866, ancho: 1220 }],
    [{ id: "a", material: MEL, largo: 900, ancho: 450 }, { id: "b", material: MEL, largo: 1500, ancho: 700 }],
    [{ id: "a", material: MEL, largo: 1220, ancho: 600 }],
    [{ id: "a", material: MEL, largo: 1000, ancho: 400 }, { id: "b", material: MEL, largo: 1220, ancho: 600 }, { id: "c", material: "HDF / fibracel 3 mm", largo: 2000, ancho: 1100 }],
  ]
  for (const retazos of casos) {
    const a = acomodarMueble(m, { ...HOJA, retazos })
    // los marcos de hoja: contornos cerrados de 4 esquinas tan grandes como una hoja o un retazo usado
    const tamanos = [[HOJA.largo, HOJA.ancho], ...a.enRetazos.map((r) => [r.largo, r.ancho])]
    const marcos = a.trazos
      .filter((t) => t.cerrado)
      .map((t) => ({ y0: Math.min(...t.pts.map((q) => q[1])), y1: Math.max(...t.pts.map((q) => q[1])), w: Math.max(...t.pts.map((q) => q[0])) - Math.min(...t.pts.map((q) => q[0])) }))
      .map((b) => ({ ...b, h: b.y1 - b.y0 }))
      .filter((b) => tamanos.some(([L, A]) => Math.abs(b.w - L) < 0.5 && Math.abs(b.h - A) < 0.5))
    assert.equal(marcos.length, a.hojas.length + a.enRetazos.length, `un marco por hoja y por retazo (${retazos.map((r) => r.id).join("")})`)
    const orden = [...marcos].sort((p, q) => q.y1 - p.y1)
    for (let k = 1; k < orden.length; k++) assert.ok(orden[k].y1 <= orden[k - 1].y0 - 100, `bloques ${k - 1} y ${k} se enciman o quedan pegados (${retazos.map((r) => `${r.largo}x${r.ancho}`).join(", ")})`)
  }
})

test("sin retazos, el dibujo queda exactamente donde quedaba (misma separación entre grupos)", () => {
  const a = acomodarMueble(ropero(), HOJA)
  const ys = a.trazos.flatMap((t) => t.pts.map((q) => q[1]))
  const n = a.grupos[0].hojas.length
  assert.ok(Math.abs(Math.max(...ys) - HOJA.ancho) < 1, "la primera hoja arranca en 0..ancho")
  // el segundo grupo empieza 400 mm debajo de la última hoja del primero
  const esperado = -(n * (HOJA.ancho + 150) + 250)
  assert.ok(Math.abs(Math.min(...ys) - esperado) < 1, `fondo ${Math.min(...ys)} vs ${esperado}`)
})

test("el dibujo de corte incluye las piezas del retazo", () => {
  const m = ropero()
  const sin = acomodarMueble(m, HOJA)
  const con = acomodarMueble(m, { ...HOJA, retazos: [{ id: "r1", material: MEL, largo: 1866, ancho: 1220 }] })
  const contornos = (a: typeof sin) => a.trazos.filter((t) => t.cerrado && t.capa !== "ETIQUETA" && t.capa !== "MATERIAL").length
  assert.ok(contornos(con) >= m.piezas.length, "al menos un contorno por pieza")
  assert.ok(Math.abs(contornos(con) - contornos(sin)) <= 2, `mismos contornos de pieza con y sin retazo (${contornos(sin)} vs ${contornos(con)})`)
})
