// Convierte un modelo 3D (o una imagen) en bloques para armar que se imprimen (disenar/stl-a-bloques).
//
//   1. rejilla    — el modelo se vuelve celdas del tamaño del bloque (rayos verticales con número de
//                   vueltas: aguanta partes encimadas y normales al revés)
//   2. color      — por franjas de altura, al azar o de una imagen; las celdas que no se ven no tienen
//                   color propio, así salen bloques más grandes
//   3. acomodo    — cada capa se cubre con los bloques más grandes, cuatrapeados con la de abajo
//   4. revisión   — qué bloques quedan amarrados; los sueltos se reacomodan o se les pone apoyo
//   5. geometría  — un sólido por tipo de bloque, con la unión elegida (bloques3dPiezas.ts)
//
// Pura (sin DOM). Medidas en mm.
import { SUB, marcarTriangulo, partesDelgadas, ponerDelgadas } from "./bloques3dDelgado"
import type { Malla } from "./vectores"

export type Union = "botones" | "espiga" | "pernos" | "imanes" | "liso"
export type AltoBloque = "normal" | "bajo" | "cubo"
/** Alto del bloque entre su paso (lo que mide un botón de lado). */
export const ALTOS: Record<AltoBloque, number> = { normal: 1.2, bajo: 0.4, cubo: 1 }

export type OpcionesBloques = {
  /** lo que mide cada botón de lado (8 = el tamaño estándar) */
  paso: number
  alto: AltoBloque
  /** lo que debe medir el lado más largo del modelo armado */
  medida: number
  /** qué eje del archivo va hacia arriba */
  arriba: "x" | "y" | "z"
  /** cuántos bloques de pared; 0 = macizo */
  pared: number
  /** botones de largo del bloque más grande */
  largoMax: number
  /** permite bloques de 2 de ancho */
  anchos: boolean
  /** todo va sobre una placa de una pieza, que amarra la primera capa */
  placa: boolean
  /** pone bloques de apoyo debajo de lo que queda suelto */
  apoyos: boolean
  /** parte de la celda que debe tener material para contar (0 a 1) */
  detalle: number
  union: Union
  /** los bloques que quedan a la vista por arriba van sin botones */
  tapas: boolean
}
export const BLOQUES_BASE: OpcionesBloques = { paso: 8, alto: "normal", medida: 160, arriba: "z", pared: 2, largoMax: 6, anchos: true, placa: true, apoyos: true, detalle: 0.4, union: "botones", tapas: false }

/** Celdas del modelo. `cel`: 0 vacía; 1… = color + 1; LIBRE = no se ve y toma cualquier color. */
export type Rejilla = { nx: number; ny: number; nz: number; cel: Uint8Array; apoyo?: Uint8Array }
export const LIBRE = 255
/** Hasta aquí responde bien el navegador. */
export const MAX_CELDAS = 400_000
export const MAX_BLOQUES = 15_000

export type Bloque = {
  x: number; y: number; z: number
  /** celdas en x y en y */
  a: number; b: number
  color: number
  /** no tiene nada encima: puede ir sin botones */
  tapa: boolean
  apoyo: boolean
  /** no quedó amarrado al resto */
  suelto?: boolean
}
const celda = (r: Rejilla, x: number, y: number, z: number) => (x < 0 || y < 0 || z < 0 || x >= r.nx || y >= r.ny || z >= r.nz ? 0 : r.cel[x + r.nx * (y + r.ny * z)])

// ───────────────────────── 1. De la malla a las celdas ─────────────────────────
const GIROS = { z: [0, 1, 2], y: [2, 0, 1], x: [1, 2, 0] } as const // cuál coordenada del archivo queda en x, y, z

/** Cuántas celdas saldrían, sin calcularlas. */
export function celdasDe(m: Malla, op: Pick<OpcionesBloques, "paso" | "alto" | "medida" | "arriba">): { n: [number, number, number]; escala: number } {
  const g = GIROS[op.arriba], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], t = m.tris
  for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) { const v = t[i + g[e]]; if (v < lo[e]) lo[e] = v; if (v > hi[e]) hi[e] = v }
  const tam = [0, 1, 2].map((e) => hi[e] - lo[e]), k = op.medida / Math.max(...tam, 1e-9), h = op.paso * ALTOS[op.alto]
  return { n: [0, 1, 2].map((e) => Math.max(1, Math.round((tam[e] * k) / (e === 2 ? h : op.paso)))) as [number, number, number], escala: k }
}

