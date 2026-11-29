// Adornos navideños con apellido (2D Studio › Navidad, 29 nov 2026): para quien
// no sabe diseñar. Elige una forma, escribe "Rivera" (o varios apellidos, uno por
// renglón) y sale una pieza por familia, lista para cortar: el contorno y sus
// calados en la capa de corte y el texto en la capa de grabado.
//
// Cada forma es propia (geometría simple, sin trazar diseños de nadie) y trae su
// "zona de texto": un rectángulo de material sólido donde cabe el apellido. El
// texto se escala para llenarla; arriba va el renglón chico ("Familia") y abajo,
// opcional, el año o una frase.
//
// Coordenadas: cada forma se dibuja en una caja de unos 100 de ancho (Y arriba) y
// se escala al ancho pedido.
import { type P, type Trazo, dibujo } from "./geo2d"
import type { Fuente } from "./letreros"
import { desplazarC, exteriores, restarC, unirC } from "./navidad2d"
import { textoATrazos } from "./textoTrazos"
import type { Dibujo } from "./vectores"

export type FormaAdorno =
  | "esfera" | "estrella" | "arbol" | "campana" | "bota" | "corona"
  | "copo" | "casita" | "regalo" | "letrero" | "nochebuena" | "pinata"

export const FORMAS_ADORNO: { id: FormaAdorno; nombre: string }[] = [
  { id: "esfera", nombre: "Esfera" },
  { id: "estrella", nombre: "Estrella" },
  { id: "arbol", nombre: "Pino" },
  { id: "campana", nombre: "Campana" },
  { id: "bota", nombre: "Bota" },
  { id: "corona", nombre: "Corona" },
  { id: "copo", nombre: "Copo" },
  { id: "casita", nombre: "Casita" },
  { id: "regalo", nombre: "Regalo" },
  { id: "letrero", nombre: "Letrero" },
  { id: "nochebuena", nombre: "Nochebuena" },
  { id: "pinata", nombre: "Piñata" },
]

type Zona = { x0: number; y0: number; x1: number; y1: number }
type Plantilla = { solido: P[][]; huecos: P[][]; texto: Zona; argolla: P | null }

const circ = (cx: number, cy: number, r: number, m = 64): P[] => Array.from({ length: m }, (_, i) => [cx + r * Math.cos((i / m) * 2 * Math.PI), cy + r * Math.sin((i / m) * 2 * Math.PI)] as P)
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const rectR = (x0: number, y0: number, x1: number, y1: number, r: number): P[] => {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2)
  const pts: P[] = []
  const esq = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) } }
  esq(x1 - r, y0 + r, -Math.PI / 2); esq(x1 - r, y1 - r, 0); esq(x0 + r, y1 - r, Math.PI / 2); esq(x0 + r, y0 + r, Math.PI)
  return pts
}
const estrella = (cx: number, cy: number, R: number, Ri: number, n: number, giro = Math.PI / 2): P[] =>
  Array.from({ length: 2 * n }, (_, i) => { const t = giro + (i * Math.PI) / n; const r = i % 2 ? Ri : R; return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as P })
const girar = (p: P[], a: number, cx = 0, cy = 0): P[] => p.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)] as P)
/** Pétalo o punta: rombo alargado desde (0,0) hacia arriba, de largo L y ancho w. */
const petalo = (L: number, w: number): P[] => [[0, 0], [w / 2, L * 0.45], [0, L], [-w / 2, L * 0.45]]
/** Curva de Bézier cúbica muestreada (para siluetas suaves). */
function bez(a: P, b: P, c: P, d: P, n = 16): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t
    return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]] as P
  })
}

