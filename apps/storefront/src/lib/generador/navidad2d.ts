// Navidad para corte láser y router (2D Studio › Navidad, 29 nov 2026):
//  - copo de nieve generativo: cada semilla da un copo distinto, de una pieza;
//  - esfera de discos encastrados: dos discos con ranura que se cruzan en volumen;
//  - árbol de encastre: dos siluetas de pino que se cruzan y se paran solas.
//
// Con láser las ranuras se dibujan a lo que mide el material menos el kerf más la
// holgura: el láser se come el kerf al cortar, así la ranura queda del grueso del
// material más la holgura. Con fresa no se resta el kerf (el CAM compensa la fresa)
// y las esquinas de adentro llevan "hueso" (dog-bone) para que la otra pieza entre
// hasta el fondo.
//
// Todo en mm con Y hacia arriba. Cada pieza es un solo contorno exterior (más sus
// huecos): nada suelto y con puentes de material de al menos `puente` mm.
import ClipperLib from "clipper-lib"

import { type P, type Trazo, dibujo, trazo } from "./geo2d"
import type { Dibujo } from "./vectores"

const ESC = 1000
type C = { X: number; Y: number }[]
const aC = (p: P[]): { X: number; Y: number }[] => p.map(([x, y]) => ({ X: Math.round(x * ESC), Y: Math.round(y * ESC) }))
const deC = (p: C): P[] => p.map((q) => [q.X / ESC, q.Y / ESC] as P)

function operar(tipo: number, a: P[][], b: P[][] = []): P[][] {
  const cl = new ClipperLib.Clipper()
  cl.AddPaths(a.map(aC), ClipperLib.PolyType.ptSubject, true)
  if (b.length) cl.AddPaths(b.map(aC), ClipperLib.PolyType.ptClip, true)
  const sol: C[] = []
  cl.Execute(tipo, sol, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero)
  return sol.filter((p) => p.length >= 3).map(deC)
}
export const unirC = (a: P[][]) => operar(ClipperLib.ClipType.ctUnion, a)
export const restarC = (a: P[][], b: P[][]) => (b.length ? operar(ClipperLib.ClipType.ctDifference, a, b) : a)

/** Agranda (o achica, con d < 0) los contornos d mm, con esquinas redondas. */
export function desplazarC(a: P[][], d: number): P[][] {
  const o = new ClipperLib.ClipperOffset(2, 0.02 * ESC)
  o.AddPaths(a.map(aC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon)
  const sol: C[] = []
  o.Execute(sol, d * ESC)
  return sol.filter((p) => p.length >= 3).map(deC)
}

/** Líneas abiertas engrosadas a `ancho` mm con puntas redondas, ya unidas. */
function engrosar(lineas: P[][], ancho: number): P[][] {
  const o = new ClipperLib.ClipperOffset(2, 0.02 * ESC)
  o.AddPaths(lineas.filter((l) => l.length >= 2).map(aC), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etOpenRound)
  const sol: C[] = []
  o.Execute(sol, (ancho / 2) * ESC)
  return unirC(sol.filter((p) => p.length >= 3).map(deC))
}

const area = (p: P[]) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2
/** Contornos exteriores (área positiva) de un resultado de clipper. */
export const exteriores = (c: P[][]) => c.filter((p) => area(p) > 0)

const circulo = (cx: number, cy: number, r: number, m = 40): P[] =>
  Array.from({ length: m }, (_, i) => [cx + r * Math.cos((i / m) * 2 * Math.PI), cy + r * Math.sin((i / m) * 2 * Math.PI)] as P)
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const estrella = (cx: number, cy: number, R: number, Ri: number, n: number, giro = Math.PI / 2): P[] =>
  Array.from({ length: 2 * n }, (_, i) => {
    const t = giro + (i * Math.PI) / n
    const r = i % 2 ? Ri : R
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)] as P
  })
const girarP = (p: P[], a: number): P[] => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as P)
const moverP = (c: P[][], dx: number, dy: number): P[][] => c.map((p) => p.map(([x, y]) => [x + dx, y + dy] as P))

/** Azar repetible (la misma semilla da el mismo copo). */
function azar(semilla: number) {
  let s = (Math.floor(semilla) * 2654435761) >>> 0 || 1
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223) >>> 0) / 4294967296)
}

/** Argolla para colgar: aro con hueco de `d` mm centrado en (cx, cy). */
const argolla = (cx: number, cy: number, d: number, pared: number) => ({ aro: circulo(cx, cy, d / 2 + pared), hueco: circulo(cx, cy, d / 2, 24).reverse() })