/** El modelo en celdas: cuenta cuánto material hay en cada una con 3 × 3 rayos por celda. */
export function rejillaDeMalla(m: Malla, op: OpcionesBloques): { rejilla: Rejilla; avisos: string[] } {
  const avisos: string[] = [], g = GIROS[op.arriba], t = m.tris
  const { n: [nx, ny, nz] } = celdasDe(m, op)
  if (nx * ny * nz > MAX_CELDAS) throw new Error("Salen demasiados bloques. Usa un bloque más grande o una medida final más chica.")
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) { const v = t[i + g[e]]; if (v < lo[e]) lo[e] = v; if (v > hi[e]) hi[e] = v }
  // las celdas se estiran un poco para que el modelo las llene completas
  const S = SUB, NX = nx * S, NY = ny * S, fx = NX / Math.max(1e-9, hi[0] - lo[0]), fy = NY / Math.max(1e-9, hi[1] - lo[1]), fz = nz / Math.max(1e-9, hi[2] - lo[2])
  const fino = new Uint8Array(NX * NY * nz * S)
  const cruces: number[][] = Array.from({ length: NX * NY }, () => [])
  // el corrimiento evita que un rayo pase justo por una arista del modelo
  const dx = 0.5 + 0.00137, dy = 0.5 + 0.00219
  for (let i = 0; i < t.length; i += 9) {
    const p = [0, 3, 6].map((q) => [(t[i + q + g[0]] - lo[0]) * fx - dx, (t[i + q + g[1]] - lo[1]) * fy - dy, (t[i + q + g[2]] - lo[2]) * fz])
    marcarTriangulo(fino, [NX, NY, nz * S], p.map(([x, y, z]) => [x + dx, y + dy, z * S]))
    const [A, B, C] = p, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])
    if (Math.abs(det) < 1e-12) continue
    const s = det > 0 ? 1 : -1
    const x0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), x1 = Math.min(NX - 1, Math.floor(Math.max(A[0], B[0], C[0])))
    const y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), y1 = Math.min(NY - 1, Math.floor(Math.max(A[1], B[1], C[1])))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((B[0] - x) * (C[1] - y) - (C[0] - x) * (B[1] - y)) / det, v = ((C[0] - x) * (A[1] - y) - (A[0] - x) * (C[1] - y)) / det, w = 1 - u - v
      if (u < 0 || v < 0 || w < 0) continue
      cruces[x + NX * y].push(u * A[2] + v * B[2] + w * C[2], s)
    }
  }
  const lleno = new Float32Array(nx * ny * nz), rayos = new Uint8Array(nx * ny)
  let malos = 0, conAlgo = 0
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const c = cruces[x + NX * y], col = Math.floor(x / S) + nx * Math.floor(y / S)
    if (!c.length) { rayos[col]++; continue }
    conAlgo++
    const o: [number, number][] = []
    for (let i = 0; i < c.length; i += 2) o.push([c[i], c[i + 1]])
    o.sort((a, b) => a[0] - b[0])
    // un rayo que no cierra pasó por un hueco del archivo: no se toma en cuenta
    if (o.reduce((q, [, s]) => q + s, 0) !== 0) { malos++; continue }
    rayos[col]++
    let vueltas = 0
    for (let i = 0; i < o.length - 1; i++) {
      vueltas += o[i][1]
      if (!vueltas) continue
      const a = Math.max(0, o[i][0]), b = Math.min(nz, o[i + 1][0])
      for (let z = Math.ceil(a * S - 0.5); z + 0.5 < b * S; z++) fino[x + NX * (y + NY * z)] = 1
      for (let z = Math.floor(a); z < b; z++) lleno[col + nx * ny * z] += Math.min(b, z + 1) - Math.max(a, z)
    }
  }
  if (!conAlgo) throw new Error("El archivo no trae un modelo 3D.")
  if (malos > conAlgo * 0.5) throw new Error("El modelo no es un sólido cerrado (tiene huecos o caras sueltas). Repáralo en tu programa (p. ej. Meshmixer, PrusaSlicer → Reparar) y vuelve a subirlo.")
  if (malos > conAlgo * 0.03) avisos.push("El archivo tiene huecos en la superficie: revisa en la vista que no falten bloques.")
  const cel = Uint8Array.from(lleno, (v, i) => { const q = rayos[i % (nx * ny)]; return q && v / q >= op.detalle ? 1 : 0 })
  if (ponerDelgadas(cel, partesDelgadas(fino, [nx, ny, nz]), [nx, ny, nz])) avisos.push("El modelo tiene partes más delgadas que un bloque: salieron más gruesas.")
  if (!cel.some(Boolean)) throw new Error("A ese tamaño el modelo es más delgado que un bloque: hazlo más grande o usa un bloque más chico.")
  return { rejilla: recortar({ nx, ny, nz, cel }), avisos }
}

