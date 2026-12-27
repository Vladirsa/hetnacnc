// Lo que se repite entre familias: el QR, los rieles donde corren tiras y números, las formas de
// placa, sus barrenos y los patrones calados.
import { hacerCelosia, type Patron, PATRONES } from "../celosias"
import { redondear, siluetaPlaca } from "../marcalugares"
import type { P } from "../geo2d"
import { area, bez, caja, circulo, dentro, desplazarC, exteriores, moverC, rect, restarC, unirFiguras, unirTexto } from "../poligonos"
import { codigoQR } from "../qr"
import { contornos } from "../trazado"
import { type Figura, capsula, parada, proporcion } from "./figuras"
import { type CampoIni, type Ctx, type Pieza2D, aliviar, cajon, conPie, espigas, noSale, num, op, ranurasX, ranurasY, tabla, txt } from "./kit"
import { type Lugar, acostada, deFrente, deLado } from "./solido"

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
  return forma === "recta" ? [rect(-W / 2, 0, W / 2, H)] : redondear([rect(-W / 2, 0, W / 2, H)], radioPlaca(W, H))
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
/** Una figura grabada tal cual; calada, sin rendijas y sin islas sueltas (se quedan sus huecos llenos). */
export const figuraFirme = (c: Ctx, f: P[][]): P[][] => (c.m.calado ? firme(c, exteriores(f)) : f)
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

// ───────────────────────── Foto o figura ─────────────────────────
/** La silueta de la foto (con sus líneas de adentro) o, si no hay foto, la figura; de pie en y0 y centrada en cx. */
export function fotoEn(c: Ctx, id: Figura, cx: number, y0: number, ancho: number, alto: number): { sil: P[][]; lineas: P[][]; w: number; h: number } {
  const F = c.figura
  if (!F) { const k0 = Math.min(alto, ancho / proporcion(id)), sil = parada(id, cx, y0, k0), k = caja(sil); return { sil, lineas: [], w: k.x1 - k.x0, h: k.y1 - k.y0 } }
  const k = Math.min(ancho / F.ancho, alto / F.alto), pon = (q: P[][]) => q.map((p) => p.map(([x, y]) => [cx + (x - F.ancho / 2) * k, y0 + y * k] as P))
  return { sil: pon(F.silueta), lineas: pon(F.lineas), w: F.ancho * k, h: F.alto * k }
}
/** Quita rendijas y picos más delgados que lo que corta la máquina, y se queda con una sola pieza. */
export function entera(c: Ctx, sil: P[][]): P[][] {
  const r = Math.max(c.m.minimo * 0.55, c.m.fresa / 2 + 0.05), q = desplazarC(desplazarC(desplazarC(sil, r), -2 * r), r), fuera = exteriores(q).sort((a, b) => area(b) - area(a))[0]
  return fuera ? [fuera, ...q.filter((p) => area(p) < 0 && desplazarC([[...p].reverse()], -r).length && dentro(p[0], fuera))] : []
}

// ───────────────────────── Caja con tapa ─────────────────────────
/** Caja de medidas interiores X × Y × Z con tapa que se levanta: la tapa lleva pegada por abajo una guía. `huecosTapa` atraviesa la tapa y su guía (una ranura); `abierta`: qué tan arriba se ve la tapa. */
export function cajaTapa(c: Ctx, X: number, Y: number, Z: number, o: { tapa?: P[][][]; adorno?: P[][]; frente?: P[][][]; adornoFrente?: P[][]; huecosTapa?: P[][]; abierta?: number } = {}): { piezas: Pieza2D[]; z0: number; a: number; tapa: { x0: number; y0: number; x1: number; y1: number }; alto: number } {
  const k = cajon(c, X, Y, Z), e = c.e, y0 = -e - k.a, L = Y + 2 * e + 2 * k.a, j = c.h + 0.6, z = k.z0 + Z + (o.abierta ?? 0)
  const hoyo = o.huecosTapa ?? [], tapa = c.marca("Tapa", restarC(redondear([rect(-e, y0, X + e, y0 + L)], 3), hoyo), o.tapa ?? [], o.adorno ?? [])
  const frente = o.frente ? { ...k.frente, ...c.marca("Frente", k.frente.corte, o.frente, o.adornoFrente ?? []) } : k.frente
  return {
    piezas: [k.fondo, frente, k.espalda, k.costados, { ...tapa, en: [acostada(0, 0, z)], tono: "frente" }, { nombre: "Guía de la tapa", corte: restarC([rect(j, j, X - j, Y - j)], hoyo), en: [acostada(0, 0, z - e)], tono: "fondo" }],
    z0: k.z0, a: k.a, tapa: { x0: -e, y0, x1: X + e, y1: y0 + L }, alto: k.z0 + Z + e,
  }
}

