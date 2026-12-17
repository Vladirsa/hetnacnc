// Relieves 3D desde vectores (como los programas de tallado CNC): cada forma
// cerrada (o grupo, con sus huecos) levanta una superficie con un perfil:
//   domo      la orilla en cero y el centro a la altura, con curva suave
//   redondo   perfil de cuarto de círculo (bordes redondeados, centro plano si es ancho)
//   angulo    sube con un ángulo desde la orilla hasta la altura (bisel, letras en V)
//   plano     una meseta a la altura
// y se combina con lo que ya hay: sumar, quedarse con lo más alto, o restar (grabar).
// El resultado es un mapa de alturas (mm) sobre la hoja; sale a STL para el CAM 3D.
import type { P } from "@/lib/disenador/geometria"

//   punta     sube parejo hasta una cresta al centro (pirámide, cono)
//   concavo   curva hueca: sube despacio en la orilla y rápido al centro
//   suave     curva en "S": sale plana de la orilla y llega plana a la cima
// Además: tope (aplana lo que pase de esa altura), inclinación (la forma sube hacia un lado)
// y molde (todo el relieve invertido).
export type Perfil = "domo" | "redondo" | "angulo" | "punta" | "concavo" | "suave" | "plano"
export type Combinar = "sumar" | "maximo" | "minimo" | "restar" | "reemplazar"
export type Componente = {
  id: string; nombre: string; lazos: P[][]; perfil: Perfil; altura: number; angulo: number; base: number; combinar: Combinar
  /** Aplana el perfil al llegar a esta altura (mm). 0 o vacío = sin tope. */
  tope?: number
  /** Inclinación: la forma sube estos grados hacia "rumbo" (0 = derecha, 90 = arriba de la hoja). */
  inclinacion?: number
  rumbo?: number
}
export type Malla = { ancho: number; alto: number; nx: number; ny: number; res: number; z: Float32Array }

export const PERFILES: { id: Perfil; nombre: string }[] = [
  { id: "domo", nombre: "Domo" },
  { id: "redondo", nombre: "Redondo" },
  { id: "angulo", nombre: "Ángulo" },
  { id: "punta", nombre: "Punta" },
  { id: "concavo", nombre: "Cóncavo" },
  { id: "suave", nombre: "Suave" },
  { id: "plano", nombre: "Plano" },
]
export const COMBINAR: { id: Combinar; nombre: string }[] = [
  { id: "sumar", nombre: "Sumar" },
  { id: "maximo", nombre: "Lo más alto" },
  { id: "minimo", nombre: "Lo más bajo" },
  { id: "restar", nombre: "Restar (grabar)" },
  { id: "reemplazar", nombre: "Reemplazar" },
]

/** Resolución para que la malla no pase de ~maxCeldas celdas. */
export function resolucion(ancho: number, alto: number, maxCeldas = 360_000) {
  return Math.max(0.2, Math.sqrt((ancho * alto) / maxCeldas))
}

/** Máscara (1 = adentro) de los lazos con la regla par-impar: así los huecos de las letras quedan fuera. */
export function rasterizar(lazos: P[][], nx: number, ny: number, res: number): Uint8Array {
  const m = new Uint8Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    const y = (j + 0.5) * res
    const xs: number[] = []
    for (const l of lazos)
      for (let i = 0, k = l.length - 1; i < l.length; k = i++) {
        const [x1, y1] = l[k], [x2, y2] = l[i]
        if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1))
      }
    xs.sort((a, b) => a - b)
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.max(0, Math.ceil(xs[q] / res - 0.5)), i1 = Math.min(nx - 1, Math.floor(xs[q + 1] / res - 0.5))
      for (let i = i0; i <= i1; i++) m[j * nx + i] = 1
    }
  }
  return m
}

// Transformada de distancia exacta (Felzenszwalb) en 1D, sobre f (0 o infinito)
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
  }
}