/** Quita las orillas vacías. */
function recortar(r: Rejilla): Rejilla {
  const lo = [r.nx, r.ny, r.nz], hi = [-1, -1, -1]
  for (let z = 0, i = 0; z < r.nz; z++) for (let y = 0; y < r.ny; y++) for (let x = 0; x < r.nx; x++, i++) if (r.cel[i]) [x, y, z].forEach((v, e) => { lo[e] = Math.min(lo[e], v); hi[e] = Math.max(hi[e], v) })
  const [nx, ny, nz] = hi.map((h, e) => h - lo[e] + 1), cel = new Uint8Array(nx * ny * nz)
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) cel[x + nx * (y + ny * z)] = celda(r, x + lo[0], y + lo[1], z + lo[2])
  return { nx, ny, nz, cel }
}

/**
 * Deja el modelo hueco con paredes de `t` bloques. El hueco se va cerrando hacia arriba un botón por
 * capa, como bóveda, para que el techo tenga de dónde agarrarse.
 */
export function ahuecar(r: Rejilla, t: number): Rejilla {
  if (t < 1) return r
  const { nx, ny, nz } = r, N = nx * ny
  // qué tan adentro está cada celda (en bloques, contando las diagonales)
  let dentro = Uint8Array.from(r.cel, (c) => (c ? 1 : 0))
  for (let k = 0; k < t; k++) {
    const q = new Uint8Array(dentro.length), d = { nx, ny, nz, cel: dentro }
    for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
      if (!dentro[i]) continue
      let ok = celda(d, x, y, z - 1) && celda(d, x, y, z + 1)
      // el piso y el techo llevan dos capas por lo menos: una sola no se amarra con nada
      if (t === 1) ok = ok && celda(d, x, y, z - 2) && celda(d, x, y, z + 2)
      for (let b = -1; ok && b <= 1; b++) for (let a = -1; a <= 1; a++) if (!celda(d, x + a, y + b, z)) { ok = 0; break }
      q[i] = ok ? 1 : 0
    }
    dentro = q
  }
  const cel = r.cel.slice()
  let arriba = new Uint8Array(N)
  for (let z = nz - 1; z >= 0; z--) {
    const aqui = new Uint8Array(N)
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = x + nx * y
      if (!dentro[i + N * z]) continue
      // empieza en huequitos de 2 × 2 y crece un botón por cada capa que baja
      const semilla = x % 6 < 2 && y % 6 < 2
      if (semilla || arriba[i] || (x && arriba[i - 1]) || (x < nx - 1 && arriba[i + 1]) || (y && arriba[i - nx]) || (y < ny - 1 && arriba[i + nx])) { aqui[i] = 1; cel[i + N * z] = 0 }
    }
    arriba = aqui
  }
  return { nx, ny, nz, cel }
}

// ───────────────────────── 2. Colores ─────────────────────────
export type Franja = { color: number; /** hasta qué parte del alto llega (0 a 1) */ hasta: number }

/** Pinta por franjas de altura; lo que no se ve queda libre. */
export function pintarFranjas(r: Rejilla, franjas: Franja[]): Rejilla {
  const f = [...franjas].sort((a, b) => a.hasta - b.hasta), N = r.nx * r.ny
  const cel = r.cel.map((c, i) => { if (!c) return 0; const z = (Math.floor(i / N) + 0.5) / r.nz; return (f.find((q) => z <= q.hasta) ?? f[f.length - 1]).color + 1 })
  return soltarOcultas({ ...r, cel })
}
/** Las celdas con vecinos por los seis lados no se ven: pueden ser de cualquier color. */
export function soltarOcultas(r: Rejilla): Rejilla {
  const cel = r.cel.slice()
  for (let z = 0, i = 0; z < r.nz; z++) for (let y = 0; y < r.ny; y++) for (let x = 0; x < r.nx; x++, i++)
    if (r.cel[i] && celda(r, x - 1, y, z) && celda(r, x + 1, y, z) && celda(r, x, y - 1, z) && celda(r, x, y + 1, z) && celda(r, x, y, z - 1) && celda(r, x, y, z + 1)) cel[i] = LIBRE
  return { ...r, cel }
}

const lab = (r: number, g: number, b: number): [number, number, number] => {
  const f = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }, [R, G, B] = [f(r), f(g), f(b)]
  const h = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  const x = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = h(0.2126 * R + 0.7152 * G + 0.0722 * B), z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/**
 * Una imagen (RGBA) como cuadro de bloques acostado: una capa de respaldo que amarra y encima la
 * imagen, con el color más parecido de los que hay. Las partes transparentes quedan vacías.
 */