export type Herramienta2D = { tipo: "laser" } | { tipo: "fresa"; diametro: number }

/** Ranura recta de ancho `s` de y0 a y1 (x centrado en cx); con fresa, hueso en las dos esquinas del fondo (y = fondo). */
function ranura(cx: number, s: number, y0: number, y1: number, fondo: number, h: Herramienta2D): P[][] {
  const r = [rect(cx - s / 2, Math.min(y0, y1), cx + s / 2, Math.max(y0, y1))]
  if (h.tipo !== "fresa" || !(h.diametro > 0)) return r
  const rr = h.diametro / 2
  const haciaDentro = Math.sign((y0 + y1) / 2 - fondo) // del fondo hacia la boca de la ranura
  const u = rr / Math.SQRT2
  return unirC([...r, circulo(cx - s / 2 + u, fondo + haciaDentro * u, rr, 24), circulo(cx + s / 2 - u, fondo + haciaDentro * u, rr, 24)])
}

export type Pieza2D = { nombre: string; contornos: P[][] }
export type Resultado2D = { piezas: Pieza2D[]; dibujo: Dibujo; ancho: number; alto: number; avisos: string[]; errores: string[] }

function armar(piezas: Pieza2D[], avisos: string[], sep = 8): Resultado2D {
  const trazos: Trazo[] = []
  let x = 0, alto = 0
  const colocadas: Pieza2D[] = []
  for (const p of piezas) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const c of p.contornos) for (const [a, b] of c) (x0 = Math.min(x0, a)), (y0 = Math.min(y0, b)), (x1 = Math.max(x1, a)), (y1 = Math.max(y1, b))
    const movida = moverP(p.contornos, x - x0, -y0)
    colocadas.push({ nombre: p.nombre, contornos: movida })
    for (const c of movida) trazos.push(trazo(c, true, "corte"))
    x += x1 - x0 + sep
    alto = Math.max(alto, y1 - y0)
  }
  return { piezas: colocadas, dibujo: dibujo(trazos, []), ancho: Math.max(0, x - sep), alto, avisos, errores: [] }
}
const fallo = (e: string): Resultado2D => ({ piezas: [], dibujo: dibujo([]), ancho: 0, alto: 0, avisos: [], errores: [e] })

// ── Copo de nieve ────────────────────────────────────────────────────────────
export type OpcionesCopo = { diametro: number; trazo: number; ramas: number; semilla: number; argolla: boolean }
export const COPO_INICIO: OpcionesCopo = { diametro: 90, trazo: 3, ramas: 3, semilla: 7, argolla: true }

/** Un copo de 6 brazos: un brazo al azar (con la semilla) espejeado y girado 6 veces. */
export function hacerCopo(o: OpcionesCopo): Resultado2D {
  const D = o.diametro, w = o.trazo
  if (!(D >= 40 && D <= 400)) return fallo("El diámetro va de 40 a 400 mm.")
  if (!(w >= 1.5 && w <= Math.floor(D / 12))) return fallo(`El grueso del trazo va de 1.5 a ${Math.floor(D / 12)} mm para este tamaño.`)
  const R = D / 2 - w / 2
  const rnd = azar(o.semilla)
  const medio: P[][] = [[[0, 0], [R, 0]]] // medio brazo, sobre el eje X, de 0° a 30°
  const n = Math.max(1, Math.min(6, Math.round(o.ramas)))
  const tope = (26 * Math.PI) / 180 // las ramas no pasan de 26°: no tocan las del brazo vecino
  for (let k = 0; k < n; k++) {
    const s = R * (0.25 + (0.65 * (k + rnd() * 0.8)) / n)
    const a = ((35 + rnd() * 30) * Math.PI) / 180
    // el largo que cabe sin pasar del tope
    const maxL = (s * Math.sin(tope)) / Math.sin(Math.PI - a - tope)
    const L = Math.min(maxL, (R - s) * (0.5 + rnd() * 0.6), R * 0.45)
    if (L < w * 1.5) continue
    const fin: P = [s + L * Math.cos(a), L * Math.sin(a)]
    medio.push([[s, 0], fin])
    // ramita en la rama
    if (rnd() < 0.6 && L > 4 * w) {
      const t = 0.45 + rnd() * 0.3, b = a - (30 + rnd() * 20) * (Math.PI / 180)
      const base: P = [s + L * t * Math.cos(a), L * t * Math.sin(a)]
      const l2 = L * (0.25 + rnd() * 0.25)
      const p2: P = [base[0] + l2 * Math.cos(b), base[1] + l2 * Math.sin(b)]
      if (Math.atan2(p2[1], p2[0]) < tope && p2[1] > 0) medio.push([base, p2])
    }
  }
  // punta del brazo: rombo o pequeña cruz
  if (rnd() < 0.5) medio.push([[R * 0.82, 0], [R * 0.9, R * 0.06]])
  const brazo = [...medio, ...medio.map((l) => l.map(([x, y]) => [x, -y] as P))]
  const lineas: P[][] = []
  for (let i = 0; i < 6; i++) for (const l of brazo) lineas.push(girarP(l, Math.PI / 2 + (i * Math.PI) / 3))
  // donde una rama casi toca el brazo quedan huequitos que el láser no corta limpio: se rellenan
  const minHueco = Math.max(6, 2.5 * w * w)
  let copo = engrosar(lineas, w).filter((c) => area(c) > 0 || -area(c) > minHueco)
  // centro: hexágono lleno con hueco hexagonal si cabe
  const rc = Math.max(w * 1.6, R * 0.14)
  copo = unirC([...copo, estrella(0, 0, rc, rc * Math.cos(Math.PI / 6), 6, Math.PI / 2)])
  // el hueco del centro deja al menos el trazo junto a cada vértice del hexágono
  const rh = rc - w / Math.cos(Math.PI / 6)
  if (rh > w * 1.2) copo = restarC(copo, [estrella(0, 0, rh, rh * 0.6, 6, Math.PI / 2)])
  const avisos: string[] = []
  if (o.argolla) {
    const d = 4, pared = Math.max(2, w)
    const a = argolla(0, R + w / 2 + d / 2 + pared * 0.6, d, pared)
    copo = restarC(unirC([...copo, a.aro]), [a.hueco])
  }
  if (w < 2.5) avisos.push("Con trazo de menos de 2.5 mm el copo es frágil en MDF: úsalo en acrílico o sube el trazo.")
  return armar([{ nombre: "Copo", contornos: copo }], avisos)
}