const PLANTILLAS: Record<FormaAdorno, () => Plantilla> = {
  esfera: () => ({
    solido: [circ(0, 0, 50, 96), rectR(-11, 46, 11, 58, 2)],
    huecos: [
      ...[-24, 0, 24].map((x) => estrella(x, 31, 7, 3.2, 5)),
      ...[-24, 0, 24].map((x) => estrella(x, -31, 7, 3.2, 5)),
    ],
    texto: { x0: -40, y0: -17, x1: 40, y1: 17 },
    argolla: [0, 58],
  }),
  estrella: () => ({
    solido: [estrella(0, 0, 58, 36, 5)],
    huecos: [],
    texto: { x0: -30, y0: -16, x1: 30, y1: 14 },
    argolla: [0, 58],
  }),
  arbol: () => ({
    solido: [
      [[-50, -30], [50, -30], [22, 6], [40, 6], [14, 32], [28, 32], [0, 62], [-28, 32], [-14, 32], [-40, 6], [-22, 6]],
      rect(-9, -46, 9, -29),
    ],
    huecos: [estrella(0, 46, 6, 2.6, 5)],
    texto: { x0: -30, y0: -27, x1: 30, y1: -3 },
    argolla: [0, 62],
  }),
  campana: () => {
    const lado = [...bez([0, 50], [28, 50], [30, 18], [32, -10]), ...bez([32, -10], [34, -28], [44, -34], [52, -40]).slice(1)]
    const mitadIzq = [...lado].reverse().map(([x, y]) => [-x, y] as P)
    return {
      solido: [[...lado, ...mitadIzq.slice(0, -1)], circ(0, -42, 8), rectR(-8, 46, 8, 58, 2)],
      huecos: [],
      texto: { x0: -28, y0: -26, x1: 28, y1: 18 },
      argolla: [0, 58],
    }
  },
  bota: () => ({
    solido: [
      [[-28, 50], [22, 50], [22, 0], [44, -22], [46, -36], [34, -48], [-6, -48], [-22, -36], [-28, -14]],
      rectR(-34, 30, 28, 52, 4),
    ],
    huecos: [circ(26, -32, 4), circ(-14, -36, 3.5)],
    texto: { x0: -31, y0: 32, x1: 25, y1: 50 },
    argolla: [-26, 52],
  }),
  corona: () => {
    // anillo de hojas (borde ondulado), con una banda al centro para el apellido y moño arriba
    const ondas: P[] = Array.from({ length: 144 }, (_, i) => { const t = (i / 144) * 2 * Math.PI; const r = 50 + 3.5 * Math.cos(12 * t); return [r * Math.cos(t), r * Math.sin(t)] as P })
    return {
      solido: [ondas, rectR(-56, -14, 56, 14, 4), [[0, 48], [-16, 60], [-14, 44]], [[0, 48], [16, 60], [14, 44]]],
      huecos: [
        [[-32, 16.5], [32, 16.5], [24, 34], [-24, 34]].map(([x, y]) => [x, y] as P),
        [[-32, -16.5], [-24, -34], [24, -34], [32, -16.5]].map(([x, y]) => [x, y] as P),
      ],
      texto: { x0: -52, y0: -11, x1: 52, y1: 11 },
      argolla: [0, 51],
    }
  },
  copo: () => {
    const brazos: P[][] = []
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 3
      brazos.push(girar(rect(-4, 0, 4, 56), a - Math.PI / 2))
      brazos.push(girar([[0, 40], [12, 50], [10, 54], [0, 46], [-10, 54], [-12, 50]], a - Math.PI / 2))
    }
    return {
      solido: [...brazos, estrella(0, 0, 36, 36 * Math.cos(Math.PI / 6), 6, 0)],
      huecos: [],
      texto: { x0: -27, y0: -13, x1: 27, y1: 13 },
      argolla: [0, 56],
    }
  },
  casita: () => ({
    solido: [[[-44, -45], [44, -45], [44, 12], [0, 50], [-44, 12]], rect(18, 18, 30, 44)],
    huecos: [estrella(0, 26, 7, 3, 5), rect(-6, -45.01, 6, -30)],
    texto: { x0: -38, y0: -27, x1: 38, y1: 12 },
    argolla: [0, 50],
  }),
  regalo: () => ({
    solido: [
      rect(-44, -46, 44, 24),
      rectR(-50, 22, 50, 36, 2),
      girar(petalo(26, 18), -0.8).map(([x, y]) => [x, y + 34] as P),
      girar(petalo(26, 18), 0.8).map(([x, y]) => [x, y + 34] as P),
    ],
    huecos: [],
    texto: { x0: -38, y0: -40, x1: 38, y1: 18 },
    argolla: [0, 40],
  }),
  letrero: () => ({
    solido: [rectR(-58, -26, 58, 26, 6)],
    huecos: [circ(-50, 18, 2.5), circ(50, 18, 2.5), ...[-1, 1].map((s) => estrella(s * 47, -4, 7, 3.2, 5))],
    texto: { x0: -38, y0: -20, x1: 38, y1: 20 },
    argolla: null,
  }),
  nochebuena: () => {
    const petalos: P[][] = []
    for (let i = 0; i < 8; i++) petalos.push(girar(petalo(58, 26), (i * Math.PI) / 4))
    for (let i = 0; i < 8; i++) petalos.push(girar(petalo(44, 20), Math.PI / 8 + (i * Math.PI) / 4))
    return {
      solido: [...petalos, circ(0, 0, 34)],
      huecos: [],
      texto: { x0: -29, y0: -14, x1: 29, y1: 14 },
      argolla: [0, 58],
    }
  },
  pinata: () => {
    const picos: P[][] = []
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / 7
      picos.push(girar([[-10, 30], [10, 30], [0, 58]], a - Math.PI / 2))
    }
    return {
      solido: [...picos, circ(0, 0, 36)],
      huecos: [],
      texto: { x0: -30, y0: -14, x1: 30, y1: 14 },
      argolla: [0, 58],
    }
  },
}