/** Distancia (en celdas) de cada celda de adentro a la celda de afuera más cercana. */
export function distanciaAlBorde(m: Uint8Array, nx: number, ny: number): Float32Array {
  const INF = 1e20
  const g = new Float64Array(nx * ny)
  for (let i = 0; i < nx * ny; i++) g[i] = m[i] ? INF : 0
  const n = Math.max(nx, ny)
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1)
  const v = new Int32Array(n)
  // las orillas de la hoja cuentan como afuera: se agrega un borde virtual
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < ny; y++) f[y] = g[y * nx + x]
    edt1d(f, ny, d, v, z)
    for (let y = 0; y < ny; y++) g[y * nx + x] = Math.min(d[y], (y + 1) * (y + 1), (ny - y) * (ny - y))
  }
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) f[x] = g[y * nx + x]
    edt1d(f, nx, d, v, z)
    for (let x = 0; x < nx; x++) g[y * nx + x] = Math.min(d[x], (x + 1) * (x + 1), (nx - x) * (nx - x))
  }
  const out = new Float32Array(nx * ny)
  for (let i = 0; i < nx * ny; i++) out[i] = m[i] ? Math.sqrt(g[i]) : 0
  return out
}

/** Altura del perfil a una distancia d (mm) del borde; D = la distancia más grande dentro de la forma. */
export function alturaPerfil(c: Pick<Componente, "perfil" | "altura" | "angulo">, d: number, D: number): number {
  if (d <= 0) return 0
  const h = c.altura
  if (c.perfil === "plano") return h
  if (c.perfil === "angulo") return Math.min(h, d * Math.tan((Math.max(1, Math.min(89, c.angulo)) * Math.PI) / 180))
  if (c.perfil === "redondo") {
    const r = Math.min(D, h) // radio del borde redondeado
    if (d >= r) return h
    return h - r + Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)))
  }
  const t = Math.min(1, d / Math.max(1e-6, D))
  if (c.perfil === "punta") return h * t
  if (c.perfil === "concavo") return h * (1 - Math.sqrt(Math.max(0, 1 - t * t)))
  if (c.perfil === "suave") return h * t * t * (3 - 2 * t)
  // domo: curva suave que llega a la altura en el centro
  return h * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)))
}

export function calcularRelieve(componentes: Componente[], hoja: { ancho: number; alto: number }, o: { res?: number; suavizado?: number; molde?: boolean } = {}): Malla {
  const res = o.res || resolucion(hoja.ancho, hoja.alto)
  const nx = Math.max(2, Math.round(hoja.ancho / res)), ny = Math.max(2, Math.round(hoja.alto / res))
  const z = new Float32Array(nx * ny)
  for (const c of componentes) {
    if (!c.lazos.length) continue
    const m = rasterizar(c.lazos, nx, ny, res)
    const dist = distanciaAlBorde(m, nx, ny)
    let D = 0
    for (let i = 0; i < dist.length; i++) if (dist[i] > D) D = dist[i]
    D *= res
    const tope = c.tope && c.tope > 0 ? c.tope : Infinity
    // Inclinación: un plano que sube hacia "rumbo"; arranca en cero en el punto más atrasado de la forma
    const pend = c.inclinacion ? Math.tan((Math.max(-60, Math.min(60, c.inclinacion)) * Math.PI) / 180) : 0
    const ux = Math.cos(((c.rumbo || 0) * Math.PI) / 180), uy = Math.sin(((c.rumbo || 0) * Math.PI) / 180)
    let pMin = Infinity
    if (pend)
      for (let i = 0; i < nx * ny; i++)
        if (m[i]) {
          const pr = (i % nx) * res * ux + Math.floor(i / nx) * res * uy
          if (pr < pMin) pMin = pr
        }
    for (let i = 0; i < nx * ny; i++) {
      if (!m[i]) continue
      let h = Math.min(tope, alturaPerfil(c, dist[i] * res, D)) + c.base
      if (pend) h += ((i % nx) * res * ux + Math.floor(i / nx) * res * uy - pMin) * pend
      if (c.combinar === "sumar") z[i] += h
      else if (c.combinar === "maximo") z[i] = Math.max(z[i], h)
      else if (c.combinar === "minimo") z[i] = Math.min(z[i], h)
      else if (c.combinar === "reemplazar") z[i] = h
      else z[i] -= h
    }
  }
  const pasadas = Math.max(0, Math.min(6, Math.round(o.suavizado || 0)))
  for (let p = 0; p < pasadas; p++) suavizar(z, nx, ny)
  // Molde: el negativo del relieve (lo más alto queda como el fondo de la cavidad)
  if (o.molde) {
    let max = -Infinity
    for (let i = 0; i < z.length; i++) if (z[i] > max) max = z[i]
    for (let i = 0; i < z.length; i++) z[i] = z[i] - max
  }
  return { ancho: nx * res, alto: ny * res, nx, ny, res, z }
}