// ───────────────────────── Letreros grandes de pie ─────────────────────────
/** Dos patas cruzadas para un letrero grande: entran por abajo en las ranuras de la placa (centradas en ±x). */
export function patas(c: Ctx, sil: P[][], x: number, D: number, H: number): { sil: P[][]; pata: Pieza2D } {
  const e = c.e, h = c.h, q = Math.max(12, 3 * c.m.minimo, 1.5 * e), ranura = (cx: number, y0: number, y1: number) => rect(cx - e / 2 - h, y0, cx + e / 2 + h, y1)
  if (H < 2 * q || D < 6 * q) noSale("La pata es muy chica para ese grueso.")
  const perfil = redondear([[[-D / 2, 0], [-D / 2 + q * 1.6, 0], [-D / 2 + q * 2, q * 0.35], [D / 2 - q * 2, q * 0.35], [D / 2 - q * 1.6, 0], [D / 2, 0], [D / 2, q], [q * 1.4, H], [-q * 1.4, H], [-D / 2, q]]], 1)
  return {
    sil: aliviar(c, restarC(sil, [ranura(-x, -9, H / 2 + h), ranura(x, -9, H / 2 + h)])),
    pata: { nombre: "Pata", corte: aliviar(c, restarC(perfil, [ranura(0, H / 2 - h, H + 9)])), en: [deLado(-x - e / 2, 0, 0), deLado(x - e / 2, 0, 0)], tono: "madera" },
  }
}