export type OpcionesAdorno = {
  forma: FormaAdorno
  ancho: number // mm
  arriba: string // renglón chico de arriba ("Familia")
  abajo: string // renglón chico de abajo ("Navidad 2026"), puede ir vacío
  puente: number // mm de material mínimo junto a los calados
}
export const ADORNO_INICIO: OpcionesAdorno = { forma: "esfera", ancho: 90, arriba: "Familia", abajo: "Navidad 2026", puente: 2.5 }

export type PiezaAdorno = { apellido: string; corte: P[][]; grabado: P[][]; altoLetra: number }
export type ResultadoAdorno = { piezas: PiezaAdorno[]; dibujo: Dibujo; ancho: number; alto: number; avisos: string[]; errores: string[] }

/** Texto a contornos dentro de la caja `z` (centrado), del tamaño más grande que quepa. */
function textoEnCaja(fuente: Fuente, texto: string, z: Zona): { pts: P[][]; alto: number } {
  const tr = textoATrazos(fuente, texto, 10)
  if (!tr.length) return { pts: [], alto: 0 }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const t of tr) for (const [x, y] of t.pts) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y))
  const k = Math.min((z.x1 - z.x0) / Math.max(1e-6, x1 - x0), (z.y1 - z.y0) / Math.max(1e-6, y1 - y0))
  const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2
  return { pts: tr.map((t) => t.pts.map(([x, y]) => [cx + (x - (x0 + x1) / 2) * k, cy + (y - (y0 + y1) / 2) * k] as P)), alto: 10 * k }
}