function suavizar(z: Float32Array, nx: number, ny: number) {
  const c = new Float32Array(z)
  for (let y = 1; y < ny - 1; y++)
    for (let x = 1; x < nx - 1; x++) {
      const i = y * nx + x
      z[i] = (c[i] * 4 + c[i - 1] + c[i + 1] + c[i - nx] + c[i + nx]) / 8
    }
}

export function rango(m: Malla) {
  let min = Infinity, max = -Infinity
  for (let i = 0; i < m.z.length; i++) {
    if (m.z[i] < min) min = m.z[i]
    if (m.z[i] > max) max = m.z[i]
  }
  return { min, max }
}

/**
 * STL binario cerrado: la superficie del relieve encima de un bloque de "espesor" mm.
 * Lo que se restó baja desde la cara de arriba del bloque (como un grabado).
 * paso: cada cuántas celdas (para que el archivo no pese de más).
 */
export function relieveSTL(m: Malla, espesor: number, paso = 1): ArrayBuffer {
  const s = Math.max(1, Math.round(paso))
  const nx = Math.floor((m.nx - 1) / s) + 1, ny = Math.floor((m.ny - 1) / s) + 1
  const { min } = rango(m)
  const piso = min < 0 ? -min : 0 // si hay grabado, el bloque se recorre para que el fondo quede arriba de cero
  const X = (i: number) => i * s * m.res + m.res / 2
  const Y = (j: number) => j * s * m.res + m.res / 2
  const Z = (i: number, j: number) => espesor + piso + m.z[Math.min(m.ny - 1, j * s) * m.nx + Math.min(m.nx - 1, i * s)]
  const tris: number[] = []
  const t = (a: number[], b: number[], c: number[]) => tris.push(...a, ...b, ...c)
  // arriba
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = [X(i), Y(j), Z(i, j)], b = [X(i + 1), Y(j), Z(i + 1, j)], c = [X(i + 1), Y(j + 1), Z(i + 1, j + 1)], d = [X(i), Y(j + 1), Z(i, j + 1)]
      t(a, b, c)
      t(a, c, d)
    }
  // abajo
  const x0 = X(0), x1 = X(nx - 1), y0 = Y(0), y1 = Y(ny - 1)
  t([x0, y0, 0], [x1, y1, 0], [x1, y0, 0])
  t([x0, y0, 0], [x0, y1, 0], [x1, y1, 0])
  // paredes
  for (let i = 0; i < nx - 1; i++) {
    t([X(i), y0, 0], [X(i + 1), y0, 0], [X(i + 1), y0, Z(i + 1, 0)])
    t([X(i), y0, 0], [X(i + 1), y0, Z(i + 1, 0)], [X(i), y0, Z(i, 0)])
    t([X(i), y1, 0], [X(i + 1), y1, Z(i + 1, ny - 1)], [X(i + 1), y1, 0])
    t([X(i), y1, 0], [X(i), y1, Z(i, ny - 1)], [X(i + 1), y1, Z(i + 1, ny - 1)])
  }
  for (let j = 0; j < ny - 1; j++) {
    t([x0, Y(j), 0], [x0, Y(j + 1), Z(0, j + 1)], [x0, Y(j + 1), 0])
    t([x0, Y(j), 0], [x0, Y(j), Z(0, j)], [x0, Y(j + 1), Z(0, j + 1)])
    t([x1, Y(j), 0], [x1, Y(j + 1), 0], [x1, Y(j + 1), Z(nx - 1, j + 1)])
    t([x1, Y(j), 0], [x1, Y(j + 1), Z(nx - 1, j + 1)], [x1, Y(j), Z(nx - 1, j)])
  }
  const n = tris.length / 9
  const buf = new ArrayBuffer(84 + n * 50)
  const dv = new DataView(buf)
  dv.setUint32(80, n, true)
  for (let k = 0; k < n; k++) {
    const o = 84 + k * 50
    const p = tris.slice(k * 9, k * 9 + 9)
    const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2]
    let nx2 = uy * vz - uz * vy, ny2 = uz * vx - ux * vz, nz2 = ux * vy - uy * vx
    const l = Math.hypot(nx2, ny2, nz2) || 1
    nx2 /= l
    ny2 /= l
    nz2 /= l
    dv.setFloat32(o, nx2, true)
    dv.setFloat32(o + 4, ny2, true)
    dv.setFloat32(o + 8, nz2, true)
    for (let q = 0; q < 9; q++) dv.setFloat32(o + 12 + q * 4, p[q], true)
  }
  return buf
}