// ── Esfera de discos encastrados ─────────────────────────────────────────────
export type PatronDisco = "copos" | "estrellas" | "circulos" | "liso"
export const PATRONES_DISCO: { id: PatronDisco; nombre: string }[] = [
  { id: "copos", nombre: "Copos" },
  { id: "estrellas", nombre: "Estrellas" },
  { id: "circulos", nombre: "Círculos" },
  { id: "liso", nombre: "Liso" },
]
export type OpcionesDiscos = { diametro: number; espesor: number; kerf: number; holgura: number; patron: PatronDisco; puente: number; herramienta: Herramienta2D }
export const DISCOS_INICIO: OpcionesDiscos = { diametro: 90, espesor: 3, kerf: 0.15, holgura: 0.1, patron: "copos", puente: 3, herramienta: { tipo: "laser" } }

/** Ancho al que se dibuja la ranura: el grueso del material menos el kerf más la holgura.
 *  Con fresa el kerf no se resta: el CAM compensa el radio de la fresa y corta lo dibujado. */
export const anchoRanura = (espesor: number, kerf: number, holgura: number, h: Herramienta2D = { tipo: "laser" }) =>
  Math.max(0.5, espesor - (h.tipo === "laser" ? kerf : 0) + holgura)

function validarEncastre(espesor: number, kerf: number, holgura: number, h: Herramienta2D): string | null {
  if (!(espesor >= 1 && espesor <= 25)) return "El espesor del material va de 1 a 25 mm."
  if (h.tipo === "laser" && !(kerf >= 0 && kerf <= 1)) return "El kerf va de 0 a 1 mm (mídelo con la prueba de kerf)."
  if (!(holgura >= -0.3 && holgura <= 1)) return "La holgura va de −0.3 a 1 mm."
  if (h.tipo === "fresa" && !(h.diametro > 0 && h.diametro <= anchoRanura(espesor, kerf, holgura, h))) return "La fresa debe ser más delgada que la ranura (el espesor del material)."
  return null
}