/** Una pieza (sin colocar) para un apellido. */
export function hacerAdorno(fuente: Fuente, apellido: string, o: OpcionesAdorno): PiezaAdorno {
  const pl = PLANTILLAS[o.forma]()
  const k = o.ancho / 100
  // todas en sentido contrario a las manecillas: con la regla de unión, una figura al revés
  // restaría donde se enciman en vez de sumar
  const area2 = (p: P[]) => p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)
  const esc = (c: P[][]) => c.map((p) => p.map(([x, y]) => [x * k, y * k] as P)).map((p) => (area2(p) < 0 ? p.reverse() : p))
  let corte = unirC(esc(pl.solido))
  if (pl.huecos.length) corte = restarC(corte, esc(pl.huecos))
  if (pl.argolla) {
    // argolla: aro con hueco de 4 mm arriba de la forma
    const [ax, ay] = [pl.argolla[0] * k, pl.argolla[1] * k]
    const pared = Math.max(2, o.puente)
    const cy = ay + 2 + pared * 0.4
    // cuello sólido que entra en la forma: la argolla no queda colgando de una orilla delgada
    const r = 2 + pared
    const cuello = rect(ax - r * 0.75, ay - Math.max(4, 2 * o.puente), ax + r * 0.75, cy)
    corte = restarC(unirC([...corte, circ(ax, cy, r, 40), cuello]), [circ(ax, cy, 2, 24)])
  }
  // renglones: chico arriba (22 %), apellido (56 %), chico abajo (22 %) si hay
  const z = pl.texto
  const Z = { x0: z.x0 * k, y0: z.y0 * k, x1: z.x1 * k, y1: z.y1 * k }
  const H = Z.y1 - Z.y0
  const hay = [o.arriba.trim(), o.abajo.trim()]
  const fArriba = hay[0] ? 0.24 : 0, fAbajo = hay[1] ? 0.2 : 0
  const sep = H * 0.04
  const zonaApe = { ...Z, y1: Z.y1 - H * fArriba - (fArriba ? sep : 0), y0: Z.y0 + H * fAbajo + (fAbajo ? sep : 0) }
  const ape = textoEnCaja(fuente, apellido, zonaApe)
  const grabado = [...ape.pts]
  if (hay[0]) grabado.push(...textoEnCaja(fuente, o.arriba, { ...Z, y0: Z.y1 - H * fArriba }).pts)
  if (hay[1]) grabado.push(...textoEnCaja(fuente, o.abajo, { ...Z, y1: Z.y0 + H * fAbajo }).pts)
  return { apellido, corte, grabado, altoLetra: ape.alto }
}

export function hacerAdornos(fuente: Fuente, apellidos: string[], o: OpcionesAdorno, calado?: OpcionesCalado): ResultadoAdorno {
  const vacio = (e: string): ResultadoAdorno => ({ piezas: [], dibujo: dibujo([]), ancho: 0, alto: 0, avisos: [], errores: [e] })
  if (!(o.ancho >= 50 && o.ancho <= 400)) return vacio("El ancho va de 50 a 400 mm.")
  if (!(o.puente >= 1.5 && o.puente <= 10)) return vacio("El puente va de 1.5 a 10 mm.")
  const lista = apellidos.map((a) => a.trim()).filter(Boolean)
  if (!lista.length) return vacio("Escribe al menos un apellido.")
  const cols = Math.max(1, Math.ceil(Math.sqrt(lista.length)))
  const piezas: PiezaAdorno[] = []
  const trazos: Trazo[] = []
  const avisos: string[] = []
  let ancho = 0, alto = 0
  const sep = 6
  const hechas = lista.map((a) => (calado ? hacerCalado(fuente, a, { ...calado, ancho: o.ancho }) : hacerAdorno(fuente, a, o)))
  let wMax = 0, hMax = 0
  const cajas = hechas.map((p) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const c of p.corte) for (const [x, y] of c) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y))
    wMax = Math.max(wMax, x1 - x0)
    hMax = Math.max(hMax, y1 - y0)
    return { x0, y0 }
  })
  hechas.forEach((p, i) => {
    const dx = (i % cols) * (wMax + sep) - cajas[i].x0, dy = -Math.floor(i / cols) * (hMax + sep) - cajas[i].y0
    const mov = (c: P[][]) => c.map((q) => q.map(([x, y]) => [x + dx, y + dy] as P))
    const pz = { ...p, corte: mov(p.corte), grabado: mov(p.grabado) }
    piezas.push(pz)
    for (const c of pz.corte) trazos.push({ pts: c, cerrado: true, capa: "corte" })
    for (const c of pz.grabado) trazos.push({ pts: c, cerrado: true, capa: "grabado" })
    ancho = Math.max(ancho, (i % cols) * (wMax + sep) + wMax)
    alto = Math.max(alto, Math.floor(i / cols) * (hMax + sep) + hMax)
    if (p.altoLetra < 5) avisos.push(`${p.apellido}: las letras quedan de ${p.altoLetra.toFixed(1)} mm; agranda la pieza o usa una letra más angosta.`)
    if (exteriores(p.corte).length !== 1) avisos.push(`${p.apellido}: la pieza quedó en partes; avísanos.`)
  })
  return { piezas, dibujo: dibujo(trazos), ancho, alto, avisos, errores: [] }
}

