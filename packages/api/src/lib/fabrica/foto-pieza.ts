// Saca la pieza de la foto de un producto para que salga GRANDE en las redes.
//
// 25 dic 2026: las portadas de los PDF (una hoja blanca con texto y la foto
// adentro) se ponían completas en el póster y la pieza quedaba diminuta en un
// recuadro blanco. Aquí se distingue qué es cada foto:
//
//   llena   foto o captura rectangular: puede cubrir todo el espacio
//   suelta  pieza sobre fondo liso (modelo 3D, dibujo): se recorta al ras
//
// Si es una hoja (portada de PDF o lámina de plano) se queda sólo la imagen de
// adentro, sin títulos, pie ni marca de agua. No usa IA ni inventa nada: sólo
// recorta. Si no está seguro, regresa la foto completa.
import sharp from "sharp"

export type Pieza = { buf: Buffer; modo: "llena" | "suelta"; ancho: number; alto: number; hoja: boolean }
type Caja = { x0: number; y0: number; x1: number; y1: number; n: number }

const ANCHO = 320
const areaDe = (c: Caja) => (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1)
const unir = (cs: Caja[]): Caja =>
  cs.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n }))

/** Color más repetido de la imagen y qué parte ocupa (el fondo, si es liso). */
function fondoLiso(px: Buffer, total: number) {
  const cuenta = new Map<number, number>()
  for (let i = 0; i < total; i++) {
    const k = ((px[i * 3] >> 3) << 10) | ((px[i * 3 + 1] >> 3) << 5) | (px[i * 3 + 2] >> 3)
    cuenta.set(k, (cuenta.get(k) || 0) + 1)
  }
  let mejor = 0
  let n = 0
  for (const [k, v] of cuenta) if (v > n) [mejor, n] = [k, v]
  // promedio real de esa casilla (255 y 248 caen en la misma)
  const s = [0, 0, 0]
  for (let i = 0; i < total; i++) {
    const k = ((px[i * 3] >> 3) << 10) | ((px[i * 3 + 1] >> 3) << 5) | (px[i * 3 + 2] >> 3)
    if (k === mejor) for (let c = 0; c < 3; c++) s[c] += px[i * 3 + c]
  }
  return { color: s.map((x) => x / n), parte: n / total }
}

/** Manchas de lo que no es fondo (vecinos en 8 direcciones). */
function manchas(mascara: Uint8Array, W: number, H: number): Caja[] {
  const visto = new Uint8Array(W * H)
  const salida: Caja[] = []
  const pila: number[] = []
  for (let i = 0; i < W * H; i++) {
    if (!mascara[i] || visto[i]) continue
    const c: Caja = { x0: W, y0: H, x1: 0, y1: 0, n: 0 }
    visto[i] = 1
    pila.push(i)
    while (pila.length) {
      const j = pila.pop()!
      const x = j % W
      const y = (j - x) / W
      c.n++
      if (x < c.x0) c.x0 = x
      if (x > c.x1) c.x1 = x
      if (y < c.y0) c.y0 = y
      if (y > c.y1) c.y1 = y
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = x + dx
          const b = y + dy
          if (a < 0 || b < 0 || a >= W || b >= H) continue
          const k = b * W + a
          if (mascara[k] && !visto[k]) {
            visto[k] = 1
            pila.push(k)
          }
        }
    }
    salida.push(c)
  }
  return salida
}

/** Quita de la orilla las filas y columnas casi vacías (la marca de agua que se sale de la foto). */
function alRas(m: Uint8Array, W: number, c: Caja): Caja {
  const r = { ...c }
  const llenas = (fila: boolean, k: number) => {
    let n = 0
    if (fila) for (let x = r.x0; x <= r.x1; x++) n += m[k * W + x]
    else for (let y = r.y0; y <= r.y1; y++) n += m[y * W + k]
    return n / (fila ? r.x1 - r.x0 + 1 : r.y1 - r.y0 + 1)
  }
  // Dos vueltas: al quitar columnas vacías cambia lo llenas que están las filas
  for (let v = 0; v < 2; v++) {
    while (r.x1 > r.x0 && llenas(false, r.x0) < 0.5) r.x0++
    while (r.x1 > r.x0 && llenas(false, r.x1) < 0.5) r.x1--
    while (r.y1 > r.y0 && llenas(true, r.y0) < 0.5) r.y0++
    while (r.y1 > r.y0 && llenas(true, r.y1) < 0.5) r.y1--
  }
  return r
}

/** Dos fotos una sobre otra traen un hueco con su pie de foto en medio: basta la primera. */
function primeraFoto(m: Uint8Array, W: number, c: Caja): Caja {
  let vacias = 0
  for (let y = c.y0; y <= c.y1; y++) {
    let n = 0
    for (let x = c.x0; x <= c.x1; x++) n += m[y * W + x]
    vacias = n / (c.x1 - c.x0 + 1) < 0.35 ? vacias + 1 : 0
    if (vacias >= 3 && y - vacias - c.y0 >= (c.y1 - c.y0) * 0.25) return { ...c, y1: y - vacias }
  }
  return c
}

