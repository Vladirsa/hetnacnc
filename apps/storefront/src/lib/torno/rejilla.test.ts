import { describe, expect, test } from "bun:test"
import * as THREE from "three"
import { indicesRejilla, normalesRejilla } from "./rejilla"

/** Pieza de prueba: un balaustre con panza, cintura y un escalón, en rejilla. */
function rejilla(nY: number, nT: number) {
  const pos = new Float32Array((nY + 1) * (nT + 1) * 3)
  let i = 0
  for (let iy = 0; iy <= nY; iy++) {
    const x = (300 * iy) / nY
    const r = (x < 60 ? 28 : x < 62 ? 18 : 18 + 8 * Math.sin((x - 62) / 40)) + 0.6 * Math.cos(x / 3)
    for (let it = 0; it <= nT; it++) {
      const th = (2 * Math.PI * it) / nT
      const rr = r + (x > 200 ? 1.5 * Math.cos(12 * th) : 0) // estrías al final
      pos[i++] = x - 150
      pos[i++] = rr * Math.cos(th)
      pos[i++] = rr * Math.sin(th)
    }
  }
  return pos
}

describe("malla en rejilla del torno", () => {
  test("los índices son los mismos triángulos que armaba la vista", () => {
    const nY = 7, nT = 5
    const viejo: number[] = []
    for (let iy = 0; iy < nY; iy++) for (let it = 0; it < nT; it++) { const a = iy * (nT + 1) + it, b = a + nT + 1; viejo.push(a, b, a + 1, b, b + 1, a + 1) }
    expect(Array.from(indicesRejilla(nY, nT))).toEqual(viejo)
  })

  test("las normales apuntan igual que las de three.js (la luz no cambia de lado)", () => {
    const nY = 300, nT = 144
    const pos = rejilla(nY, nT)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos.slice(), 3))
    geo.setIndex(new THREE.BufferAttribute(indicesRejilla(nY, nT), 1))
    geo.computeVertexNormals()
    const ref = geo.getAttribute("normal").array as Float32Array
    const nor = new Float32Array(pos.length)
    normalesRejilla(pos, nor, nY, nT)
    let peor = 1, suma = 0, n = 0
    for (let iy = 1; iy < nY; iy++) {
      for (let it = 1; it < nT; it++) { // la costura (columna 0 y nT) three.js la deja con media normal: ahí la nuestra es mejor
        const o = (iy * (nT + 1) + it) * 3
        const dot = nor[o] * ref[o] + nor[o + 1] * ref[o + 1] + nor[o + 2] * ref[o + 2]
        if (dot < peor) peor = dot
        suma += dot; n++
      }
    }
    expect(suma / n).toBeGreaterThan(0.999)
    expect(peor).toBeGreaterThan(0.9) // sólo en el filo del escalón difieren un poco
  })

  test("en la costura la normal sale completa (three.js la deja a medias y se ve una raya)", () => {
    const nY = 40, nT = 36
    const pos = rejilla(nY, nT)
    const nor = new Float32Array(pos.length)
    normalesRejilla(pos, nor, nY, nT)
    for (let iy = 0; iy <= nY; iy++) {
      const a = iy * (nT + 1) * 3, b = a + nT * 3
      expect(nor[a]).toBeCloseTo(nor[b], 6)
      expect(nor[a + 1]).toBeCloseTo(nor[b + 1], 6)
      expect(nor[a + 2]).toBeCloseTo(nor[b + 2], 6)
      expect(Math.hypot(nor[a], nor[a + 1], nor[a + 2])).toBeCloseTo(1, 5)
    }
  })

  test("es varias veces más rápido que computeVertexNormals", () => {
    const nY = 600, nT = 240
    const pos = rejilla(nY, nT)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos.slice(), 3))
    geo.setIndex(new THREE.BufferAttribute(indicesRejilla(nY, nT), 1))
    const nor = new Float32Array(pos.length)
    normalesRejilla(pos, nor, nY, nT) // calentar
    const t0 = performance.now()
    for (let k = 0; k < 5; k++) normalesRejilla(pos, nor, nY, nT)
    const nuestro = (performance.now() - t0) / 5
    const t1 = performance.now()
    geo.computeVertexNormals()
    const three = performance.now() - t1
    console.log(`normales de ${(((nY + 1) * (nT + 1)) / 1000).toFixed(0)}k puntos: nuestras ${nuestro.toFixed(1)} ms · three.js ${three.toFixed(1)} ms`)
    expect(nuestro * 2).toBeLessThan(three)
  })
})