// ── Calado: el nombre cortado de lado a lado dentro de un marco ─────────────
// Estilo de esfera de madera con nombre: un marco delgado (aro, gota, copo o
// corona de hojas) y el nombre en cursiva atravesado, unido al marco por los dos
// lados; con adornos pegados al marco (copos, moño, hojas, estrellas). Todo es una
// sola pieza: lo que no toca (puntos de la i, acentos) recibe un puente al nombre.
export type MarcoCalado = "aro" | "gota" | "copo" | "corona" | "corazon" | "huella"
export type AdornoCalado = "ninguno" | "copos" | "mono" | "hojas" | "estrellas"
export const MARCOS_CALADO: { id: MarcoCalado; nombre: string }[] = [
  { id: "aro", nombre: "Aro" },
  { id: "gota", nombre: "Gota" },
  { id: "copo", nombre: "Copo" },
  { id: "corona", nombre: "Corona de hojas" },
  { id: "corazon", nombre: "Corazón" },
  { id: "huella", nombre: "Huella (mascota)" },
]
export const ADORNOS_CALADO: { id: AdornoCalado; nombre: string }[] = [
  { id: "ninguno", nombre: "Sin adorno" },
  { id: "copos", nombre: "Copos" },
  { id: "mono", nombre: "Moño" },
  { id: "hojas", nombre: "Hojas" },
  { id: "estrellas", nombre: "Estrellas" },
]
export type OpcionesCalado = { marco: MarcoCalado; adorno: AdornoCalado; ancho: number; puente: number }
export const CALADO_INICIO: OpcionesCalado = { marco: "aro", adorno: "copos", ancho: 90, puente: 2 }

const ccw = (p: P[]) => (p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) < 0 ? [...p].reverse() : p)
function dentroP([x, y]: P, pol: P[]) {
  let d = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}
const cajaC = (c: P[][]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of c) for (const [x, y] of p) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y))
  return { x0, y0, x1, y1 }
}
/** ¿El punto está en el material (dentro de un exterior y fuera de sus huecos)? */
const enMaterial = (pt: P, c: P[][]) => {
  const ext = exteriores(c)
  return ext.some((e) => dentroP(pt, e)) && !c.filter((h) => !ext.includes(h)).some((h) => dentroP(pt, h))
}

/** Copito de 6 brazos (sólido) de radio r. */
function copito(cx: number, cy: number, r: number, w: number): P[][] {
  const out: P[][] = []
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const brazo = (l: number, b: number, ang: number): P[] => {
      const ux = Math.cos(ang), uy = Math.sin(ang)
      return [[cx + b * ux - (w / 2) * uy, cy + b * uy + (w / 2) * ux], [cx + (b + l) * ux - (w / 2) * uy, cy + (b + l) * uy + (w / 2) * ux], [cx + (b + l) * ux + (w / 2) * uy, cy + (b + l) * uy - (w / 2) * ux], [cx + b * ux + (w / 2) * uy, cy + b * uy - (w / 2) * ux]]
    }
    out.push(brazo(r, 0, a))
    // ramitas en V a 60 % del brazo
    const bx = cx + 0.55 * r * Math.cos(a), by = cy + 0.55 * r * Math.sin(a)
    for (const s of [-1, 1]) {
      const ang = a + (s * Math.PI) / 4
      const ux = Math.cos(ang), uy = Math.sin(ang), l = r * 0.4
      out.push([[bx - (w / 2) * uy, by + (w / 2) * ux], [bx + l * ux - (w / 2) * uy, by + l * uy + (w / 2) * ux], [bx + l * ux + (w / 2) * uy, by + l * uy - (w / 2) * ux], [bx + (w / 2) * uy, by - (w / 2) * ux]])
    }
  }
  return unirC([...out.map(ccw), circ(cx, cy, w * 1.1, 16)])
}
/** Hoja (de acebo simplificada) desde (x, y) hacia el ángulo a, de largo L. */
const hoja = (x: number, y: number, a: number, L: number): P[] =>
  ccw(girar([[0, 0], [L * 0.25, L * 0.16], [L * 0.5, L * 0.22], [L * 0.75, L * 0.16], [L, 0], [L * 0.75, -L * 0.16], [L * 0.5, -L * 0.22], [L * 0.25, -L * 0.16]], a).map(([u, v]) => [u + x, v + y] as P))

