// Una imagen (dibujo de la temática, mascota, logo) → figura para cortar: el contorno de
// afuera en una sola pieza y los detalles oscuros para grabar. La usa el servilletero.
// Pura (sin DOM): recibe los píxeles. La imagen no sale del equipo.
import { abrir, componentes, dilatar, erosionar, negar } from "./celosiaImagen"
import { type P, curvasATrazos } from "./geo2d"
import { alisar } from "./multicapa"
import { type Imagen, curvasDeMascara, gris } from "./trazado"

/** En píxeles, con Y hacia arriba y la esquina de abajo a la izquierda en (0,0). */
export type FiguraImagen = { silueta: P[][]; lineas: P[][]; ancho: number; alto: number }
export type ResultadoFigura = { figura: FiguraImagen | null; umbral: number; error?: string; aviso?: string }
export const LADO_FIGURA = 600

const cuenta = (m: Uint8Array) => { let n = 0; for (const x of m) n += x; return n }

/** 1 = fondo: lo transparente, o el color de la orilla que se alcanza desde afuera. Null si no hay fondo liso. */
function fondoDe(im: Imagen, w: number, h: number): Uint8Array | null {
  const { data, width, height } = im
  const px = (x: number, y: number) => ((y - 1) * width + x - 1) * 4
  const fondo = new Uint8Array(w * h)
  let claros = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) claros++
  const recorre = (f: (x: number, y: number, k: number) => boolean) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) fondo[y * w + x] = x === 0 || y === 0 || x > width || y > height || f(x, y, px(x, y)) ? 1 : 0
  }
  if (claros > width * height * 0.02) {
    recorre((_, __, k) => data[k + 3] < 128)
    return fondo
  }
  // color de la orilla: la mediana de cada canal
  const orilla: number[] = []
  for (let x = 1; x <= width; x++) orilla.push(px(x, 1), px(x, height))
  for (let y = 1; y <= height; y++) orilla.push(px(1, y), px(width, y))
  const mediana = (c: number) => orilla.map((k) => data[k + c]).sort((a, b) => a - b)[orilla.length >> 1]
  const [r, g, b] = [0, 1, 2].map(mediana)
  const parecido = (k: number) => Math.hypot(data[k] - r, data[k + 1] - g, data[k + 2] - b) < 48
  if (orilla.filter(parecido).length < orilla.length * 0.6) return null
  recorre((_, __, k) => parecido(k))
  // sólo lo que se alcanza desde afuera: lo blanco de los ojos es parte de la figura
  const { etiqueta } = componentes(fondo, w, h)
  return Uint8Array.from(etiqueta, (e) => (e === etiqueta[0] ? 1 : 0))
}