export function hacerDiscos(o: OpcionesDiscos): Resultado2D {
  const D = o.diametro, R = D / 2, p = o.puente
  if (!(D >= 50 && D <= 400)) return fallo("El diámetro va de 50 a 400 mm.")
  const e = validarEncastre(o.espesor, o.kerf, o.holgura, o.herramienta)
  if (e) return fallo(e)
  if (!(p >= 1.5 && p <= 10)) return fallo("El puente entre huecos va de 1.5 a 10 mm.")
  const s = anchoRanura(o.espesor, o.kerf, o.holgura, o.herramienta)
  // calado: una o dos coronas de figuras, lejos del aro, del centro y de la línea de la otra pieza
  const huecos: P[][] = []
  if (o.patron !== "liso") {
    const libreX = s / 2 + p
    const coronas = R > 32 ? [0.4, 0.72] : [0.6]
    for (const f of coronas) {
      const rc = R * f
      const h = Math.min(R * (coronas.length > 1 ? 0.12 : 0.2), R - rc - p - 1, (rc - s / 2 - p) * 0.5)
      if (h < 3) continue
      const n = Math.max(4, Math.floor((2 * Math.PI * rc) / (2 * h + p)))
      for (let i = 0; i < n; i++) {
        const t = (i / n) * 2 * Math.PI + Math.PI / n
        const cx = rc * Math.cos(t), cy = rc * Math.sin(t)
        if (Math.abs(cx) < libreX + h) continue
        const fig = o.patron === "copos" ? estrella(cx, cy, h, h * 0.42, 6, t) : o.patron === "estrellas" ? estrella(cx, cy, h, h * 0.45, 5, Math.PI / 2) : circulo(cx, cy, h * 0.8, 28)
        huecos.push(fig)
      }
    }
  }
  const disco = circulo(0, 0, R, 160)
  // A: ranura de arriba al centro. B: ranura de abajo al centro, con argolla arriba
  const ranA = ranura(0, s, 0, R + 1, 0, o.herramienta)
  const ranB = ranura(0, s, -R - 1, 0, 0, o.herramienta)
  const A = restarC([disco], [...ranA, ...huecos])
  const pared = Math.max(2.4, p), d = 4
  const arg = argolla(0, R + d / 2 + pared * 0.5, d, pared)
  const B = restarC(unirC([disco, arg.aro]), [...ranB, ...huecos, arg.hueco])
  const avisos: string[] = []
  if (o.herramienta.tipo === "laser" && o.kerf === 0) avisos.push("Con kerf 0 la ranura sale del grueso exacto del material: corta primero la prueba de kerf.")
  if (exteriores(A).length !== 1 || exteriores(B).length !== 1) return fallo("El material es muy grueso para un disco de este tamaño: agranda el disco o usa material más delgado.")
  return armar([{ nombre: "Disco A (ranura arriba)", contornos: A }, { nombre: "Disco B (ranura abajo, con argolla)", contornos: B }], avisos)
}

// ── Árbol de encastre ────────────────────────────────────────────────────────
export type OpcionesArbol = { alto: number; ancho: number; niveles: number; espesor: number; kerf: number; holgura: number; adornos: boolean; puente: number; herramienta: Herramienta2D }
export const ARBOL_INICIO: OpcionesArbol = { alto: 200, ancho: 140, niveles: 4, espesor: 3, kerf: 0.15, holgura: 0.1, adornos: true, puente: 3, herramienta: { tipo: "laser" } }

/** Silueta del pino: niveles de triángulo encimados, tronco y pie. Base en y = 0. */
function siluetaPino(H: number, W: number, n: number, tronco: number) {
  const yCopa = H * 0.14 // donde empieza la copa
  const hCopa = H - yCopa
  const th = (hCopa / (n * 0.62 + 0.38)) // alto de cada nivel (se enciman 38 %)
  const niveles: P[][] = []
  for (let i = 0; i < n; i++) {
    const y0 = yCopa + i * th * 0.62
    const wi = W * (1 - (i / n) * 0.72)
    const top = i === n - 1 ? H : y0 + th
    niveles.push([[-wi / 2, y0], [wi / 2, y0], [0, top]])
  }
  const pie = rect(-W * 0.26, 0, W * 0.26, Math.max(5, H * 0.03))
  const tr = rect(-tronco / 2, 0, tronco / 2, yCopa + th * 0.2)
  return { contorno: unirC([...niveles, pie, tr]), yCopa, th }
}

/** Ancho de la silueta a la altura y (para saber dónde la ranura dejaría tiras delgadas). */
function anchoA(c: P[][], y: number) {
  let x0 = Infinity, x1 = -Infinity
  for (const p of c)
    for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length]
      if ((ay - y) * (by - y) <= 0 && ay !== by) {
        const x = ax + ((y - ay) / (by - ay)) * (bx - ax)
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
      }
    }
  return x1 > x0 ? x1 - x0 : 0
}