export function rejillaDeImagen(im: { data: ArrayLike<number>; width: number; height: number }, ancho: number, colores: { indice: number; hex: string }[], respaldo: number): Rejilla {
  const nx = Math.max(4, Math.round(ancho)), ny = Math.max(4, Math.round((ancho * im.height) / im.width)), N = nx * ny, cel = new Uint8Array(N * 2)
  if (N * 2 > MAX_CELDAS) throw new Error("Salen demasiados bloques. Usa un bloque más grande o una medida final más chica.")
  const paleta = colores.map((c) => ({ i: c.indice, q: lab(parseInt(c.hex.slice(1, 3), 16), parseInt(c.hex.slice(3, 5), 16), parseInt(c.hex.slice(5, 7), 16)) }))
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const x0 = Math.floor((x * im.width) / nx), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * im.width) / nx)), y0 = Math.floor((y * im.height) / ny), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * im.height) / ny))
    let r = 0, g = 0, b = 0, a = 0, n = 0
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const k = 4 * (u + im.width * v), w = im.data[k + 3] / 255; r += im.data[k] * w; g += im.data[k + 1] * w; b += im.data[k + 2] * w; a += w; n++ }
    if (a / n < 0.5) continue
    const q = lab(r / a, g / a, b / a), dist = (p: number[]) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
    const i = x + nx * (ny - 1 - y) // la imagen se lee de arriba hacia abajo
    cel[i] = respaldo + 1
    cel[i + N] = paleta.reduce((m, p) => (dist(p.q) < dist(m.q) ? p : m)).i + 1
  }
  if (!cel.some(Boolean)) throw new Error("La imagen salió vacía: prueba con otra.")
  return { nx, ny, nz: 2, cel }
}

// ───────────────────────── 3. Acomodo ─────────────────────────
/** Números al azar que siempre salen iguales: el mismo modelo da el mismo juego. */
function azar(semilla: number) {
  let s = semilla >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export const LARGOS = [1, 2, 3, 4, 6, 8]
/** Los tamaños de bloque que se usan, en sus dos sentidos. */
function tamanos(largoMax: number, anchos: boolean): [number, number][] {
  const l = LARGOS.filter((x) => x <= largoMax), t: [number, number][] = []
  for (const w of anchos ? [2, 1] : [1]) for (const x of l) if (x >= w) { t.push([x, w]); if (x !== w) t.push([w, x]) }
  return t.sort((a, b) => b[0] * b[1] - a[0] * a[1])
}

/** Unos tamaños al azar (el de 1 × 1 siempre): con los mismos en cada capa, la junta caería en el mismo lugar. */
const algunos = (tam: [number, number][], rnd: () => number) => tam.filter(([a, b]) => a * b === 1 || rnd() < 0.6)

const raizDe = (p: Int32Array, i: number) => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i] } return i }
/**
 * Cubre las celdas pendientes de una capa. `abajo`/`arriba`: qué bloque ocupa cada celda de las capas
 * vecinas (−1 = ninguno); `gr`: a qué grupo amarrado pertenece cada uno. Cada bloque nuevo busca unir
 * grupos distintos: si sólo se cruzaran, saldrían cuadros sueltos uno junto al otro.
 */