/** Quita los puntos que casi no cambian el trazo (a menos de `tol` px): el archivo pesa menos con muchas copias. */
function ligero(c: P[], tol = 0.2): P[] {
  const out: P[] = [c[0]]
  let desde = 0
  for (let i = 2; i <= c.length; i++) {
    const a = c[desde], b = c[i % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9
    let lejos = false
    for (let j = desde + 1; j < i && !lejos; j++) lejos = Math.abs((b[0] - a[0]) * (a[1] - c[j][1]) - (a[0] - c[j][0]) * (b[1] - a[1])) / L > tol
    if (lejos) { desde = i - 1; out.push(c[desde]) }
  }
  return out.length >= 3 ? out : c
}

/** Umbral de Otsu, sólo con los píxeles de la figura. */
function umbralDentro(g: Uint8Array, m: Uint8Array): number {
  const H = new Float64Array(256)
  let n = 0, suma = 0
  for (let i = 0; i < g.length; i++) if (m[i]) { H[g[i]]++; n++; suma += g[i] }
  let mejor = -1, corte = 128, na = 0, sa = 0
  for (let t = 0; t < 255; t++) {
    na += H[t]
    sa += t * H[t]
    if (!na || na === n) continue
    const v = na * (n - na) * (sa / na - (suma - sa) / (n - na)) ** 2
    if (v > mejor) { mejor = v; corte = t + 1 }
  }
  // dibujos de línea negra con colores: Otsu mete los colores oscuros; se queda con lo de veras oscuro
  return Math.min(corte, 110)
}

export function hacerFigura(im: Imagen, o: { umbral: number | null; invertir?: boolean }): ResultadoFigura {
  const w = im.width + 2, h = im.height + 2 // 1 px de aire para que todo contorno cierre
  const lado = Math.max(w, h)
  const fondo = fondoDe(im, w, h)
  if (!fondo) return { figura: null, umbral: 0, error: "La imagen no tiene un fondo liso y no se distingue la figura. Usa un dibujo con fondo blanco o un PNG transparente." }
  const cruda = negar(fondo)
  if (cuenta(cruda) < w * h * 0.01) return { figura: null, umbral: 0, error: "No se encontró ninguna figura en la imagen. Usa un dibujo con más contraste con su fondo." }

  // una sola pieza: se cierran las rendijas cada vez más hasta que las partes queden juntas
  let m: Uint8Array = cruda, partes = 0
  for (const r of [0.008, 0.02, 0.04].map((x) => x * lado)) {
    m = erosionar(dilatar(cruda, w, h, r), w, h, r)
    const f = componentes(negar(m), w, h) // lo que quedó encerrado también es material
    m = Uint8Array.from(m, (x, i) => (x || f.etiqueta[i] !== f.etiqueta[0] ? 1 : 0))
    m = abrir(m, w, h, 0.004 * lado) // pelitos sueltos del dibujo
    const c = componentes(m, w, h), area = new Float64Array(c.n + 1)
    for (const e of c.etiqueta) area[e]++
    let mayor = 1
    for (let e = 2; e <= c.n; e++) if (area[e] > area[mayor]) mayor = e
    partes = 0
    for (let e = 1; e <= c.n; e++) if (e !== mayor && area[e] > area[mayor] * 0.02) partes++
    m = Uint8Array.from(c.etiqueta, (e) => (e === mayor ? 1 : 0))
    if (!partes) break
  }
  if (!cuenta(m)) return { figura: null, umbral: 0, error: "No se encontró ninguna figura en la imagen. Usa un dibujo con más contraste con su fondo." }

  // gris con el aire alrededor
  const g0 = gris(im), g = new Uint8Array(w * h).fill(255)
  for (let y = 0; y < im.height; y++) g.set(g0.subarray(y * im.width, (y + 1) * im.width), (y + 1) * w + 1)
  let min = 255, max = 0
  for (let i = 0; i < g.length; i++) if (m[i] && cruda[i]) { if (g[i] < min) min = g[i]; if (g[i] > max) max = g[i] }
  const umbral = o.umbral ?? umbralDentro(g, m)
  // una silueta de un solo tono no trae detalles
  const tinta = max - min < 40 ? new Uint8Array(w * h) : Uint8Array.from(g, (x, i) => (m[i] && cruda[i] && x < umbral !== !!o.invertir ? 1 : 0))

  const pasa = (mask: Uint8Array, manchas: number) => curvasATrazos(curvasDeMascara(mask, w, h, { tolerancia: 0.7, manchas, suave: false })).map((t) => ligero(alisar(t.pts)))
  const sil = pasa(m, 50)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const c of sil) for (const [x, y] of c) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  const pon = (cs: P[][]) => cs.map((c) => c.map(([x, y]) => [x - x0, y1 - y] as P))
  return {
    figura: { silueta: pon(sil), lineas: pon(pasa(tinta, Math.max(8, (lado / 200) ** 2 * 3))), ancho: x1 - x0, alto: y1 - y0 },
    umbral,
    aviso: partes ? "La imagen trae partes separadas: se usa la más grande." : undefined,
  }
}
