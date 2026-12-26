// Lo que se repite entre familias: el QR, los rieles donde corren tiras y números, las formas de
// placa, sus barrenos y los patrones calados.
import { hacerCelosia, type Patron, PATRONES } from "../celosias"
import { redondear, siluetaPlaca } from "../marcalugares"
import { type P, area, caja, circulo, desplazarC, moverC, rect, restarC, unirTexto } from "../poligonos"
import { codigoQR } from "../qr"
import { contornos } from "../trazado"
import { type CampoIni, type Ctx, type Pieza2D, noSale, num, op, txt } from "./kit"
import { type Lugar, deFrente } from "./solido"

// ───────────────────────── QR ─────────────────────────
type Tipo = "whatsapp" | "liga" | "wifi" | "texto"
export const camposQR = (x: string, ini: Tipo, si: (v: Record<string, string | boolean>) => boolean = () => true): CampoIni[] => {
  const es = (t: Tipo) => (v: Record<string, string | boolean>) => si(v) && v[`tipo${x}`] === t
  return [
    op(`tipo${x}`, [["whatsapp", "WhatsApp"], ["liga", "Liga de pago o página"], ["wifi", "Wifi"], ["texto", "CLABE o texto"]], { ini, columnas: 2, si }),
    txt(`tel${x}`, "Número de WhatsApp (10 dígitos)", "5512345678", 16, es("whatsapp")),
    txt(`mensaje${x}`, "Mensaje que llega escrito (opcional)", "Hola, quiero hacer un pedido", 80, es("whatsapp")),
    txt(`liga${x}`, "Liga que abre el QR", "https://hetnacnc.com", 200, es("liga")),
    txt(`red${x}`, "Nombre de la red", "Mi Negocio", 32, es("wifi")),
    txt(`clave${x}`, "Contraseña del wifi", "bienvenidos", 63, es("wifi")),
    txt(`dato${x}`, "Lo que dice el QR", "CLABE 000000000000000000 a nombre de Mi Negocio", 200, es("texto")),
  ]
}
/** Lo que lleva adentro el QR. */
export function contenidoQR(c: Ctx, x: string): string {
  const tipo = c.s(`tipo${x}`) as Tipo
  if (tipo === "whatsapp") {
    const d = c.s(`tel${x}`).replace(/\D/g, "")
    if (d.length < 10 || d.length > 15) return noSale("Escribe el número de WhatsApp con sus 10 dígitos.")
    const m = c.s(`mensaje${x}`)
    return `https://wa.me/${d.length === 10 ? `52${d}` : d}${m ? `?text=${encodeURIComponent(m)}` : ""}`
  }
  if (tipo === "wifi") {
    const esc = (t: string) => t.replace(/([\\;,:"])/g, "\\$1"), red = c.s(`red${x}`), clave = c.s(`clave${x}`)
    if (!red) noSale("Escribe el nombre de la red.")
    return clave ? `WIFI:T:WPA;S:${esc(red)};P:${esc(clave)};;` : `WIFI:T:nopass;S:${esc(red)};;`
  }
  return c.s(tipo === "liga" ? `liga${x}` : `dato${x}`) || noSale("Escribe la liga o el texto del QR.")
}
/** Los cuadritos negros del QR, unidos, con la esquina de abajo a la izquierda en (x, y). */
export function qrEn(c: Ctx, texto: string, x: number, y: number, lado: number): P[][] {
  let m: boolean[][] = []
  try { m = codigoQR(texto) } catch { noSale("El texto es demasiado largo para un QR. Usa una liga corta.") }
  const n = m.length, k = lado / n, mascara = Uint8Array.from({ length: n * n }, (_, i) => (m[(i / n) | 0][i % n] ? 1 : 0))
  if (k < 0.6) c.avisa("Los cuadritos del QR miden menos de 0.6 mm: hazlo más grande o usa una liga más corta.")
  else if (c.m.fresa && k < 1.5) c.avisa("Con router, los cuadritos del QR piden al menos 1.5 mm y fresa V: hazlo más grande.")
  c.avisa("Prueba el QR con tu celular antes de grabar, y otra vez ya grabado: necesita contraste entre lo claro y lo oscuro.")
  return unirTexto(contornos(mascara, n, n).map((l) => l.pts.map(([a, b]) => [x + a * k, y + (n - b) * k] as P)))
}

// ───────────────────────── Rieles ─────────────────────────
/**
 * Rieles en un tablero de frente (su cara en y = −e) donde corre una tira del mismo grueso. `ys` son
 * las orillas de abajo de cada separador, de arriba hacia abajo; `g` su alto y `agarre` lo que tapa el labio.
 */
export function rieles(c: Ctx, x: number, largo: number, ys: number[], g: number, agarre: number): Pieza2D[] {
  const e = c.e, n = ys.length - 1
  return [
    { nombre: "Separador del riel", corte: [rect(0, 0, largo, g)], en: ys.map((q) => deFrente(x, -e, q)), tono: "fondo" },
    ...(n > 1 ? [{ nombre: "Labio de en medio", corte: [rect(0, 0, largo, g + 2 * agarre)], en: ys.slice(1, -1).map((q) => deFrente(x, -2 * e, q - agarre)), tono: "fondo" } as Pieza2D] : []),
    { nombre: "Labio de la orilla", corte: [rect(0, 0, largo, g + agarre)], en: [deFrente(x, -2 * e, ys[n]), deFrente(x, -2 * e, ys[0] - agarre)], tono: "fondo" },
  ]
}

// ───────────────────────── Placas ─────────────────────────
export type Forma = "recta" | "redondeada" | "ovalada" | "redonda" | "arco" | "clasica" | "hexagonal"
const FORMAS: Record<Forma, string> = { recta: "Recta", redondeada: "Redondeada", ovalada: "Ovalada", redonda: "Redonda", arco: "Arco", clasica: "Clásica", hexagonal: "Hexagonal" }
export const opForma = (ids: Forma[], ini = ids[0], clave = "forma"): CampoIni => op(clave, ids.map((i) => [i, FORMAS[i]]), { ini, columnas: Math.min(3, ids.length) })
/** Placa centrada en x = 0, con la orilla de abajo en y = 0. */
export function placa(forma: Forma, W: number, H: number): P[][] {
  if (forma === "redonda" || forma === "ovalada") { const b = forma === "redonda" ? Math.min(W, H) : H, a = forma === "redonda" ? b : W; return [circulo(0, 0, 1, 120).map(([x, y]) => [(x * a) / 2, H / 2 + (y * b) / 2] as P)] }
  if (forma === "hexagonal") { const q = Math.min(H / 2, W * 0.22); return [[[-W / 2 + q, 0], [W / 2 - q, 0], [W / 2, H / 2], [W / 2 - q, H], [-W / 2 + q, H], [-W / 2, H / 2]]] }
  if (forma === "arco" || forma === "clasica") return siluetaPlaca(forma, W, H)
  return forma === "recta" ? [rect(-W / 2, 0, W / 2, H)] : redondear([rect(-W / 2, 0, W / 2, H)], Math.min(W, H) * 0.12)
}
/** Cuánto hay que meterse para que lo escrito no toque la orilla de esa forma: [a los lados, arriba y abajo]. */
export const aire = (forma: Forma, W: number, H: number): [number, number] => {
  const m = Math.min(W, H)
  if (forma === "redonda") return [(W - m) / 2 + m * 0.17, (H - m) / 2 + m * 0.2]
  if (forma === "ovalada") return [W * 0.14, H * 0.2]
  if (forma === "hexagonal") return [Math.min(H / 2, W * 0.22) * 0.75, H * 0.12]
  if (forma === "arco") return [W * 0.1, H * 0.12]
  return forma === "clasica" ? [W * 0.13, H * 0.16] : [Math.max(m * 0.1, 3), Math.max(m * 0.1, 3)]
}
export const opBarrenos = (ini = "2"): CampoIni => op("barrenos", [["0", "Sin barrenos"], ["2", "2 barrenos"], ["4", "4 barrenos"]], { ini, columnas: 3 })
/** Barrenos para fijar una placa, a los lados (2) o en las esquinas (4), a `m` mm de la orilla. */
export function barrenos(c: Ctx, forma: Forma, W: number, H: number, cuantos: string, d: number, m = Math.max(d * 1.1, d / 2 + c.m.minimo * 1.2)): P[][] {
  if (cuantos === "0") return []
  const k = Math.min(W, H), ancho = forma === "redonda" ? k : W, x = ancho / 2 - m - (forma === "clasica" ? k * 0.02 : 0)
  if (cuantos === "2" || forma === "redonda" || forma === "ovalada" || forma === "hexagonal" || forma === "clasica") return [-1, 1].map((s) => circulo(s * x, forma === "arco" ? m : H / 2, d / 2, 40))
  return [-1, 1].flatMap((s) => [circulo(s * x, m, d / 2, 40), ...(forma === "arco" ? [] : [circulo(s * x, H - m, d / 2, 40)])])
}
/** Filete grabado a `d` mm de la orilla (sólo si la máquina graba); rodea a los barrenos. */
export const filete = (c: Ctx, sil: P[][], d: number, hoyos: P[][] = [], g = 0.7): P[][] => (c.m.calado ? [] : restarC(restarC(desplazarC(sil, -d), desplazarC(sil, -d - g)), desplazarC(hoyos, 1.5)))
/** Si va calada, junta las rendijas y quita las puntas de una figura que tu máquina no puede cortar. */
export function firme(c: Ctx, f: P[][]): P[][] {
  if (!c.m.calado || !f.length) return f
  const r = c.m.minimo * 0.51
  return desplazarC(desplazarC(desplazarC(desplazarC(f, r), -2 * r), r), 0).filter((p) => Math.abs(area(p)) > c.m.minimo ** 2)
}
/** En la vista, las primeras piezas de una serie puestas en la pared, en renglones. */
export const enPared = (i: number, n: number, W: number, H: number, sep = Math.min(W, H) * 0.25): Lugar[] => {
  const cols = Math.ceil(Math.sqrt((Math.min(n, 12) * H * 1.5) / W)), k = Math.min(n, 12)
  return i < k ? [deFrente((i % cols) * (W + sep), 0, -Math.floor(i / cols) * (H + sep))] : []
}

// ───────────────────────── Patrones calados ─────────────────────────
export const opPatron = (ini: Patron = "rombos"): CampoIni => op("patron", PATRONES.map((p) => [p.id, p.nombre]), { ini, columnas: 3 })
export const camposPatron = (celda: number, puente: number, rango: [number, number] = [15, 300]): CampoIni[] => [opPatron(), num("celda", "Tamaño del dibujo", celda, rango), num("puente", "Material entre huecos", puente, [2, 60])]
/** Los huecos de un patrón dentro de un rectángulo; los que no puede hacer la máquina se quitan. */
export function huecosDe(c: Ctx, x0: number, y0: number, x1: number, y1: number, o: { patron?: string; celda?: number; puente?: number } = {}): P[][] {
  const W = x1 - x0, H = y1 - y0, celda = o.celda ?? c.n("celda"), puente = Math.max(o.puente ?? c.n("puente"), c.m.minimo)
  if (celda < puente * 2 + Math.max(3, c.m.fresa)) noSale("El dibujo queda muy cerrado: hazlo más grande o deja menos material entre huecos.")
  const r = hacerCelosia({ patron: (o.patron ?? c.s("patron")) as Patron, ancho: W, alto: H, marco: 0, celda, puente, radio: 0, barrenos: false, diametroBarreno: 0 })
  const libres = r.dibujo.trazos.slice(1).filter((t) => t.cerrado).map((t) => (area(t.pts) < 0 ? [...t.pts].reverse() : t.pts))
  return moverC(libres, x0, y0).filter((p) => desplazarC([p], -Math.max(0.3, c.m.fresa / 2)).length)
}
/** Quita de los huecos una zona (para poner ahí un nombre o una figura) sin dejar astillas. */
export const despejar = (c: Ctx, huecos: P[][], zona: P[][]): P[][] => {
  const r = Math.max(c.m.minimo * 0.6, c.m.fresa / 2)
  return desplazarC(desplazarC(restarC(huecos, zona), -r), r).filter((p) => area(p) > 0 && caja([p]).x1 - caja([p]).x0 > 2 * r)
}
