import { describe, expect, test } from "bun:test"
import * as THREE from "three"

import { LADO_MAXIMO_VISTA, mallaVista } from "./malla-vista"
import type { Malla } from "./relieve"

/** Relieve de prueba: un domo y una grada, en una rejilla de nx × ny celdas de `res` mm. */
function relieve(nx: number, ny: number, res: number): Malla {
  const z = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * res, y = j * res, d = Math.hypot(x - nx * res * 0.35, y - ny * res * 0.5)
    z[j * nx + i] = Math.max(0, 6 * (1 - (d / 60) ** 2)) + (x > nx * res * 0.8 ? 3 : 0)
  }
  return { nx, ny, res, ancho: nx * res, alto: ny * res, z } as Malla
}

describe("malla de la vista 3D del relieve", () => {
  test("un relieve de 600 × 400 mm calculado en fino entra completo (antes se veía a 300 puntos por lado)", () => {
    const m = relieve(612, 408, 0.98)
    const v = mallaVista(m, 18)
    expect(v.paso).toBe(1)
    expect([v.vx, v.vy]).toEqual([612, 408])
    expect(v.pos.length).toBe(612 * 408 * 3)
    expect(v.idx.length).toBe(611 * 407 * 6)
  })

  test("un relieve más grande que el tope se adelgaza sin pasarse", () => {
    const v = mallaVista(relieve(1500, 900, 0.4), 18)
    expect(v.paso).toBe(3)
    expect(Math.max(v.vx, v.vy)).toBeLessThanOrEqual(LADO_MAXIMO_VISTA)
  })

  test("los puntos quedan en su lugar: x, y de la rejilla y z = espesor + altura", () => {
    const m = relieve(120, 80, 1.5), v = mallaVista(m, 18)
    for (const [i, j] of [[0, 0], [37, 22], [119, 79]]) {
      const k = (j * v.vx + i) * 3
      expect(v.pos[k]).toBeCloseTo(i * 1.5, 4)
      expect(v.pos[k + 1]).toBeCloseTo(j * 1.5, 4)
      expect(v.pos[k + 2]).toBeCloseTo(18 + m.z[j * m.nx + i], 4)
    }
  })

  test("las normales apuntan hacia arriba y coinciden con las de three.js", () => {
    const m = relieve(200, 140, 1), v = mallaVista(m, 18)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(v.pos.slice(), 3))
    geo.setIndex(new THREE.BufferAttribute(v.idx, 1))
    geo.computeVertexNormals()
    const ref = geo.getAttribute("normal").array as Float32Array
    let suma = 0, n = 0, abajo = 0
    for (let j = 1; j < v.vy - 1; j++) for (let i = 1; i < v.vx - 1; i++) {
      const k = (j * v.vx + i) * 3
      if (v.nor[k + 2] <= 0) abajo++
      suma += v.nor[k] * ref[k] + v.nor[k + 1] * ref[k + 1] + v.nor[k + 2] * ref[k + 2]
      n++
    }
    expect(abajo).toBe(0)
    expect(suma / n).toBeGreaterThan(0.999)
  })

  test("los triángulos miran hacia arriba (sentido contrario al reloj visto desde arriba)", () => {
    const v = mallaVista(relieve(10, 8, 2), 5)
    for (let q = 0; q < v.idx.length; q += 3) {
      const [a, b, c] = [v.idx[q] * 3, v.idx[q + 1] * 3, v.idx[q + 2] * 3]
      const cruz = (v.pos[b] - v.pos[a]) * (v.pos[c + 1] - v.pos[a + 1]) - (v.pos[b + 1] - v.pos[a + 1]) * (v.pos[c] - v.pos[a])
      expect(cruz).toBeGreaterThan(0)
    }
  })

  test("un cuarto de millón de puntos se arma en pocos milisegundos", () => {
    const m = relieve(612, 408, 0.98)
    mallaVista(m, 18)
    const t0 = performance.now()
    for (let k = 0; k < 5; k++) mallaVista(m, 18)
    const ms = (performance.now() - t0) / 5
    console.log(`malla de ${(612 * 408 / 1000).toFixed(0)}k puntos: ${ms.toFixed(1)} ms`)
    expect(ms).toBeLessThan(120)
  })
})