function cubrir(r: Rejilla, z: number, pend: Uint8Array, abajo: Int32Array | null, arriba: Int32Array | null, gr: Int32Array, tam: [number, number][], alt: boolean, rnd: () => number, cuadro?: [number, number, number, number]): Bloque[] {
  const { nx, ny } = r, N = nx * ny, base = N * z, out: Bloque[] = []
  const [X0, Y0, X1, Y1] = cuadro ?? [0, 0, nx - 1, ny - 1]
  // primero las celdas que están en el aire: son las que necesitan un bloque que alcance a las otras
  const orden: number[] = [], aire: number[] = []
  for (let u = 0; u <= (alt ? X1 - X0 : Y1 - Y0); u++) for (let v = 0; v <= (alt ? Y1 - Y0 : X1 - X0); v++) {
    const i = alt ? X0 + u + nx * (Y0 + v) : X0 + v + nx * (Y0 + u)
    if (pend[i]) (abajo && abajo[i] < 0 ? aire : orden).push(i)
  }
  const vistos: number[] = []
  // qué tanto de la orilla del bloque cae justo sobre una junta de la capa vecina: un muro así se parte
  const enFila = (bx: number, by: number, a: number, b: number) => {
    let suma = 0
    for (const v of [abajo, arriba]) if (v) for (const [largo, dx, dy, i0, fuera, dentro] of [[b, 0, 1, bx + nx * by, bx > 0, -1], [b, 0, 1, bx + a - 1 + nx * by, bx + a < nx, 1], [a, 1, 0, bx + nx * by, by > 0, -nx], [a, 1, 0, bx + nx * (by + b - 1), by + b < ny, nx]] as [number, number, number, number, boolean, number][]) {
      if (!fuera) continue
      let n = 0
      for (let k = 0; k < largo; k++) { const i = i0 + k * (dx + nx * dy), o = i + dentro; if (r.cel[base + o] && v[i] >= 0 && v[o] >= 0 && v[i] !== v[o]) n++ }
      suma += n / largo
    }
    return Math.min(2, suma)
  }
  for (const i of [...aire, ...orden]) {
    if (!pend[i]) continue
    const x = i % nx, y = (i - x) / nx
    let mejor: { p: number; x: number; y: number; a: number; b: number; c: number } | null = null
    for (const [a, b] of tam) {
      // ya ninguno más chico puede ganar
      if (mejor && a * b + 16 < mejor.p) break
      for (let oy = 0; oy < b; oy++) for (let ox = 0; ox < a; ox++) {
        const bx = x - ox, by = y - oy
        if (bx < 0 || by < 0 || bx + a > nx || by + b > ny) continue
        let color = LIBRE, ok = true, apoyo = 0
        vistos.length = 0
        for (let q = by; ok && q < by + b; q++) for (let p = bx; p < bx + a; p++) {
          const k = p + nx * q
          if (!pend[k]) { ok = false; break }
          const c = r.cel[base + k]
          if (c !== LIBRE) { if (color === LIBRE) color = c; else if (color !== c) { ok = false; break } }
          const d = abajo ? abajo[k] : -1, e = arriba ? arriba[k] : -1
          if (d >= 0) { apoyo++; const f = raizDe(gr, d); if (!vistos.includes(f)) vistos.push(f) }
          if (e >= 0) { apoyo++; const f = raizDe(gr, e); if (!vistos.includes(f)) vistos.push(f) }
        }
        if (!ok) continue
        // grande, que una grupos, a lo largo del sentido de la capa y nunca al aire
        const p = a * b + Math.min(3, Math.max(0, vistos.length - 1)) * 5 + ((a > b) === alt && a !== b ? 0 : 0.6) - ((abajo || arriba) && !apoyo ? 12 : 0) - a * b * 0.9 * enFila(bx, by, a, b) + rnd() * 0.5
        if (!mejor || p > mejor.p) mejor = { p, x: bx, y: by, a, b, c: color }
      }
    }
    const m = mejor!
    let junto = -1
    for (let q = m.y; q < m.y + m.b; q++) for (let p = m.x; p < m.x + m.a; p++) {
      const k = p + nx * q
      pend[k] = 0
      for (const v of [abajo ? abajo[k] : -1, arriba ? arriba[k] : -1]) if (v >= 0) { const f = raizDe(gr, v); if (junto < 0) junto = f; else if (f !== junto) gr[f] = junto }
    }
    out.push({ x: m.x, y: m.y, z, a: m.a, b: m.b, color: m.c, tapa: false, apoyo: false })
  }
  return out
}

/** Qué bloque ocupa cada celda. */
function mapa(r: Rejilla, bl: Bloque[]): Int32Array {
  const q = new Int32Array(r.cel.length).fill(-1)
  bl.forEach((b, n) => { for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) q[x + r.nx * (y + r.ny * b.z)] = n })
  return q
}
function enlazar(r: Rejilla, n: number, m: Int32Array, placa: boolean, sin?: Set<number>): Int32Array {
  const p = Int32Array.from({ length: n }, (_, i) => i), N = r.nx * r.ny
  if (placa) { let uno = -1; for (let i = 0; i < N; i++) if (m[i] >= 0 && !sin?.has(m[i])) { const a = raizDe(p, m[i]); if (uno < 0) uno = a; else if (a !== uno) p[a] = uno } }
  for (let i = 0; i + N < m.length; i++) if (m[i] >= 0 && m[i + N] >= 0 && !(sin && (sin.has(m[i]) || sin.has(m[i + N])))) { const a = raizDe(p, m[i]), b = raizDe(p, m[i + N]); if (a !== b) p[a] = b }
  return p
}
/** Grupos de bloques amarrados entre sí: a cuál pertenece cada uno, y cuál es el principal. */
export function grupos(r: Rejilla, bl: Bloque[], placa = false, m = mapa(r, bl)): { de: Int32Array; cuantos: number; principal: number } {
  const p = enlazar(r, bl.length, m, placa), raiz = (i: number) => raizDe(p, i)
  const tam = new Map<number, number>()
  bl.forEach((b, i) => { p[i] = raiz(i); tam.set(p[i], (tam.get(p[i]) || 0) + b.a * b.b) })
  const principal = [...tam].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])[0]
  return { de: p, cuantos: tam.size, principal }
}