/** El marco: contorno de afuera y de adentro (el hueco donde va el nombre), en mm. */
function marco(m: MarcoCalado, D: number, w: number): { fuera: P[]; dentro: P[][]; arriba: number; yNombre: number } {
  const R = D / 2
  let fuera: P[]
  if (m === "huella") {
    // cojinete grande (aquí va el nombre) y cuatro dedos llenos arriba
    // los dedos se enciman con el cojinete para que todo sea una pieza
    const cojin = ccw(Array.from({ length: 120 }, (_, i) => { const t = (i / 120) * 2 * Math.PI; const rx = R * 0.94, ry = R * 0.62; return [rx * Math.cos(t), -R * 0.28 + ry * Math.sin(t)] as P }))
    const dedos = [[-0.66, 0.3, 0.19], [-0.24, 0.47, 0.2], [0.24, 0.47, 0.2], [0.66, 0.3, 0.19]].map(([x, y, r]) => circ(x * R, y * R, r * R, 40))
    const todo = unirC([cojin, ...dedos])
    const area = (p: P[]) => Math.abs(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0))
    const fueraH = exteriores(todo).reduce((a, b) => (area(b) > area(a) ? b : a))
    let arriba = -Infinity
    for (const [, y] of fueraH) arriba = Math.max(arriba, y)
    return { fuera: fueraH, dentro: desplazarC([cojin], -w), arriba, yNombre: -R * 0.28 }
  }
  if (m === "corazon") {
    const lado = [...bez([0, R * 0.62], [R * 0.25, R * 1.08], [R * 1.08, R * 0.95], [R * 0.98, R * 0.25]), ...bez([R * 0.98, R * 0.25], [R * 0.9, -R * 0.25], [R * 0.4, -R * 0.6], [0, -R]).slice(1)]
    fuera = ccw([...lado, ...[...lado].reverse().slice(1, -1).map(([x, y]) => [-x, y] as P)])
  } else if (m === "gota") {
    const lado = [...bez([0, R * 1.08], [R * 0.25, R * 0.95], [R, R * 0.35], [R, -R * 0.05]), ...bez([R, -R * 0.05], [R, -R * 0.6], [R * 0.55, -R], [0, -R]).slice(1)]
    fuera = ccw([...lado, ...[...lado].reverse().slice(1, -1).map(([x, y]) => [-x, y] as P)])
  } else if (m === "copo") {
    // seis picos redondeados alrededor del aro
    fuera = ccw(Array.from({ length: 240 }, (_, i) => { const t = (i / 240) * 2 * Math.PI; const r = R * (0.9 + 0.1 * Math.pow(Math.abs(Math.cos(3 * (t - Math.PI / 2))), 6)); return [r * Math.cos(t), r * Math.sin(t)] as P }))
  } else if (m === "corona") {
    fuera = ccw(Array.from({ length: 240 }, (_, i) => { const t = (i / 240) * 2 * Math.PI; const r = R - (R * 0.045) * (1 - Math.abs(Math.sin(9 * t))); return [r * Math.cos(t), r * Math.sin(t)] as P }))
  } else fuera = circ(0, 0, R, 128)
  const dentro = desplazarC([fuera], -(m === "corona" ? w * 1.6 : w))
  let arriba = -Infinity
  for (const [, y] of fuera) arriba = Math.max(arriba, y)
  return { fuera, dentro, arriba, yNombre: m === "corazon" ? R * 0.12 : -R * 0.03 }
}

