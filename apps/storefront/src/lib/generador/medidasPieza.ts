// Medidas y material de la pieza principal de una malla (ronda 13, Mariana y Paola).
// Las esferas para modo espiral traen la tapa acomodada al lado: las medidas de
// toda la malla (126 × 70 × 61 mm para una esfera de 70) confundían al taller.
// La pieza es el cuerpo suelto más grande; la tapa y la argolla se dejan fuera.

export type Caja = [number, number, number]

/** Medidas (ancho × fondo × alto, mm) de una lista plana de triángulos (9 números por triángulo). */
export function medidasDe(t: number[]): Caja {
  if (t.length < 9) return [0, 0, 0]
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < t.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const v = t[i + e]
      if (v < min[e]) min[e] = v
      if (v > max[e]) max[e] = v
    }
  }
  return [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
}

/** Volumen encerrado (mm³) de una malla cerrada; 0 si no se puede saber. */
export function volumenDe(t: number[]): number {
  let v = 0
  for (let i = 0; i + 8 < t.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.slice(i, i + 9)
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6
  }
  return Math.abs(v)
}

/** Área de superficie (mm²). */
export function areaDe(t: number[]): number {
  let a = 0
  for (let i = 0; i + 8 < t.length; i += 9) {
    const ux = t[i + 3] - t[i], uy = t[i + 4] - t[i + 1], uz = t[i + 5] - t[i + 2]
    const wx = t[i + 6] - t[i], wy = t[i + 7] - t[i + 1], wz = t[i + 8] - t[i + 2]
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx
    a += Math.sqrt(cx * cx + cy * cy + cz * cz) / 2
  }
  return a
}

/** El cuerpo con la caja más grande (la pieza, no su tapa). */
export function piezaPrincipal(cuerpos: number[][]): number[] {
  let mejor: number[] = [], tam = -1
  for (const c of cuerpos) {
    const [x, y, z] = medidasDe(c)
    if (x * y * z > tam) {
      tam = x * y * z
      mejor = c
    }
  }
  return mejor
}

const DENSIDAD_PLA = 1.24 // g/cm³

/**
 * Gramos aproximados de PLA. En modo espiral la pieza es una sola pared:
 * la mitad del área (sólo el lado de afuera) por el grueso de pared. Si no,
 * el volumen sólido es un tope (el slicer usa relleno parcial).
 */
export function gramosAprox(t: number[], modoEspiral: boolean, pared = 0.5): number {
  const mm3 = modoEspiral ? (areaDe(t) / 2) * pared : volumenDe(t)
  return (mm3 / 1000) * DENSIDAD_PLA
}