/** Todas las capas, de abajo hacia arriba. */
function acomodar(r: Rejilla, tam: [number, number][]): Bloque[] {
  const { nx, ny, nz } = r, N = nx * ny, out: Bloque[] = []
  let abajo: Int32Array | null = null, gr = new Int32Array(0)
  for (let z = 0; z < nz; z++) {
    let mejor: Bloque[] = [], nota = -Infinity, grMejor = gr
    // seis intentos por capa; gana el que amarra más, repite menos juntas y usa menos piezas
    for (let k = 0; k < 6; k++) {
      const pend = new Uint8Array(N)
      for (let i = 0; i < N; i++) pend[i] = r.cel[i + N * z] ? 1 : 0
      const gk = gr.slice(), q = cubrir(r, z, pend, abajo, null, gk, tam, (z + (k >> 1)) % 2 === 0, azar(z * 97 + k * 13 + 1))
      let aire = 0
      if (abajo) for (const b of q) { let hay = false; for (let y = b.y; !hay && y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) if (abajo[x + nx * y] >= 0) { hay = true; break } if (!hay) aire++ }
      let sueltos = 0
      for (let i = 0; i < gk.length; i++) if (gk[i] === i) sueltos++
      // juntas que caen sobre una junta de la capa de abajo
      let fila = 0
      if (abajo) {
        const de = new Int32Array(N).fill(-1)
        q.forEach((b, i) => { for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) de[x + nx * y] = i })
        for (let i = 0; i < N; i++) for (const o of [(i + 1) % nx ? i + 1 : -1, i + nx < N ? i + nx : -1]) if (o >= 0 && de[i] >= 0 && de[o] >= 0 && de[i] !== de[o] && abajo[i] >= 0 && abajo[o] >= 0 && abajo[i] !== abajo[o]) fila++
      }
      const n = -q.length - fila - aire * 6 - sueltos * 3 - (k > 1 ? q.length * 0.06 : 0)
      if (n > nota) { nota = n; mejor = q; grMejor = gk }
    }
    const m = new Int32Array(N).fill(-1)
    mejor.forEach((b, i) => { for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) m[x + nx * y] = out.length + i })
    // los de esta capa entran al grupo de lo que pisan
    const antes = out.length, g2 = new Int32Array(antes + mejor.length)
    g2.set(grMejor)
    mejor.forEach((b, i) => { g2[antes + i] = antes + i; if (abajo) for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) { const v = abajo[x + nx * y]; if (v >= 0) { g2[antes + i] = raizDe(g2, v); return } } })
    gr = g2
    out.push(...mejor)
    abajo = m
  }
  return out
}

/** Partes del modelo que se tocan por una cara: ningún acomodo puede unir más que eso. */
function partes(r: Rejilla): Int32Array {
  const { nx, ny, nz } = r, N = nx * ny, p = Int32Array.from(r.cel, (c, i) => (c ? i : -1)), une = (a: number, b: number) => { if (p[b] < 0) return; const x = raizDe(p, a), y = raizDe(p, b); if (x !== y) p[y] = x }
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) if (p[i] >= 0) { if (x + 1 < nx) une(i, i + 1); if (y + 1 < ny) une(i, i + nx); if (z + 1 < nz) une(i, i + N) }
  return p.map((v, i) => (v < 0 ? -1 : raizDe(p, i)))
}
/** Los bloques que no están en el grupo más grande de su parte. */
function porAmarrar(r: Rejilla, bl: Bloque[], g: { de: Int32Array }, parte: Int32Array | null): number[] {
  const de = (b: Bloque) => (parte ? parte[b.x + r.nx * (b.y + r.ny * b.z)] : 0), peso = new Map<number, number>(), mayor = new Map<number, number>()
  bl.forEach((b, i) => peso.set(g.de[i], (peso.get(g.de[i]) || 0) + b.a * b.b))
  bl.forEach((b, i) => { const k = de(b), m = mayor.get(k); if (m === undefined || peso.get(g.de[i])! > peso.get(m)!) mayor.set(k, g.de[i]) })
  return bl.map((_, i) => i).filter((i) => g.de[i] !== mayor.get(de(bl[i])))
}
/**
 * Reacomoda alrededor de los bloques sueltos hasta que se amarren (o se acabe el intento). Primero sin
 * contar la placa: si no, una pared con las juntas en fila pasaría por buena y serían torres sueltas.
 */