/** Una pieza calada para un nombre (sin colocar). */
export function hacerCalado(fuente: Fuente, nombre: string, o: OpcionesCalado): PiezaAdorno {
  const D = o.ancho, R = D / 2
  const w = Math.max(2.2, o.puente, D * 0.045) // grueso del marco
  const mk = marco(o.marco, D, w)
  let pieza = restarC([mk.fuera], mk.dentro)
  // punto sobre el marco (a medio grueso) en la dirección `a`, sea cual sea la forma
  const enMarco = (a: number): P => {
    const ux = Math.cos(a), uy = Math.sin(a)
    let t = 0
    for (let i = 0; i < mk.fuera.length; i++) {
      const [ax, ay] = mk.fuera[i], [bx, by] = mk.fuera[(i + 1) % mk.fuera.length]
      const ex = bx - ax, ey = by - ay, den = ux * ey - uy * ex
      if (Math.abs(den) < 1e-12) continue
      const tt = (ax * ey - ay * ex) / den, u = (ax * uy - ay * ux) / den
      if (u >= 0 && u <= 1 && tt > t) t = tt
    }
    return [ux * (t - w / 2), uy * (t - w / 2)]
  }
  // la corona lleva hojitas por dentro del aro
  if (o.marco === "corona") for (let i = 0; i < 18; i++) {
    const t = (i / 18) * 2 * Math.PI
    pieza = unirC([...pieza, hoja((R - w * 1.2) * Math.cos(t), (R - w * 1.2) * Math.sin(t), t + Math.PI / 2 + 0.5, D * 0.07)])
  }
  // nombre: tan ancho como el hueco y entrando en el marco por los dos lados, centrado un poco abajo.
  // Las letras se engrosan (los trazos delgados de la cursiva se quiebran en MDF) y se apoyan en un
  // riel que corre bajo el nombre y está pegado al marco: ninguna letra queda colgando de una punta.
  const engrosa = Math.max(0.5, o.puente * 0.4)
  // el ancho del hueco a la altura del nombre (no el más ancho: en el corazón y la huella cambia)
  const yN = mk.yNombre
  const anchoHueco = (() => {
    let x0 = Infinity, x1 = -Infinity
    for (const p of exteriores(mk.dentro)) for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
      if ((ay - yN) * (by - yN) <= 0 && ay !== by) { const x = ax + ((yN - ay) / (by - ay)) * (bx - ax); x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
    }
    return x1 > x0 ? x1 - x0 : R
  })()
  const altoN = Math.min(R * 0.36, (cajaC(exteriores(mk.dentro)).y1 - cajaC(exteriores(mk.dentro)).y0) * 0.36)
  const caja = { x0: -anchoHueco / 2 - w * 0.6 + engrosa, x1: anchoHueco / 2 + w * 0.6 - engrosa, y0: yN - altoN, y1: yN + altoN }
  const txt = textoEnCaja(fuente, nombre, caja)
  const crudas = unirC(txt.pts.map(ccw))
  // renglón base: la mediana del pie de las letras grandes (sin contar colas como la de la p o la j)
  const areaAbs = (p: P[]) => Math.abs(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2)
  const extL = exteriores(crudas)
  const mayorL = Math.max(0, ...extL.map(areaAbs))
  const pies = extL.filter((e) => areaAbs(e) > mayorL * 0.12).map((e) => cajaC([e]).y0).sort((a, b) => a - b)
  const ct = cajaC(crudas)
  const base = pies.length ? pies[Math.floor(pies.length / 2)] : ct.y0
  const hb = Math.max(o.puente * 1.2, w * 0.8)
  const barras: P[][] = [rect(caja.x0 - 2 * w, base - hb * 0.65, caja.x1 + 2 * w, base + hb * 0.35)]
  let letras = desplazarC(crudas, engrosa)
  // las barras no deben salirse del marco: se recortan a la silueta de afuera
  letras = unirC([...letras, ...barras])
  pieza = unirC([...pieza, ...restarC(letras, restarC([circ(0, 0, D, 8)], [mk.fuera]))])
  // adornos pegados al marco
  const ad: P[][] = []
  const yArribaCentro = enMarco(Math.PI / 2)[1] + w / 2
  if (o.adorno === "copos") {
    for (const a of [Math.PI * 0.72, Math.PI * 1.72]) { const [x, y] = enMarco(a); ad.push(...copito(x, y, D * 0.13, Math.max(o.puente, 2))) }
  } else if (o.adorno === "estrellas") {
    for (const [a, r] of [[Math.PI * 0.25, 0.11], [Math.PI * 0.75, 0.08], [Math.PI * 1.3, 0.07]] as [number, number][]) { const [x, y] = enMarco(a); ad.push(estrella(x, y, D * r, D * r * 0.45, 5)) }
  } else if (o.adorno === "hojas") {
    const yb = enMarco(-Math.PI / 2)[1]
    for (const [a, L] of [[Math.PI * 0.82, 0.24], [Math.PI * 0.18, 0.24], [Math.PI * 0.62, 0.17], [Math.PI * 0.38, 0.17]] as [number, number][]) ad.push(hoja(0, yb, a, D * L))
    for (const dx of [-0.045, 0.045, 0]) ad.push(circ(dx * D, yb + (dx ? 0.02 : 0.065) * D, D * 0.035, 20))
  } else if (o.adorno === "mono") {
    const yt = yArribaCentro - w / 2
    for (const s of [-1, 1]) {
      const lazo = restarC([circ(s * D * 0.11, yt + D * 0.03, D * 0.085, 40)], [circ(s * D * 0.11, yt + D * 0.03, D * 0.085 - Math.max(o.puente, 2.2), 32)])
      ad.push(...lazo)
      ad.push(ccw([[0, yt], [s * D * 0.05, yt - D * 0.16], [s * D * 0.1, yt - D * 0.14], [s * D * 0.02, yt]]))
    }
    ad.push(circ(0, yt + D * 0.01, D * 0.035, 24))
  }
  if (ad.length) pieza = unirC([...pieza, ...ad])
  // argolla: aro con hueco de 4 mm arriba (con su cuello)
  // la argolla va arriba al centro, sobre el marco (en el corazón, en el pico de en medio) o sobre el moño
  const top = o.adorno === "mono" ? yArribaCentro + D * 0.03 + D * 0.085 : yArribaCentro
  const pared = Math.max(2, o.puente), ra = 2 + pared, cy = top + 2 + pared * 0.4 - (o.adorno === "mono" ? D * 0.03 : 0)
  pieza = restarC(unirC([...pieza, circ(0, cy, ra, 40), rect(-ra * 0.75, cy - ra - Math.max(4, 2 * o.puente), ra * 0.75, cy)]), [circ(0, cy, 2, 24)])
  // lo que quedó suelto (puntos, acentos): puente hacia abajo hasta tocar material
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const ext = exteriores(pieza)
    if (ext.length <= 1) break
    const area = (p: P[]) => Math.abs(p.reduce((a, [x, y], i) => a + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2)
    const mayor = ext.reduce((a, b) => (area(b) > area(a) ? b : a))
    const puentes: P[][] = []
    for (const isla of ext.filter((e) => e !== mayor)) {
      const c = cajaC([isla]), x = (c.x0 + c.x1) / 2
      let y = c.y0
      const resto = pieza.filter((p) => p !== isla)
      while (y > -D && !enMaterial([x, y], resto)) y -= 0.3
      const bw = Math.max(2, o.puente)
      puentes.push(rect(x - bw / 2, y - 0.3, x + bw / 2, c.y0 + (c.y1 - c.y0) * 0.4))
    }
    pieza = unirC([...pieza, ...puentes])
  }
  return { apellido: nombre, corte: pieza, grabado: [], altoLetra: txt.alto + 2 * engrosa }
}
