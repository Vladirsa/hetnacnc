// Imagen de la pieza 3D del cliente para el WhatsApp de los talleres (enero
// 2027, Fase 8).
//
// Para qué: un taller de impresión 3D no sabe qué tan compleja es la pieza si
// sólo lee el texto de la solicitud. Con una imagen de la pieza en el mismo
// WhatsApp la ve al momento, sin abrir el portal. El archivo nunca sale de
// HETNA: el servidor lo lee, dibuja una vista y sólo manda esa imagen.
//
// El dibujo es propio (sin librerías nuevas): se leen los triángulos del STL u
// OBJ, se giran a una vista de tres cuartos, y se pintan con un z-buffer y una
// luz fija. Después sharp (ya instalado) lo pasa a PNG.

/** Id con el que se firma la liga de la imagen (lib/archivo-acceso) y se anota la vista */
export const ID_VISTA_WHATSAPP = "whatsapp-vista"

/** Archivos que sabemos dibujar */
export const EXT_VISTA_3D = /\.(stl|obj)$/i

/** Archivos más grandes no se dibujan (la descarga y el dibujo tardarían demasiado) */
export const MAX_BYTES_VISTA = 40 * 1024 * 1024
/** Arriba de esto se dibuja una muestra de triángulos: se ve igual en una foto chica */
const MAX_TRIS = 800_000

/** Triángulos (x, y, z × 3) de un STL binario o de texto. null si no se puede leer. */
export function leerStl(buf: Uint8Array): Float32Array | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  if (buf.byteLength >= 84) {
    const n = dv.getUint32(80, true)
    if (84 + n * 50 === buf.byteLength) {
      const t = new Float32Array(n * 9)
      for (let k = 0; k < n; k++) {
        const o = 84 + k * 50 + 12
        for (let j = 0; j < 9; j++) t[k * 9 + j] = dv.getFloat32(o + j * 4, true)
      }
      return n ? t : null
    }
  }
  const texto = new TextDecoder().decode(buf)
  if (!/vertex/i.test(texto)) return null
  const v: number[] = []
  for (const m of texto.matchAll(/vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g)) v.push(+m[1], +m[2], +m[3])
  const n = Math.floor(v.length / 9)
  return n ? Float32Array.from(v.slice(0, n * 9)) : null
}

/** Triángulos de un OBJ (caras con más de 3 vértices se parten en abanico). */
export function leerObj(buf: Uint8Array): Float32Array | null {
  const verts: number[][] = []
  const tris: number[] = []
  for (const l of new TextDecoder().decode(buf).split(/\r?\n/)) {
    if (l.startsWith("v ")) {
      const p = l.trim().split(/\s+/)
      verts.push([+p[1], +p[2], +p[3]])
    } else if (l.startsWith("f ")) {
      const idx = l.trim().split(/\s+/).slice(1).map((s) => {
        const i = parseInt(s.split("/")[0], 10)
        return i < 0 ? verts.length + i : i - 1
      })
      for (let k = 1; k + 1 < idx.length; k++) {
        const a = verts[idx[0]], b = verts[idx[k]], c = verts[idx[k + 1]]
        if (a && b && c) tris.push(...a, ...b, ...c)
      }
    }
  }
  return tris.length ? Float32Array.from(tris) : null
}

export function leerMalla(buf: Uint8Array, nombre: string): Float32Array | null {
  if (/\.stl$/i.test(nombre)) return leerStl(buf)
  if (/\.obj$/i.test(nombre)) return leerObj(buf)
  return null
}

/**
 * Dibuja la malla en una imagen RGB de ancho × alto (fondo claro, pieza en
 * color HETNA). Vista de tres cuartos desde arriba, proyección sin perspectiva.
 * Pura. Devuelve null si la malla no tiene medidas.
 */