function amarrar(r: Rejilla, bl: Bloque[], tam: [number, number][], placa: boolean, hasta: number): Bloque[] {
  const N = r.nx * r.ny, parte = partes(r), rnd = azar(7), ahora = Date.now()
  let actual = bl, m = mapa(r, actual)
  for (const con of placa ? [false, true] : [false]) {
    // sin placa sobra con una parte del tiempo: lo que no se pudo unir lo sostiene la base
    const tope = con || !placa ? hasta : ahora + (hasta - ahora) / 2
    let g = grupos(r, actual, con, m), sueltos = porAmarrar(r, actual, g, con ? null : parte)
    for (let vuelta = 0; sueltos.length && vuelta < 400 && Date.now() < tope; vuelta++) {
      const s = actual[sueltos[Math.floor(rnd() * sueltos.length)]], d = 1 + (vuelta % 3), x0 = s.x - d, y0 = s.y - d, x1 = s.x + s.a - 1 + d, y1 = s.y + s.b - 1 + d
      const quitar = new Set<number>()
      for (let y = Math.max(0, y0); y <= Math.min(r.ny - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(r.nx - 1, x1); x++) { const i = m[x + r.nx * y + N * s.z]; if (i >= 0) quitar.add(i) }
      const pend = new Uint8Array(N), q = [r.nx, r.ny, -1, -1] as [number, number, number, number]
      quitar.forEach((i) => { const b = actual[i]; q[0] = Math.min(q[0], b.x); q[1] = Math.min(q[1], b.y); q[2] = Math.max(q[2], b.x + b.a - 1); q[3] = Math.max(q[3], b.y + b.b - 1); for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) pend[x + r.nx * y] = 1 })
      const capa = (z: number) => (z < 0 || z >= r.nz ? null : m.subarray(N * z, N * (z + 1)))
      const nuevos = cubrir(r, s.z, pend, capa(s.z - 1), capa(s.z + 1), enlazar(r, actual.length, m, con, quitar), vuelta % 2 ? algunos(tam, rnd) : tam, rnd() < 0.5, rnd, q)
      const prueba = [...actual.filter((_, i) => !quitar.has(i)), ...nuevos], mp = mapa(r, prueba), gp = grupos(r, prueba, con, mp)
      if (gp.cuantos < g.cuantos || (gp.cuantos === g.cuantos && prueba.length <= actual.length)) { actual = prueba; m = mp; g = gp; sueltos = porAmarrar(r, actual, g, con ? null : parte) }
    }
  }
  return actual
}

export type Armado = { rejilla: Rejilla; bloques: Bloque[]; /** cuántos no quedaron amarrados */ sueltos: number; apoyos: number; avisos: string[] }
/** De la rejilla ya pintada al juego completo de bloques. */
export function armarBloques(r0: Rejilla, op: Pick<OpcionesBloques, "largoMax" | "anchos" | "apoyos" | "placa">, colorApoyo = 0, tiempo = 4000, imagen = false): Armado {
  const tam = tamanos(Math.max(1, op.largoMax), op.anchos), N = r0.nx * r0.ny, hasta = Date.now() + tiempo, avisos: string[] = []
  let r = r0, bl = amarrar(r, acomodar(r, tam), tam, op.placa, hasta), g = grupos(r, bl, op.placa)
  if (op.apoyos && g.cuantos > 1) {
    // una columna debajo de cada parte suelta, hasta el piso o hasta lo que encuentre
    for (let vuelta = 0; vuelta < 6 && g.cuantos > 1; vuelta++) {
      const cel = r.cel.slice(), ap = r.apoyo ? r.apoyo.slice() : new Uint8Array(cel.length), listos = new Set<number>()
      const porAltura = bl.map((_, i) => i).filter((i) => g.de[i] !== g.principal).sort((a, b) => bl[a].z - bl[b].z)
      for (const i of porAltura) {
        if (listos.has(g.de[i])) continue
        listos.add(g.de[i])
        const b = bl[i], w = Math.min(2, b.a), h = Math.min(2, b.b)
        for (let y = b.y; y < b.y + h; y++) for (let x = b.x; x < b.x + w; x++) for (let z = b.z - 1; z >= 0; z--) { const k = x + r.nx * y + N * z; if (cel[k]) break; cel[k] = colorApoyo + 1; ap[k] = 1 }
      }
      r = { ...r, cel, apoyo: ap }
      bl = amarrar(r, acomodar(r, tam), tam, op.placa, Math.max(hasta, Date.now() + 500))
      g = grupos(r, bl, op.placa)
    }
  }
  if (bl.length > MAX_BLOQUES) throw new Error("Salen demasiados bloques. Usa un bloque más grande o una medida final más chica.")
  const m = mapa(r, bl)
  let sueltos = 0, apoyos = 0
  bl = bl.map((b, i) => {
    let arriba = false, apoyo = !!r.apoyo
    for (let y = b.y; y < b.y + b.b; y++) for (let x = b.x; x < b.x + b.a; x++) { const k = x + r.nx * y + N * b.z; if (b.z < r.nz - 1 && m[k + N] >= 0) arriba = true; if (r.apoyo && !r.apoyo[k]) apoyo = false }
    const suelto = g.de[i] !== g.principal
    if (suelto) sueltos++
    if (apoyo) apoyos++
    // lo que no se ve toma el color que más se usa
    return { ...b, color: b.color === LIBRE ? -1 : b.color - 1, tapa: !arriba, apoyo, suelto }
  })
  if (bl.some((b) => b.color < 0)) { const usos = new Map<number, number>(); bl.forEach((b) => b.color >= 0 && usos.set(b.color, (usos.get(b.color) || 0) + 1)); const c = [...usos].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; bl = bl.map((b) => (b.color < 0 ? { ...b, color: c } : b)) }
  bl.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x)
  if (sueltos) {
    avisos.push(`${sueltos === 1 ? "Un bloque no queda amarrado" : `${sueltos} bloques no quedan amarrados`} al resto (${sueltos === 1 ? "sale" : "salen"} en rojo).`)
    // sólo lo que todavía se puede hacer
    avisos.push(imagen ? "Pégalos, o usa una imagen con fondo: las partes separadas no tienen con qué unirse."
      : op.placa ? (op.apoyos ? "Pégalos o haz el modelo más grande." : "Pégalos, haz el modelo más grande o activa los apoyos.")
        : op.apoyos ? "Pégalos, haz el modelo más grande o ponle placa." : "Pégalos, haz el modelo más grande, ponle placa o activa los apoyos.")
  }
  if (apoyos) avisos.push(`Se agregaron ${apoyos} bloques de apoyo debajo de lo que quedaba en el aire.`)
  return { rejilla: r, bloques: bl, sueltos, apoyos, avisos }
}