const llenado = (m: Uint8Array, W: number, c: Caja) => {
  let n = 0
  for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) n += m[y * W + x]
  return n / areaDe(c)
}

export async function sacarPieza(foto: Buffer): Promise<Pieza> {
  // Una vuelta aparte: rotate() y las medidas de metadata() no coinciden en fotos de celular
  const base = await sharp(foto).rotate().flatten({ background: "#ffffff" }).toColourspace("srgb").png().toBuffer()
  const { width: w0 = 0, height: h0 = 0 } = await sharp(base).metadata()
  const completa = (modo: Pieza["modo"]): Pieza => ({ buf: base, modo, ancho: w0, alto: h0, hoja: false })
  if (w0 < 40 || h0 < 40) return completa("llena")

  const W = Math.min(ANCHO, w0)
  const H = Math.max(1, Math.round((h0 * W) / w0))
  const px = await sharp(base).resize(W, H, { fit: "fill" }).removeAlpha().raw().toBuffer()
  const { color, parte } = fondoLiso(px, W * H)
  const claro = Math.min(...color) >= 225
  if (parte < 0.25 || !claro) return completa("llena")

  const m = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) m[i] = Math.max(Math.abs(px[i * 3] - color[0]), Math.abs(px[i * 3 + 1] - color[1]), Math.abs(px[i * 3 + 2] - color[2])) > 9 ? 1 : 0
  // Franjas de lado a lado (pie de página, raya de arriba) y motas no son la pieza
  const partes = manchas(m, W, H).filter((c) => c.n >= 6 && !(c.x1 - c.x0 >= W * 0.95 && c.y1 - c.y0 < H * 0.15))
  if (!partes.length) return completa("llena")
  const mayor = partes.reduce((a, b) => (areaDe(b) > areaDe(a) ? b : a))
  // Hoja: vertical como carta y con texto (muchas manchas chicas)
  const chicas = partes.filter((c) => areaDe(c) < W * H * 0.01).length
  const hoja = h0 / w0 > 1.2 && h0 / w0 < 1.5 && chicas >= 12
  if (areaDe(mayor) < W * H * (hoja ? 0.06 : 0.02)) return completa("suelta")

  // En la hoja, sólo las imágenes grandes (puede traer dos juntas); en lo demás, todas las piezas
  const grandes = hoja ? partes.filter((c) => areaDe(c) >= areaDe(mayor) * 0.35) : partes
  let caja = unir(grandes)
  // ¿Es una foto rectangular? Al quitarle la marca de agua casi no pierde nada y
  // sus cuatro esquinas están llenas (un cilindro o un mueble dibujado, no)
  const ras = alRas(m, W, caja)
  const dentro = llenado(m, W, ras) * areaDe(ras)
  const lado = Math.max(3, Math.round(Math.min(ras.x1 - ras.x0, ras.y1 - ras.y0) * 0.06))
  const esquinas = [
    [ras.x0, ras.y0], [ras.x1 - lado, ras.y0], [ras.x0, ras.y1 - lado], [ras.x1 - lado, ras.y1 - lado],
  ].filter(([x, y]) => llenado(m, W, { x0: x, y0: y, x1: x + lado, y1: y + lado, n: 0 }) >= 0.6).length
  const esFoto = esquinas >= 3 && dentro / areaDe(ras) >= 0.85 && dentro >= llenado(m, W, caja) * areaDe(caja) * 0.9
  if (esFoto) caja = hoja ? primeraFoto(m, W, ras) : ras
  else if (hoja) {
    // Dibujo: con sus medidas, que quedan pegadas a los lados
    const dx = W * 0.14
    const dy = H * 0.03
    const c0 = caja
    caja = unir([c0, ...partes.filter((c) => c.x0 >= c0.x0 - dx && c.x1 <= c0.x1 + dx && c.y0 >= c0.y0 - dy && c.y1 <= c0.y1 + dy)])
  }

  const e = w0 / W
  // La foto se recorta un poco adentro (sin filo blanco); la pieza suelta, con aire
  const aire = esFoto ? -1.2 : 3
  const x0 = Math.max(0, Math.round((caja.x0 - aire) * e))
  const y0 = Math.max(0, Math.round((caja.y0 - aire) * e))
  const x1 = Math.min(w0, Math.round((caja.x1 + 1 + aire) * e))
  const y1 = Math.min(h0, Math.round((caja.y1 + 1 + aire) * e))
  if (x1 - x0 < 60 || y1 - y0 < 60) return completa("suelta")
  let img = sharp(base).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
  // Fondo crema o gris claro → blanco, para que se funda con el fondo del póster
  if (!esFoto) img = img.linear(color.map((c) => 255 / c), [0, 0, 0])
  return { buf: await img.png().toBuffer(), modo: esFoto ? "llena" : "suelta", ancho: x1 - x0, alto: y1 - y0, hoja }
}