export function dibujarMalla(tris: Float32Array, ancho = 800, alto = 600): Uint8Array | null {
  const n = Math.floor(tris.length / 9)
  if (!n) return null
  const paso = Math.max(1, Math.ceil(n / MAX_TRIS))

  // Vista: girar 35° alrededor de Z y luego inclinar 55° (se ve desde arriba y de lado)
  const g = (35 * Math.PI) / 180, i = (55 * Math.PI) / 180
  const cg = Math.cos(g), sg = Math.sin(g), ci = Math.cos(i), si = Math.sin(i)
  const vista = (x: number, y: number, z: number): [number, number, number] => {
    const x1 = x * cg - y * sg
    const y1 = x * sg + y * cg
    // y2 hacia arriba en la imagen, z2 = profundidad (más grande = más cerca)
    return [x1, y1 * ci + z * si, -y1 * si + z * ci]
  }

  // Caja en la vista, para centrar y escalar
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const p = new Float32Array(Math.ceil(n / paso) * 9)
  let m = 0
  for (let k = 0; k < n; k += paso) {
    for (let j = 0; j < 9; j += 3) {
      const [x, y, z] = vista(tris[k * 9 + j], tris[k * 9 + j + 1], tris[k * 9 + j + 2])
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue
      p[m * 9 + j] = x
      p[m * 9 + j + 1] = y
      p[m * 9 + j + 2] = z
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    m++
  }
  const w = maxX - minX, h = maxY - minY
  if (!(w > 0 || h > 0)) return null
  const margen = 0.08
  const escala = Math.min((ancho * (1 - 2 * margen)) / (w || h), (alto * (1 - 2 * margen)) / (h || w))
  const ox = (ancho - w * escala) / 2, oy = (alto - h * escala) / 2

  const img = new Uint8Array(ancho * alto * 3)
  // Fondo gris muy claro, como el visor
  for (let k = 0; k < ancho * alto; k++) {
    img[k * 3] = 246
    img[k * 3 + 1] = 244
    img[k * 3 + 2] = 239
  }
  const z = new Float32Array(ancho * alto).fill(-Infinity)
  // Luz desde arriba a la izquierda, hacia la pieza
  const L = [-0.4, 0.6, 0.7]
  const ln = Math.hypot(L[0], L[1], L[2])
  const base = [217, 96, 11] // naranja HETNA

  for (let k = 0; k < m; k++) {
    const o = k * 9
    // A pixeles (y de la imagen crece hacia abajo)
    const ax = ox + (p[o] - minX) * escala, ay = alto - (oy + (p[o + 1] - minY) * escala), az = p[o + 2]
    const bx = ox + (p[o + 3] - minX) * escala, by = alto - (oy + (p[o + 4] - minY) * escala), bz = p[o + 5]
    const cx = ox + (p[o + 6] - minX) * escala, cy = alto - (oy + (p[o + 7] - minY) * escala), cz = p[o + 8]
    // Normal en la vista para la luz (las dos caras se iluminan igual)
    const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2]
    const vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const nl = Math.hypot(nx, ny, nz)
    if (!nl) continue
    const luz = 0.35 + 0.65 * Math.abs((nx * L[0] + ny * L[1] + nz * L[2]) / (nl * ln))
    const r = Math.min(255, base[0] * luz + 20), gg = Math.min(255, base[1] * luz + 20), b = Math.min(255, base[2] * luz + 20)

    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(ancho - 1, Math.ceil(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(alto - 1, Math.ceil(Math.max(ay, by, cy)))
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (!area) continue
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area
        const w2 = 1 - w0 - w1
        if (w0 < 0 || w1 < 0 || w2 < 0) continue
        const zz = w0 * az + w1 * bz + w2 * cz
        const q = y * ancho + x
        if (zz <= z[q]) continue
        z[q] = zz
        img[q * 3] = r
        img[q * 3 + 1] = gg
        img[q * 3 + 2] = b
      }
    }
  }
  return img
}

/** PNG de la pieza, o null si no se pudo leer o dibujar. */
export async function pngDePieza(buf: Uint8Array, nombre: string, ancho = 800, alto = 600): Promise<Buffer | null> {
  if (buf.byteLength > MAX_BYTES_VISTA) return null
  const tris = leerMalla(buf, nombre)
  if (!tris) return null
  const rgb = dibujarMalla(tris, ancho, alto)
  if (!rgb) return null
  const sharp = (await import("sharp")).default
  return sharp(Buffer.from(rgb), { raw: { width: ancho, height: alto, channels: 3 } }).png().toBuffer()
}