// ───────────────────────── Árbol sin hojas ─────────────────────────
/** Un árbol con una rama que llega a cada punta; todas salen del tronco y se adelgazan. */
export function ramas(cx: number, y0: number, puntas: P[], tronco: number, fino: number): P[][] {
  const cima = Math.min(...puntas.map((p) => p[1])), alto = Math.max(1, cima - y0), partes: P[][] = [[[cx - tronco * 1.3, y0], [cx + tronco * 1.3, y0], [cx + tronco * 0.6, y0 + alto * 0.35], [cx - tronco * 0.6, y0 + alto * 0.35]]]
  for (const [x, y] of puntas) {
    const nace = y0 + alto * 0.3, q = bez([cx, nace], [cx, nace + (y - nace) * 0.55], [x, nace + (y - nace) * 0.35], [x, y], 18)
    q.slice(1).forEach((b, i) => { const g = (t: number) => tronco * 0.6 + (fino - tronco * 0.6) * Math.min(1, t * 1.25); partes.push(capsula(q[i][0], q[i][1], g(i / 18), b[0], b[1], g((i + 1) / 18))) })
    // varitas a los lados de cada rama
    for (const [t, s] of [[11, 1], [14, -1]] as const) { const [a, b] = [q[t], q[t + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, L = alto * 0.16, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], v = [u[0] * 0.75 - u[1] * s * 0.66, u[1] * 0.75 + u[0] * s * 0.66]; partes.push(capsula(a[0], a[1], fino * 1.3, a[0] + v[0] * L, a[1] + v[1] * L, fino * 0.85)) }
  }
  return unirFiguras(partes)
}

// ───────────────────────── Casita de dos aguas ─────────────────────────
type Muro = { sil: P[][]; /** altura del piso terminado, del muro y ancho total */ z0: number; Hw: number; W: number; G: number }
/** Casita de encastre: frente y atrás abarcan todo, lados y piso entran en ellos, y el techo va encima. */
export function casita(c: Ctx, o: { X: number; Y: number; Z: number; G: number; vuelo: number; pata: number; frente: (m: Muro) => Pieza2D; atras: (m: Muro) => Pieza2D }): { piezas: Pieza2D[]; fuera: [number, number, number]; z0: number; Hw: number; W: number } {
  const e = c.e, { X, Y, Z, G, vuelo } = o, a = Math.max(Math.min(20, X * 0.06), 1.5 * e, 3 * c.m.minimo), zP = Math.max(o.pata, Math.max(5, 2 * c.m.minimo)), W = X + 2 * (e + a), Hw = zP + e + Z, xi = -W / 2
  const pie: P[] = o.pata >= 20 ? [[-W / 2, 0], [-W * 0.32, 0], [-W * 0.28, zP * 0.6], [W * 0.28, zP * 0.6], [W * 0.32, 0], [W / 2, 0]] : [[-W / 2, 0], [W / 2, 0]]
  // el lado llega al techo en su cara de afuera
  const lado = Z + e + (G * a) / (W / 2) - 1, tL = espigas(lado, e), tP = espigas(X, e), m: Muro = { sil: restarC([[...pie, [W / 2, Hw], [0, Hw + G], [-W / 2, Hw]]], [...ranurasY(c, tL, xi + a, zP), ...ranurasY(c, tL, -xi - a - e, zP), ...ranurasX(c, tP, -X / 2, zP)]), z0: zP + e, Hw, W, G }
  const L = Math.hypot(W / 2, G), cs = W / 2 / L, sn = G / L, Sl = L + vuelo, D = Y + 2 * e + 2 * vuelo, Hr = Hw + G
  return {
    piezas: [
      { ...o.frente(m), en: [deFrente(0, 0, 0)], tono: "frente" }, { ...o.atras(m), en: [deFrente(0, Y + e, 0)] },
      { nombre: "Lado", corte: tabla(c, Y, lado, { izq: tL, der: tL }), en: [deLado(xi + a, 0, zP), deLado(-xi - a - e, 0, zP)] },
      { nombre: "Piso", corte: tabla(c, X, Y, { aba: tP, arr: tP }), en: [acostada(-X / 2, 0, zP)], tono: "fondo" },
      { nombre: "Techo", corte: [rect(0, 0, Sl, D)], en: [{ o: [0, -e - vuelo, Hr], u: [cs, 0, -sn], v: [0, 1, 0] }, { o: [-cs * Sl, -e - vuelo, Hr - sn * Sl], u: [cs, 0, sn], v: [0, 1, 0] }], tono: "acento" },
    ],
    fuera: [W + 2 * vuelo * cs, D, Hr], z0: m.z0, Hw, W,
  }
}

// ───────────────────────── Placas de regalo ─────────────────────────
/** Lo que queda de pared entre un agujero y la orilla. */
export const pared = (c: Ctx) => Math.max(2, 1.5 * c.m.minimo)
export const opMontaje = (): CampoIni => op("montaje", [["pie", "De pie, con base"], ["colgar", "Para colgar"], ["lisa", "Sin base ni barrenos"]], { columnas: 1 })
/** Qué tan adentro de la esquina va el centro de un barreno para colgar. */
export const margenColgar = (c: Ctx, radio = 0) => {
  const libre = c.d(4) / 2 + pared(c) + 2
  return Math.max(9, libre, radio * (1 - Math.SQRT1_2) + libre * Math.SQRT1_2)
}
/**
 * Los dos barrenos de arriba para colgar una placa de W × H (centrada en x). `radio` es el de sus esquinas:
 * en una esquina muy redonda el barreno se mete más, para que le quede la misma pared hacia la curva.
 */
export function hoyosColgar(c: Ctx, W: number, H: number, radio = 0): P[][] {
  const d = c.d(4), q = margenColgar(c, radio)
  return [-1, 1].map((s) => circulo(s * (W / 2 - q), H - q, d / 2, 32))
}
/** El radio de las esquinas de `placa("redondeada", W, H)`. */
export const radioPlaca = (W: number, H: number) => Math.min(W, H) * 0.12
/** Una placa (centrada en x = 0, de pie en y = 0) con su base, sus barrenos o lisa; `lugar` es donde queda puesta. */
export function montada(c: Ctx, nombre: string, W: number, H: number, textos: P[][][], adorno: P[][], o: { montaje?: string; huecos?: P[][]; forma?: Forma } = {}): { piezas: Pieza2D[]; lugar: Lugar } {
  const sil = restarC(placa(o.forma ?? "redondeada", W, H), o.huecos ?? []), montaje = o.montaje ?? c.s("montaje")
  if (montaje === "pie") {
    const p = conPie(c, sil, -W * 0.36, W * 0.36, { fondo: Math.max(50, Math.min(140, H * 0.4)) })
    return { piezas: [{ ...c.marca(nombre, p.sil, textos, adorno), en: [p.lugar], tono: "frente" }, p.base], lugar: p.lugar }
  }
  const forma = o.forma ?? "redondeada", hoyos = montaje === "colgar" ? hoyosColgar(c, W, H, forma === "redondeada" ? radioPlaca(W, H) : 0) : [], lugar = deFrente(0, 0, 0)
  // el adorno (un filete, una raya) rodea a los barrenos
  return { piezas: [{ ...c.marca(nombre, restarC(sil, hoyos), textos, hoyos.length ? restarC(adorno, desplazarC(hoyos, 1.5)) : adorno), en: [lugar], tono: "frente" }], lugar }
}

// ───────────────────────── Divisiones cruzadas ─────────────────────────
/** Divisiones que se cruzan a media madera dentro de una caja de X × Y: `xi` y `yj` son donde empieza cada una. */
export function rejilla(c: Ctx, X: number, Y: number, hd: number, z0: number, xi: number[], yj: number[]): Pieza2D[] {
  const j = 0.3, e = c.e
  // las largas llevan la muesca arriba y las cortas abajo: así bajan unas sobre otras
  return [
    ...(yj.length ? [{ nombre: "División larga", corte: aliviar(c, restarC([rect(0, 0, X - 2 * j, hd)], xi.map((x) => muesca(c, x - j, hd / 2 - c.h, hd + 9)))), en: yj.map((y) => deFrente(j, y + e, z0)), tono: "fondo" } as Pieza2D] : []),
    ...(xi.length ? [{ nombre: "División corta", corte: aliviar(c, restarC([rect(0, 0, Y - 2 * j, hd)], yj.map((y) => muesca(c, y - j, -9, hd / 2 + c.h)))), en: xi.map((x) => deLado(x, j, z0)), tono: "fondo" } as Pieza2D] : []),
  ]
}

/** Avisa si la pieza no cabe en la hoja que se consigue. */
export const cabeEnHoja = (c: Ctx, W: number, H: number) => { if (Math.min(W, H) > 1220 || Math.max(W, H) > 2440) c.avisa("No cabe en una hoja de 1220 × 2440 mm: hazlo más chico o en dos partes.") }

/** Ranura abierta para un empalme a media madera: de `x` a `x + e`, con su holgura. */
export const muesca = (c: Ctx, x: number, y0: number, y1: number): P[] => rect(x - c.h, y0, x + c.e + c.h, y1)
/** Texto escrito a lo largo (de abajo hacia arriba) dentro de una zona. */
export const parado = (c: Ctx, texto: string, z: { x0: number; x1: number; y0: number; y1: number }, cual?: 1 | 2): P[][] =>
  texto ? c.t(texto, { x0: 0, x1: z.y1 - z.y0, y0: 0, y1: z.x1 - z.x0 }, cual).map((p) => p.map(([x, y]) => [z.x1 - y, z.y0 + x] as P)) : []
