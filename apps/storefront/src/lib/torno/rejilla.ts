/**
 * Malla en rejilla de una pieza de revolución: (nY + 1) puntos a lo largo por (nT + 1) alrededor, donde la última
 * columna repite a la primera (cierra la vuelta). Aquí están los índices de los triángulos y las normales.
 *
 * Las normales salen de los vecinos de cada punto, en una sola pasada sobre los números. Dan lo mismo que
 * `computeVertexNormals` de three.js pero varias veces más rápido, y eso es lo que deja usar una malla mucho más
 * fina sin que la vista se trabe al mover un control ni al simular el corte en un celular.
 */

/** Triángulos de la rejilla (mismo orden de vértices que usaba la vista: a, b, a+1 y b, b+1, a+1). */
export function indicesRejilla(nY: number, nT: number): Uint32Array {
  const idx = new Uint32Array(nY * nT * 6)
  let k = 0
  for (let iy = 0; iy < nY; iy++) {
    for (let it = 0; it < nT; it++) {
      const a = iy * (nT + 1) + it
      const b = a + nT + 1
      idx[k++] = a; idx[k++] = b; idx[k++] = a + 1
      idx[k++] = b; idx[k++] = b + 1; idx[k++] = a + 1
    }
  }
  return idx
}

/**
 * Llena `nor` con la normal de cada punto de `pos` (x, y, z seguidos). El sentido es el que corresponde al orden
 * de los triángulos de `indicesRejilla`, para que la luz caiga igual que con `computeVertexNormals`.
 */
export function normalesRejilla(pos: Float32Array, nor: Float32Array, nY: number, nT: number): void {
  const fila = (nT + 1) * 3
  for (let iy = 0; iy <= nY; iy++) {
    const A0 = (iy > 0 ? iy - 1 : iy) * fila
    const B0 = (iy < nY ? iy + 1 : iy) * fila
    const F = iy * fila
    for (let it = 0; it <= nT; it++) {
      const A = A0 + it * 3, B = B0 + it * 3
      // alrededor: la columna nT es la misma que la 0, así que sus vecinas son la nT-1 y la 1
      const C = F + (it > 0 ? it - 1 : nT - 1) * 3, D = F + (it < nT ? it + 1 : 1) * 3
      const ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2] // a lo largo
      const vx = pos[D] - pos[C], vy = pos[D + 1] - pos[C + 1], vz = pos[D + 2] - pos[C + 2] // alrededor
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      const m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      const o = F + it * 3
      nor[o] = nx / m; nor[o + 1] = ny / m; nor[o + 2] = nz / m
    }
  }
}