/** Dónde van los pernos o los imanes: a lo más dos por cada pareja de bloques encimados, lo más separados que se pueda. */
export function amarres(a: Armado): { x: number; y: number; z: number }[] {
  const { rejilla: r, bloques } = a, m = mapa(r, bloques), N = r.nx * r.ny, par = new Map<number, number[]>()
  for (let i = 0; i + N < m.length; i++) if (m[i] >= 0 && m[i + N] >= 0) { const k = m[i] * bloques.length + m[i + N], l = par.get(k); if (l) l.push(i); else par.set(k, [i]) }
  const out: { x: number; y: number; z: number }[] = []
  for (const l of par.values()) for (const i of l.length > 1 ? [l[0], l[l.length - 1]] : l) { const q = i % N; out.push({ x: q % r.nx, y: Math.floor(q / r.nx), z: Math.floor(i / N) }) }
  return out
}

/** Los que van entre la placa y la primera capa: a lo más dos por bloque. */
export function amarresPlaca(a: Armado): { x: number; y: number; z: number }[] {
  return a.bloques.filter((b) => b.z === 0).flatMap((b) => [{ x: b.x, y: b.y, z: -1 }, ...(b.a * b.b > 1 ? [{ x: b.x + b.a - 1, y: b.y + b.b - 1, z: -1 }] : [])])
}

// ───────────────────────── Lista de piezas ─────────────────────────
export type TipoPieza = { /** 2x4, 2x4-liso… */ id: string; a: number; b: number; tapa: boolean; color: number; cuantos: number }
export const idBloque = (a: number, b: number, tapa: boolean) => `${Math.min(a, b)}x${Math.max(a, b)}${tapa ? "-liso" : ""}`
/** Si una pieza de ese tamaño cabe en la cama, derecha o girada. */
export const cabeEnCama = (t: readonly number[], cama: readonly number[]) => Math.max(t[0], t[1]) <= Math.max(cama[0], cama[1]) && Math.min(t[0], t[1]) <= Math.min(cama[0], cama[1])
/** Cuántos bloques de cada tamaño y color. */
export function listaDePiezas(bl: Bloque[], tapas: boolean): TipoPieza[] {
  const q = new Map<string, TipoPieza>()
  for (const b of bl) {
    const a = Math.min(b.a, b.b), l = Math.max(b.a, b.b), tapa = tapas && b.tapa, k = `${b.color}|${idBloque(a, l, tapa)}`, t = q.get(k)
    if (t) t.cuantos++
    else q.set(k, { id: idBloque(a, l, tapa), a, b: l, tapa, color: b.color, cuantos: 1 })
  }
  return [...q.values()].sort((x, y) => x.color - y.color || y.a * y.b - x.a * x.b || Number(x.tapa) - Number(y.tapa))
}
