// Piezas 3D de ejemplo para las herramientas que piden subir un STL (Moldes, Partir
// modelo). Se arman aquí, girando un perfil alrededor del eje Z, para no guardar
// archivos de 100 KB en el sitio. Son mallas cerradas (cada arista une dos
// triángulos) y con volumen positivo, como pide el generador de moldes.
import { mallaSTL, type Malla } from "./vectores"

type Perfil = [number, number][] // [radio, altura] en mm, polígono cerrado

function girar(perfil: Perfil, segmentos: number): Malla {
  const tris: number[] = []
  const pt = (r: number, z: number, a: number) => [r * Math.cos(a), r * Math.sin(a), z]
  for (let i = 0; i < perfil.length; i++) {
    const [r1, z1] = perfil[i]
    const [r2, z2] = perfil[(i + 1) % perfil.length]
    if (r1 === 0 && r2 === 0) continue // tramo sobre el eje: cierra el sólido
    for (let k = 0; k < segmentos; k++) {
      const a = (2 * Math.PI * k) / segmentos
      const b = (2 * Math.PI * (k + 1)) / segmentos
      const A = pt(r1, z1, a), B = pt(r1, z1, b), C = pt(r2, z2, b), D = pt(r2, z2, a)
      if (r1 === 0) tris.push(...A, ...C, ...D)
      else if (r2 === 0) tris.push(...A, ...B, ...C)
      else tris.push(...A, ...B, ...C, ...A, ...C, ...D)
    }
  }
  // Orientación hacia afuera: si el volumen sale negativo se voltea cada triángulo
  let vol = 0
  for (let i = 0; i < tris.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = tris.slice(i, i + 9)
    vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6
  }
  if (vol < 0) {
    for (let i = 0; i < tris.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        const t = tris[i + 3 + k]
        tris[i + 3 + k] = tris[i + 6 + k]
        tris[i + 6 + k] = t
      }
    }
  }
  return { tris, avisos: [] }
}

/** Peón de ajedrez de 47 mm, sólido: para probar el generador de moldes. */
export function peonDeEjemplo(): Malla {
  return girar(
    [[0, 0], [14, 0], [14, 2], [12, 4], [8, 7], [6, 12], [5, 20], [8, 22], [8, 24], [5, 25], [5, 27], [9, 28], [9, 30], [6, 31], [8, 34], [8, 40], [6, 44], [3, 46], [0, 47]],
    48
  )
}

/** Jarrón de 36 cm con pared de 4 mm (hueco por dentro): más grande que casi cualquier cama, para probar Partir modelo. */
export function jarronDeEjemplo(): Malla {
  return girar(
    [[0, 0], [60, 0], [95, 40], [120, 110], [125, 170], [100, 240], [70, 300], [62, 340], [75, 360], [71, 360], [58, 340], [66, 300], [96, 240], [121, 170], [116, 110], [91, 40], [56, 4], [0, 4]],
    64
  )
}

/** Corazón inflado de 80 mm, de pie sobre su punta recortada: para probar los bloques. */
export function corazonDeEjemplo(): Malla {
  // esfera deformada: el contorno es la curva del corazón y se adelgaza hacia la orilla
  const N = 72, M = 24, tris: number[] = []
  const p = (i: number, j: number) => {
    const t = (2 * Math.PI * i) / N, f = (Math.PI * j) / M, r = Math.sin(f), y = 15 * Math.cos(f)
    const cx = 16 * Math.sin(t) ** 3, cz = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    return [cx * r * 2.5, y, Math.max(-36, cz * r * 2.5)]
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = p(i, j), b = p((i + 1) % N, j), c = p((i + 1) % N, j + 1), d = p(i, j + 1)
    if (j) tris.push(...a, ...b, ...c)
    if (j < M - 1) tris.push(...a, ...c, ...d)
  }
  return { tris, avisos: [] }
}

export function archivoSTL(nombre: string, m: Malla): File {
  return new File([mallaSTL(m)], nombre, { type: "model/stl" })
}
