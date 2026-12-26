// La malla con que se DIBUJA el relieve en la vista 3D.
//
// Antes la vista tomaba a lo más 300 puntos por lado del relieve ya calculado (en un tablero de 600 mm, un punto cada
// 2 mm): se perdía la mitad del detalle que el propio diseño ya tenía. Aquí se usan hasta 720 por lado (lo normal es
// que entre completo) y las normales salen directo de las alturas, en una pasada: no hace falta el
// `computeVertexNormals` de three.js, que con tantos puntos tardaba lo suficiente para sentirse al mover un control.
import type { Malla } from "./relieve"

export type MallaVista = {
  /** x, y, z de cada punto (mm); z ya incluye el espesor del tablero */
  pos: Float32Array
  /** normal de cada punto */
  nor: Float32Array
  /** triángulos (vistos desde arriba, en sentido contrario al reloj) */
  idx: Uint32Array
  /** puntos a lo ancho y a lo alto */
  vx: number
  vy: number
  /** cada cuántas celdas del relieve se toma un punto (1 = todas) */
  paso: number
}

export const LADO_MAXIMO_VISTA = 720

export function mallaVista(m: Malla, espesor: number, ladoMaximo = LADO_MAXIMO_VISTA): MallaVista {
  const paso = Math.max(1, Math.ceil(Math.max(m.nx, m.ny) / Math.max(2, ladoMaximo)))
  const vx = Math.floor((m.nx - 1) / paso) + 1, vy = Math.floor((m.ny - 1) / paso) + 1
  const pos = new Float32Array(vx * vy * 3), nor = new Float32Array(vx * vy * 3)
  const z = m.z, nx = m.nx, res = m.res
  for (let j = 0; j < vy; j++) {
    const mj = Math.min(m.ny - 1, j * paso)
    for (let i = 0; i < vx; i++) {
      const mi = Math.min(nx - 1, i * paso), k = (j * vx + i) * 3
      pos[k] = mi * res
      pos[k + 1] = mj * res
      pos[k + 2] = espesor + z[mj * nx + mi]
    }
  }
  // normales: la pendiente entre los vecinos de cada punto (en las orillas, hacia un solo lado)
  for (let j = 0; j < vy; j++) {
    const ja = j > 0 ? j - 1 : j, jb = j < vy - 1 ? j + 1 : j
    for (let i = 0; i < vx; i++) {
      const ia = i > 0 ? i - 1 : i, ib = i < vx - 1 ? i + 1 : i
      const k = (j * vx + i) * 3, A = (j * vx + ia) * 3, B = (j * vx + ib) * 3, C = (ja * vx + i) * 3, D = (jb * vx + i) * 3
      const dx = pos[B] - pos[A], dy = pos[D + 1] - pos[C + 1]
      const px = dx > 0 ? (pos[B + 2] - pos[A + 2]) / dx : 0, py = dy > 0 ? (pos[D + 2] - pos[C + 2]) / dy : 0
      const largo = Math.sqrt(px * px + py * py + 1)
      nor[k] = -px / largo
      nor[k + 1] = -py / largo
      nor[k + 2] = 1 / largo
    }
  }
  const idx = new Uint32Array(Math.max(0, (vx - 1) * (vy - 1) * 6))
  let q = 0
  for (let j = 0; j < vy - 1; j++) {
    for (let i = 0; i < vx - 1; i++) {
      const a = j * vx + i, b = a + vx
      idx[q++] = a; idx[q++] = a + 1; idx[q++] = b
      idx[q++] = a + 1; idx[q++] = b + 1; idx[q++] = b
    }
  }
  return { pos, nor, idx, vx, vy, paso }
}