export function hacerArbol(o: OpcionesArbol): Resultado2D {
  const H = o.alto, W = o.ancho, p = o.puente
  if (!(H >= 80 && H <= 1800)) return fallo("El alto va de 80 a 1800 mm.")
  if (!(W >= H * 0.35 && W <= H * 1.1)) return fallo("El ancho debe ir de 35 % a 110 % del alto.")
  const e = validarEncastre(o.espesor, o.kerf, o.holgura, o.herramienta)
  if (e) return fallo(e)
  if (!(p >= 1.5 && p <= 20)) return fallo("El puente va de 1.5 a 20 mm.")
  const n = Math.max(2, Math.min(6, Math.round(o.niveles)))
  const s = anchoRanura(o.espesor, o.kerf, o.holgura, o.herramienta)
  const tronco = Math.max(W * 0.16, s + 2 * Math.max(p, 4))
  const { contorno, yCopa, th } = siluetaPino(H, W, n, tronco)
  const yMedio = H / 2
  // A lleva la ranura de arriba hacia la mitad; arriba de donde la silueta ya es angosta
  // (dejaría tiras de menos de `puente` a cada lado) se recorta: la punta la pone B
  let yCorte = H
  for (let y = yMedio; y < H; y += 0.5) if (anchoA(contorno, y) < s + 2 * Math.max(p, 3)) { yCorte = y; break }
  const ranA = ranura(0, s, yMedio, H + 1, yMedio, o.herramienta)
  let A = restarC(contorno, [...ranA, rect(-W, yCorte, W, H + 50)])
  const ranB = ranura(0, s, -1, yMedio, yMedio, o.herramienta)
  // B: la estrella de la punta
  const rE = Math.max(8, W * 0.09)
  const tallo = rect(-Math.max(p, rE * 0.18), H - rE * 0.8, Math.max(p, rE * 0.18), H + rE * 0.3)
  let B = restarC(unirC([...contorno, tallo, estrella(0, H + rE * 0.3, rE, rE * 0.45, 5)]), ranB)
  const avisos: string[] = []
  if (o.adornos) {
    // esferas caladas: dentro de la copa, a `puente` del borde y lejos de la ranura
    const r = Math.max(2.5, W * 0.035)
    const zona = desplazarC(contorno, -(p + r))
    const huecos: P[][] = []
    const rnd = azar(H * 7 + W)
    for (let i = 0; i < n; i++) {
      const y = yCopa + i * th * 0.62 + th * 0.32
      const anchoNivel = anchoA(contorno, y)
      for (const lado of [-1, 1]) {
        const x = lado * (s / 2 + p + r + (anchoNivel / 2 - s / 2 - 2 * p - 2 * r) * (0.35 + rnd() * 0.5))
        const dentro = zona.some((poly) => dentroDe([x, y], poly)) && Math.abs(x) > s / 2 + p + r
        if (dentro && huecos.every((h) => Math.hypot(h[0][0] - r - x, h[0][1] - y) > 2 * r + p)) huecos.push(circulo(x, y, r, 24))
      }
    }
    if (huecos.length) {
      A = restarC(A, huecos.filter((h) => h[0][1] < yCorte - r - p))
      B = restarC(B, huecos)
    }
  }
  if (W / H > 0.85) avisos.push("Muy ancho para su alto: las puntas de los niveles quedan largas; revisa que no se doblen.")
  // con material grueso en un pino chico la ranura corta los niveles: mejor avisar que entregar pedazos
  if (exteriores(A).length !== 1 || exteriores(B).length !== 1) return fallo("El material es muy grueso para un pino de este tamaño: agranda el pino o usa material más delgado.")
  return armar([{ nombre: "Pino A (ranura arriba)", contornos: A }, { nombre: "Pino B (ranura abajo, con estrella)", contornos: B }], avisos, 10)
}

function dentroDe([x, y]: P, pol: P[]) {
  let d = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d
  }
  return d
}

/** Las dos piezas de un encastre armadas en 3D (A en el plano XZ, B en el YZ), centradas. */
export function armado3D(r: Resultado2D, espesor: number, extruir: (c: P[][], alto: number, z0: number) => number[]): number[] {
  if (r.piezas.length !== 2) return []
  const out: number[] = []
  r.piezas.forEach((pz, i) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity
    for (const c of pz.contornos) for (const [x, y] of c) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y))
    const cx = (x0 + x1) / 2
    const t = extruir(moverP(pz.contornos, -cx, -y0), espesor, -espesor / 2)
    for (let k = 0; k < t.length; k += 3) {
      const [x, y, z] = [t[k], t[k + 1], t[k + 2]]
      // A: (x, y, z) → (x, −z, y); B: girada 90° → (z, x, y). Las dos son giros: el sentido de las caras se conserva.
      if (i === 0) out.push(x, -z, y)
      else out.push(z, x, y)
    }
  })
  return out
}
