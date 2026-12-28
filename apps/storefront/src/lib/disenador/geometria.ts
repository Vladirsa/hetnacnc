// Diseñador de vectores del CAM Studio: el modelo y la geometría (sin pantalla).
//
// Todo en milímetros con Y hacia arriba (como en CAD y en el CAM 2D).
// Una forma es una ruta de nodos; cada nodo puede llevar dos manijas de curva
// Bézier ("a" la que entra y "b" la que sale, en coordenadas absolutas). Sin
// manijas el tramo es recto. Rectángulos, círculos, estrellas y texto se guardan
// también como rutas, así todo se edita igual.
//
// Las operaciones de soldar, restar, intersectar y offset trabajan con la forma
// aplanada (tramos rectos de 0.02 mm de error, lo mismo que usa el CAM).
import ClipperLib from "clipper-lib"

import type { Dibujo, Trazo } from "@/lib/generador/vectores"
import { type RelieveDoc, relieveValido } from "@/lib/relieve/documento"

export type P = [number, number]
export type Nodo = { p: P; a?: P; b?: P }
/** Datos de un texto para poder volver a editarlo (todas las formas del grupo de letras los llevan). */
export type TextoMeta = { contenido: string; alto: number; fuente: string; espaciado: number; interlineado: number; alineacion: "izquierda" | "centro" | "derecha" }
/** inst: la forma es parte de una copia enlazada del bloque `b` (cada copia es un grupo). */
/**
 * Grosor del trazo: la forma se sigue editando como una línea, pero se ve (y se maquina) con este ancho.
 * pts: ancho en mm a lo largo del recorrido (t de 0 a 1, por longitud). Con 2 puntos iguales el grosor es uniforme.
 */
export type Grosor = { pts: { t: number; w: number }[]; remate: "redondo" | "plano" | "cuadrado"; esquina: "redonda" | "recta" | "bisel" }
export type Forma = { id: string; nodos: Nodo[]; cerrada: boolean; capa: string; grupo?: string; texto?: TextoMeta; inst?: { b: string }; grosor?: Grosor; relleno?: string; degradado?: { c2: string; angulo: number } }
/** operacion: qué hace el CAM con esta capa (si falta, la operación es el id de la capa: corte, cajeado...). bloqueada: no se puede elegir ni editar. */
export type Operacion = "corte" | "cajeado" | "grabado" | "barrenos" | "semitono" | "foto" | "guia"
export type Capa = { id: string; nombre: string; color: string; visible: boolean; maquinar: boolean; bloqueada?: boolean; operacion?: Operacion }
export const operacionDe = (c: Capa): string => c.operacion ?? c.id
export type Hoja = { ancho: number; alto: number; espesor: number }
/** Cota: medida visible entre dos puntos. d = separación de la línea de cota (mm; positivo a la izquierda de a→b). No se maquina. */
/** Cotas especiales: radio (a = centro, b = punto del borde), diámetro (igual) y ángulo (v = vértice, a y b = un punto de cada lado, d = radio del arco). */
export type TipoCota = "radio" | "diametro" | "angulo" | "horizontal" | "vertical"
/** par: nombre del parámetro que manda sobre la longitud de esta cota (ver parametros.ts). */
export type Cota = { id: string; a: P; b: P; d: number; ra?: Ancla; rb?: Ancla; tipo?: TipoCota; v?: P; par?: string; rf?: string }
/** Punto al que se pega un extremo de la cota: un nodo de una forma, o una esquina de la caja de varias formas. Así la cota sigue a la pieza. */
export type Ancla = { f: string; n: number } | { c: string[]; x: 0 | 1; y: 0 | 1 }
const esAncla = (a: unknown): a is Ancla => {
  const o = a as Record<string, unknown> | null
  if (!o || typeof o !== "object") return false
  if (typeof o.f === "string") return Number.isInteger(o.n)
  return Array.isArray(o.c) && o.c.every((x) => typeof x === "string") && (o.x === 0 || o.x === 1) && (o.y === 0 || o.y === 1)
}
export const limpiarCota = (c: Cota): Cota => {
  const { ra, rb, tipo, v, par, rf, ...base } = c
  const pto = Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number" && Number.isFinite(x))
  return {
    ...base,
    ...(esAncla(ra) ? { ra } : {}),
    ...(esAncla(rb) ? { rb } : {}),
    ...(tipo === "radio" || tipo === "diametro" || tipo === "angulo" || tipo === "horizontal" || tipo === "vertical" ? { tipo } : {}),
    ...(pto ? { v: [v![0], v![1]] as P } : {}),
    ...(typeof rf === "string" && rf && (tipo === "radio" || tipo === "diametro") ? { rf } : {}),
    ...(typeof par === "string" && par.trim() ? { par: par.trim().slice(0, 30) } : {}),
  }
}
/** Guía: línea de ayuda infinita (vertical en x = pos, u horizontal en y = pos). Atrae el cursor y no se maquina. */
export type Guia = { id: string; eje: "x" | "y"; pos: number }
/** a manda, b la sigue (ver restricciones.ts). */
export type Restriccion = { id: string; tipo: "igualAncho" | "igualAlto" | "igualTamano" | "centrar" | "alinear"; a: string[]; b: string[]; modo?: Alineacion }
export type Documento = { version: 1; nombre: string; formas: Forma[]; capas: Capa[]; hoja: Hoja; unidades: "mm" | "in"; /** varias hojas: ver hojas.ts (el dibujo de la hoja activa es `formas`) */ hojas?: { activa: number; lista: ({ id: string; nombre: string } & Partial<Pick<Documento, "formas" | "relieve" | "cotas" | "guias" | "restricciones">>)[] }; relieve?: RelieveDoc; cotas?: Cota[]; guias?: Guia[]; parametros?: Record<string, number>; restricciones?: Restriccion[] }
export type Caja = { x0: number; y0: number; x1: number; y1: number }

export const TOL = 0.02
const K = 0.5522847498 // manija de un cuarto de círculo

// Capas de inicio: el CAM 2D les asigna operación por nombre
export const CAPAS_BASE: Capa[] = [
  { id: "corte", nombre: "Corte (perfil)", color: "#F07A1A", visible: true, maquinar: true },
  { id: "cajeado", nombre: "Cajeado", color: "#3B82F6", visible: true, maquinar: true },
  { id: "grabado", nombre: "Grabado", color: "#22C55E", visible: true, maquinar: true },
  { id: "barrenos", nombre: "Barrenos", color: "#E11D48", visible: true, maquinar: true },
  { id: "guia", nombre: "Guía (no se maquina)", color: "#94A3B8", visible: true, maquinar: false },
]

export const documentoNuevo = (): Documento => ({
  version: 1,
  nombre: "Diseño",
  formas: [],
  capas: CAPAS_BASE.map((c) => ({ ...c })),
  hoja: { ancho: 600, alto: 400, espesor: 18 },
  unidades: "mm",
})

let cuenta = 0
export const nuevoId = () => `f${Date.now().toString(36)}${(cuenta++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

const forma = (nodos: Nodo[], cerrada: boolean, capa = "corte"): Forma => ({ id: nuevoId(), nodos, cerrada, capa })
const copiaP = (p?: P): P | undefined => (p ? [p[0], p[1]] : undefined)
export const copiaNodo = (n: Nodo): Nodo => ({ p: [n.p[0], n.p[1]], ...(n.a ? { a: copiaP(n.a) } : {}), ...(n.b ? { b: copiaP(n.b) } : {}) })
export const copiaForma = (f: Forma, nuevo = false): Forma => ({ ...f, id: nuevo ? nuevoId() : f.id, nodos: f.nodos.map(copiaNodo) })

// ---------------------------------------------------------------------
// Figuras
// ---------------------------------------------------------------------

export function linea(pts: P[], cerrada = false, capa?: string): Forma {
  return forma(
    pts.map((p) => ({ p: [p[0], p[1]] })),
    cerrada,
    capa
  )
}

/** Rectángulo desde una esquina, con radio en las esquinas. */
export function rectangulo(x: number, y: number, ancho: number, alto: number, radio = 0, capa?: string): Forma {
  const x0 = Math.min(x, x + ancho), y0 = Math.min(y, y + alto)
  const w = Math.abs(ancho), h = Math.abs(alto)
  const r = Math.max(0, Math.min(radio, w / 2, h / 2))
  if (r < 1e-6)
    return linea(
      [
        [x0, y0],
        [x0 + w, y0],
        [x0 + w, y0 + h],
        [x0, y0 + h],
      ],
      true,
      capa
    )
  const k = r * K
  const x1 = x0 + w, y1 = y0 + h
  const n: Nodo[] = [
    { p: [x0 + r, y0], a: [x0 + r - k, y0] },
    { p: [x1 - r, y0], b: [x1 - r + k, y0] },
    { p: [x1, y0 + r], a: [x1, y0 + r - k] },
    { p: [x1, y1 - r], b: [x1, y1 - r + k] },
    { p: [x1 - r, y1], a: [x1 - r + k, y1] },
    { p: [x0 + r, y1], b: [x0 + r - k, y1] },
    { p: [x0, y1 - r], a: [x0, y1 - r + k] },
    { p: [x0, y0 + r], b: [x0, y0 + r - k] },
  ]
  return forma(n, true, capa)
}

export function elipse(cx: number, cy: number, rx: number, ry: number, capa?: string): Forma {
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  const kx = rx * K, ky = ry * K
  return forma(
    [
      { p: [cx + rx, cy], a: [cx + rx, cy - ky], b: [cx + rx, cy + ky] },
      { p: [cx, cy + ry], a: [cx + kx, cy + ry], b: [cx - kx, cy + ry] },
      { p: [cx - rx, cy], a: [cx - rx, cy + ky], b: [cx - rx, cy - ky] },
      { p: [cx, cy - ry], a: [cx - kx, cy - ry], b: [cx + kx, cy - ry] },
    ],
    true,
    capa
  )
}

export const circulo = (cx: number, cy: number, r: number, capa?: string) => elipse(cx, cy, r, r, capa)

export function poligono(cx: number, cy: number, r: number, lados: number, giro = Math.PI / 2, capa?: string): Forma {
  const n = Math.max(3, Math.round(lados))
  const pts: P[] = []
  for (let i = 0; i < n; i++) pts.push([cx + r * Math.cos(giro + (i * 2 * Math.PI) / n), cy + r * Math.sin(giro + (i * 2 * Math.PI) / n)])
  return linea(pts, true, capa)
}

export function estrella(cx: number, cy: number, rExt: number, rInt: number, puntas: number, giro = Math.PI / 2, capa?: string): Forma {
  const n = Math.max(3, Math.round(puntas))
  const pts: P[] = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rInt : rExt
    const a = giro + (i * Math.PI) / n
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
  }
  return linea(pts, true, capa)
}

/** Arco de circunferencia (abierto) de a0 a a1, en radianes, en sentido antihorario. */
export function arco(cx: number, cy: number, r: number, a0: number, a1: number, capa?: string): Forma {
  let barrido = a1 - a0
  while (barrido <= 0) barrido += Math.PI * 2
  const partes = Math.max(1, Math.ceil(barrido / (Math.PI / 2) - 1e-9))
  const d = barrido / partes
  const k = (4 / 3) * Math.tan(d / 4) * r
  const nodos: Nodo[] = []
  for (let i = 0; i <= partes; i++) {
    const a = a0 + i * d
    const c = Math.cos(a), s = Math.sin(a)
    const p: P = [cx + r * c, cy + r * s]
    const t: P = [-s, c] // tangente
    const nodo: Nodo = { p }
    if (i > 0) nodo.a = [p[0] - t[0] * k, p[1] - t[1] * k]
    if (i < partes) nodo.b = [p[0] + t[0] * k, p[1] + t[1] * k]
    nodos.push(nodo)
  }
  return forma(nodos, false, capa)
}

/** Circunferencia que pasa por tres puntos (null si están alineados). */
export function circuloPor3(p1: P, p2: P, p3: P): { c: P; r: number } | null {
  const ax = p1[0], ay = p1[1], bx = p2[0], by = p2[1], cx = p3[0], cy = p3[1]
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
  if (Math.abs(d) < 1e-9) return null
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
  return { c: [ux, uy], r: Math.hypot(ax - ux, ay - uy) }
}

/** Arco de inicio a fin que pasa por "paso". */
export function arco3Puntos(inicio: P, fin: P, paso: P, capa?: string): Forma | null {
  const c = circuloPor3(inicio, paso, fin)
  if (!c) return null
  const ang = (p: P) => Math.atan2(p[1] - c.c[1], p[0] - c.c[0])
  const a0 = ang(inicio), a1 = ang(fin), am = ang(paso)
  const norm = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  // antihorario de inicio a fin: ¿pasa por el punto de paso?
  const antihorario = norm(am - a0) < norm(a1 - a0)
  return antihorario ? arco(c.c[0], c.c[1], c.r, a0, a1, capa) : invertir(arco(c.c[0], c.c[1], c.r, a1, a0, capa))
}

/** Misma forma recorrida al revés. */
export function invertir(f: Forma): Forma {
  return { ...f, nodos: f.nodos.slice().reverse().map((n) => ({ p: [n.p[0], n.p[1]], ...(n.b ? { a: copiaP(n.b) } : {}), ...(n.a ? { b: copiaP(n.a) } : {}) })) }
}

// ---------------------------------------------------------------------
// Aplanar (curvas → tramos rectos) y medidas
// ---------------------------------------------------------------------

export type Tramo = { p0: P; c1?: P; c2?: P; p1: P }

/** Tramos de la forma (rectos o cúbicos). */
export function tramos(f: Forma): Tramo[] {
  const n = f.nodos
  const out: Tramo[] = []
  const total = f.cerrada ? n.length : n.length - 1
  for (let i = 0; i < total; i++) {
    const A = n[i], B = n[(i + 1) % n.length]
    if (A.b || B.a) out.push({ p0: A.p, c1: A.b || A.p, c2: B.a || B.p, p1: B.p })
    else out.push({ p0: A.p, p1: B.p })
  }
  return out
}

export function puntoCubica(t: Tramo, u: number): P {
  if (!t.c1 || !t.c2) return [t.p0[0] + (t.p1[0] - t.p0[0]) * u, t.p0[1] + (t.p1[1] - t.p0[1]) * u]
  const m = 1 - u
  const a = m * m * m, b = 3 * m * m * u, c = 3 * m * u * u, d = u * u * u
  return [a * t.p0[0] + b * t.c1[0] + c * t.c2[0] + d * t.p1[0], a * t.p0[1] + b * t.c1[1] + c * t.c2[1] + d * t.p1[1]]
}

function pasosCubica(t: Tramo, tol: number) {
  // cota del error de la cuerda con la segunda diferencia de los puntos de control
  const dd = Math.max(
    Math.hypot(t.p0[0] - 2 * t.c1![0] + t.c2![0], t.p0[1] - 2 * t.c1![1] + t.c2![1]),
    Math.hypot(t.c1![0] - 2 * t.c2![0] + t.p1[0], t.c1![1] - 2 * t.c2![1] + t.p1[1])
  )
  return Math.min(400, Math.max(1, Math.ceil(Math.sqrt((0.75 * dd) / tol))))
}

/** Puntos de la forma con curvas convertidas en tramos rectos (sin repetir el primero al cerrar). */
export function aplanar(f: Forma, tol = TOL): P[] {
  if (!f.nodos.length) return []
  const out: P[] = [[f.nodos[0].p[0], f.nodos[0].p[1]]]
  const ts = tramos(f)
  ts.forEach((t, i) => {
    const ultimo = f.cerrada && i === ts.length - 1
    if (!t.c1) {
      if (!ultimo) out.push([t.p1[0], t.p1[1]])
      return
    }
    const n = pasosCubica(t, tol)
    for (let k = 1; k <= n; k++) {
      if (ultimo && k === n) break
      out.push(puntoCubica(t, k / n))
    }
  })
  return out
}

export function cajaDe(formas: Forma[]): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const f of formas)
    for (const [x, y] of aplanar(f, 0.05)) {
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
    }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null
}

export function areaPts(pts: P[]) {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]
    s += x0 * y1 - x1 * y0
  }
  return s / 2
}

export function largo(f: Forma) {
  const pts = aplanar(f)
  let s = 0
  for (let i = 1; i < pts.length + (f.cerrada ? 1 : 0); i++) {
    const a = pts[i - 1], b = pts[i % pts.length]
    s += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return s
}

export function puntoEnPoligono(p: P, pol: P[]) {
  let dentro = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i], [xj, yj] = pol[j]
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

export function distSegmento(p: P, a: P, b: P) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

/** Distancia del punto a la línea de la forma (0 si está dentro de una forma cerrada y "relleno"). */
export function distanciaAForma(p: P, f: Forma, relleno = false) {
  const pts = aplanar(f, 0.1)
  if (relleno && f.cerrada && pts.length > 2 && puntoEnPoligono(p, pts)) return 0
  let d = Infinity
  for (let i = 1; i < pts.length + (f.cerrada ? 1 : 0); i++) d = Math.min(d, distSegmento(p, pts[i - 1], pts[i % pts.length]))
  if (pts.length === 1) d = Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1])
  return d
}

// ---------------------------------------------------------------------
// Transformar
// ---------------------------------------------------------------------

export function transformar(f: Forma, fn: (p: P) => P): Forma {
  return { ...f, nodos: f.nodos.map((n) => ({ p: fn(n.p), ...(n.a ? { a: fn(n.a) } : {}), ...(n.b ? { b: fn(n.b) } : {}) })) }
}

export const mover = (f: Forma, dx: number, dy: number) => transformar(f, ([x, y]) => [x + dx, y + dy])

export const escalar = (f: Forma, kx: number, ky: number, c: P) => {
  const g0 = transformar(f, ([x, y]) => [c[0] + (x - c[0]) * kx, c[1] + (y - c[1]) * ky])
  // el grosor del trazo crece o se encoge con la figura
  const k = Math.sqrt(Math.abs(kx * ky))
  const g = f.grosor ? { ...g0, grosor: { ...f.grosor, pts: f.grosor.pts.map((q) => ({ t: q.t, w: q.w * k })) } } : g0
  // escala negativa en un solo eje voltea el sentido de giro: se conserva
  if (kx * ky < 0) {
    const inv = invertir(g)
    return g.grosor ? { ...inv, grosor: { ...g.grosor, pts: g.grosor.pts.map((q) => ({ t: 1 - q.t, w: q.w })).reverse() } } : inv
  }
  return g
}

export const girar = (f: Forma, ang: number, c: P) => {
  const co = Math.cos(ang), s = Math.sin(ang)
  return transformar(f, ([x, y]) => [c[0] + (x - c[0]) * co - (y - c[1]) * s, c[1] + (x - c[0]) * s + (y - c[1]) * co])
}

export const espejo = (f: Forma, eje: "h" | "v", c: P) => (eje === "h" ? escalar(f, -1, 1, c) : escalar(f, 1, -1, c))

export const centro = (c: Caja): P => [(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2]

/** Ajusta la selección a una posición y medida (esquina de abajo a la izquierda). */
export function ajustarCaja(formas: Forma[], destino: { x?: number; y?: number; ancho?: number; alto?: number }, proporcional: boolean): Forma[] {
  const c = cajaDe(formas)
  if (!c) return formas
  const w = c.x1 - c.x0, h = c.y1 - c.y0
  let kx = destino.ancho !== undefined && w > 1e-9 ? destino.ancho / w : 1
  let ky = destino.alto !== undefined && h > 1e-9 ? destino.alto / h : 1
  if (proporcional) {
    if (destino.ancho !== undefined && destino.alto === undefined) ky = kx
    else if (destino.alto !== undefined && destino.ancho === undefined) kx = ky
  }
  if (!(kx > 0) || !(ky > 0)) return formas
  const base: P = [c.x0, c.y0]
  const nx = destino.x ?? c.x0, ny = destino.y ?? c.y0
  return formas.map((f) => mover(escalar(f, kx, ky, base), nx - c.x0, ny - c.y0))
}

export type Alineacion = "izq" | "centroH" | "der" | "arriba" | "centroV" | "abajo"

/** Alinea cada forma (o grupo) con la caja de referencia. */
export function alinear(formas: Forma[], modo: Alineacion, ref: Caja): Forma[] {
  const bloques = agruparPorGrupo(formas)
  const out: Forma[] = []
  for (const b of bloques) {
    const c = cajaDe(b)
    if (!c) {
      out.push(...b)
      continue
    }
    let dx = 0, dy = 0
    if (modo === "izq") dx = ref.x0 - c.x0
    if (modo === "der") dx = ref.x1 - c.x1
    if (modo === "centroH") dx = (ref.x0 + ref.x1) / 2 - (c.x0 + c.x1) / 2
    if (modo === "abajo") dy = ref.y0 - c.y0
    if (modo === "arriba") dy = ref.y1 - c.y1
    if (modo === "centroV") dy = (ref.y0 + ref.y1) / 2 - (c.y0 + c.y1) / 2
    out.push(...b.map((f) => mover(f, dx, dy)))
  }
  return out
}

function agruparPorGrupo(formas: Forma[]): Forma[][] {
  const grupos = new Map<string, Forma[]>()
  const sueltas: Forma[][] = []
  for (const f of formas) {
    if (!f.grupo) sueltas.push([f])
    else {
      if (!grupos.has(f.grupo)) grupos.set(f.grupo, [])
      grupos.get(f.grupo)!.push(f)
    }
  }
  return [...sueltas, ...grupos.values()]
}

/** Copias en fila: n copias (sin contar la original) separadas dx, dy. */
export function arregloLineal(formas: Forma[], n: number, dx: number, dy: number): Forma[] {
  const out: Forma[] = []
  const copias = Math.min(500, Math.max(0, Math.round(n)))
  for (let i = 1; i <= copias; i++) {
    const g = nuevoId()
    out.push(...formas.map((f) => ({ ...mover(copiaForma(f, true), dx * i, dy * i), ...(f.grupo ? { grupo: `${f.grupo}-${g}` } : {}) })))
  }
  return out
}

/**
 * Copias en rejilla: `columnas` × `filas` piezas en total contando la original
 * (que no se repite). La separación es el hueco entre piezas, no entre
 * orígenes: el paso sale del tamaño de lo seleccionado más ese hueco. Las
 * columnas avanzan hacia +X y las filas hacia +Y. Tope: 500 piezas.
 */
export function arregloRejilla(formas: Forma[], columnas: number, filas: number, huecoX: number, huecoY: number): Forma[] {
  const caja = cajaDe(formas)
  if (!caja) return []
  const c = Math.max(1, Math.round(columnas) || 1)
  const f = Math.max(1, Math.round(filas) || 1)
  if (c * f > 500) return []
  const px = caja.x1 - caja.x0 + huecoX
  const py = caja.y1 - caja.y0 + huecoY
  const out: Forma[] = []
  for (let j = 0; j < f; j++) {
    for (let i = 0; i < c; i++) {
      if (i === 0 && j === 0) continue
      const g = nuevoId()
      out.push(...formas.map((fo) => ({ ...mover(copiaForma(fo, true), px * i, py * j), ...(fo.grupo ? { grupo: `${fo.grupo}-${g}` } : {}) })))
    }
  }
  return out
}

/** Copias alrededor de un centro: total de piezas en el ángulo dado (360 = vuelta completa). */
export function arregloCircular(formas: Forma[], total: number, c: P, anguloGrados = 360): Forma[] {
  const n = Math.min(500, Math.max(2, Math.round(total)))
  const completo = Math.abs(Math.abs(anguloGrados) - 360) < 1e-6
  const paso = ((anguloGrados * Math.PI) / 180) / (completo ? n : n - 1)
  const out: Forma[] = []
  for (let i = 1; i < n; i++) {
    const g = nuevoId()
    out.push(...formas.map((f) => ({ ...girar(copiaForma(f, true), paso * i, c), ...(f.grupo ? { grupo: `${f.grupo}-${g}` } : {}) })))
  }
  return out
}

// ---------------------------------------------------------------------
// Nodos
// ---------------------------------------------------------------------

/** Parte un tramo en u (de Casteljau) e inserta el nodo nuevo. */
export function insertarNodo(f: Forma, tramo: number, u: number): Forma {
  const n = f.nodos.map(copiaNodo)
  const i = tramo, j = (tramo + 1) % n.length
  const A = n[i], B = n[j]
  if (!A.b && !B.a) {
    const p: P = [A.p[0] + (B.p[0] - A.p[0]) * u, A.p[1] + (B.p[1] - A.p[1]) * u]
    n.splice(i + 1, 0, { p })
    return { ...f, nodos: n }
  }
  const p0 = A.p, p1 = A.b || A.p, p2 = B.a || B.p, p3 = B.p
  const l = (a: P, b: P): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
  const q0 = l(p0, p1), q1 = l(p1, p2), q2 = l(p2, p3)
  const r0 = l(q0, q1), r1 = l(q1, q2)
  const s = l(r0, r1)
  A.b = q0
  B.a = q2
  n.splice(i + 1, 0, { p: s, a: r0, b: r1 })
  return { ...f, nodos: n }
}

/** El punto más cercano de la forma: tramo y parámetro (para insertar un nodo). */
export function puntoMasCercano(f: Forma, p: P): { tramo: number; u: number; d: number } {
  let mejor = { tramo: 0, u: 0, d: Infinity }
  tramos(f).forEach((t, i) => {
    const pasos = t.c1 ? 60 : 1
    let prev = t.p0
    for (let k = 1; k <= pasos; k++) {
      const q = puntoCubica(t, k / pasos)
      const dx = q[0] - prev[0], dy = q[1] - prev[1]
      const L = dx * dx + dy * dy
      const w = L ? Math.max(0, Math.min(1, ((p[0] - prev[0]) * dx + (p[1] - prev[1]) * dy) / L)) : 0
      const d = Math.hypot(p[0] - (prev[0] + w * dx), p[1] - (prev[1] + w * dy))
      if (d < mejor.d) mejor = { tramo: i, u: (k - 1 + w) / pasos, d }
      prev = q
    }
  })
  return mejor
}

export function borrarNodo(f: Forma, i: number): Forma | null {
  if (f.nodos.length <= (f.cerrada ? 3 : 2)) return null
  return { ...f, nodos: f.nodos.filter((_, k) => k !== i).map(copiaNodo) }
}

/** Nodo suave: manijas alineadas con la dirección de sus vecinos. */
export function suavizarNodo(f: Forma, i: number): Forma {
  const n = f.nodos.map(copiaNodo)
  const N = n.length
  const prev = i > 0 ? n[i - 1] : f.cerrada ? n[N - 1] : null
  const next = i < N - 1 ? n[i + 1] : f.cerrada ? n[0] : null
  const p = n[i].p
  const ref0 = prev ? prev.p : p, ref1 = next ? next.p : p
  let tx = ref1[0] - ref0[0], ty = ref1[1] - ref0[1]
  const L = Math.hypot(tx, ty) || 1
  tx /= L
  ty /= L
  const d0 = prev ? Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1]) / 3 : 0
  const d1 = next ? Math.hypot(next.p[0] - p[0], next.p[1] - p[1]) / 3 : 0
  n[i] = { p, ...(prev ? { a: [p[0] - tx * d0, p[1] - ty * d0] as P } : {}), ...(next ? { b: [p[0] + tx * d1, p[1] + ty * d1] as P } : {}) }
  return { ...f, nodos: n }
}

export function esquinaNodo(f: Forma, i: number): Forma {
  return { ...f, nodos: f.nodos.map((n, k) => (k === i ? { p: [n.p[0], n.p[1]] } : copiaNodo(n))) }
}

/** Abre una forma cerrada en el nodo i, o parte una abierta en dos. */
export function partirEnNodo(f: Forma, i: number): Forma[] {
  const n = f.nodos.map(copiaNodo)
  if (f.cerrada) {
    const rot = [...n.slice(i), ...n.slice(0, i), copiaNodo(n[i])]
    rot[0] = { ...rot[0] }
    delete rot[0].a
    delete rot[rot.length - 1].b
    return [{ ...f, nodos: rot, cerrada: false }]
  }
  if (i <= 0 || i >= n.length - 1) return [f]
  const a = n.slice(0, i + 1).map(copiaNodo), b = n.slice(i).map(copiaNodo)
  delete a[a.length - 1].b
  delete b[0].a
  return [
    { ...f, nodos: a },
    { ...f, id: nuevoId(), nodos: b },
  ]
}

/** Une rutas abiertas cuyos extremos se tocan (a menos de tol) y cierra las que regresan al inicio. */
export function unirAbiertas(formas: Forma[], tol = 0.05): Forma[] {
  const abiertas = formas.filter((f) => !f.cerrada).map((f) => copiaForma(f))
  const resto = formas.filter((f) => f.cerrada)
  const cerca = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol
  let cambio = true
  while (cambio) {
    cambio = false
    for (let i = 0; i < abiertas.length && !cambio; i++)
      for (let j = 0; j < abiertas.length && !cambio; j++) {
        if (i === j) continue
        let A = abiertas[i], B = abiertas[j]
        const a0 = A.nodos[0].p, a1 = A.nodos[A.nodos.length - 1].p
        const b0 = B.nodos[0].p, b1 = B.nodos[B.nodos.length - 1].p
        if (cerca(a1, b1)) B = invertir(B)
        else if (cerca(a0, b0)) A = invertir(A)
        else if (cerca(a0, b1)) {
          const t = A
          A = B
          B = t
        } else if (!cerca(a1, b0)) continue
        const ultimo = A.nodos[A.nodos.length - 1]
        const nodos = [...A.nodos.slice(0, -1), { ...ultimo, ...(B.nodos[0].b ? { b: B.nodos[0].b } : {}) }, ...B.nodos.slice(1)]
        const unido: Forma = { ...abiertas[i], nodos }
        abiertas.splice(Math.max(i, j), 1)
        abiertas.splice(Math.min(i, j), 1, unido)
        cambio = true
      }
  }
  for (const f of abiertas) {
    const n = f.nodos
    if (n.length > 2 && cerca(n[0].p, n[n.length - 1].p)) {
      const ult = n.pop()!
      if (ult.a) n[0] = { ...n[0], a: ult.a }
      f.cerrada = true
    }
  }
  return [...resto, ...abiertas]
}

// ---------------------------------------------------------------------
// Soldar, restar, intersectar, offset (Clipper)
// ---------------------------------------------------------------------

const ESC = 1000
type IP = { X: number; Y: number }
const aClip = (pts: P[]): IP[] => pts.map(([x, y]) => ({ X: Math.round(x * ESC), Y: Math.round(y * ESC) }))
const deClip = (pts: IP[]): P[] => pts.map((q) => [q.X / ESC, q.Y / ESC])

function poligonosDe(formas: Forma[]): IP[][] {
  return formas.filter((f) => f.cerrada && f.nodos.length >= 2).map((f) => aClip(aplanar(f))).filter((p) => p.length >= 3)
}

function aFormas(polys: IP[][], capa: string): Forma[] {
  return ClipperLib.Clipper.CleanPolygons(polys, 0.002 * ESC)
    .filter((p: IP[]) => p.length >= 3 && Math.abs(ClipperLib.Clipper.Area(p)) > 0.0005 * ESC * ESC)
    .map((p: IP[]) => linea(simplificar(deClip(p), 0.005), true, capa))
}

/** Quita puntos alineados (deja las curvas aplanadas con menos nodos). */
export function simplificar(pts: P[], tol: number): P[] {
  if (pts.length < 4) return pts
  const out: P[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = out.length ? out[out.length - 1] : pts[pts.length - 1]
    const b = pts[i], c = pts[(i + 1) % pts.length]
    if (distSegmento(b, a, c) > tol) out.push(b)
  }
  return out.length >= 3 ? out : pts
}

function operar(sujetos: IP[][], recortes: IP[][], tipo: number): IP[][] {
  const c = new ClipperLib.Clipper()
  c.AddPaths(sujetos, ClipperLib.PolyType.ptSubject, true)
  if (recortes.length) c.AddPaths(recortes, ClipperLib.PolyType.ptClip, true)
  const sol: IP[][] = []
  c.Execute(tipo, sol, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero)
  return sol
}

/** Suelda (une) las formas cerradas en una o varias. */
export function soldar(formas: Forma[]): Forma[] {
  const capa = formas[0]?.capa || "corte"
  return aFormas(operar(poligonosDe(formas), [], ClipperLib.ClipType.ctUnion), capa)
}

/** A la primera forma (la de abajo o la primera elegida) le quita las demás. */
export function restar(base: Forma[], quitar: Forma[]): Forma[] {
  const capa = base[0]?.capa || "corte"
  return aFormas(operar(poligonosDe(base), poligonosDe(quitar), ClipperLib.ClipType.ctDifference), capa)
}

/** Excluir (XOR): queda lo que NO comparten; donde se traslapan se hace un hueco. */
export function excluir(formas: Forma[]): Forma[] {
  if (formas.length < 2) return []
  const capa = formas[0].capa
  let acc = poligonosDe([formas[0]])
  for (const f of formas.slice(1)) acc = operar(acc, poligonosDe([f]), ClipperLib.ClipType.ctXor)
  return aFormas(acc, capa)
}

/** Lo que tienen en común todas las formas. */
export function intersectar(formas: Forma[]): Forma[] {
  if (formas.length < 2) return []
  const capa = formas[0].capa
  let acc = poligonosDe([formas[0]])
  for (const f of formas.slice(1)) acc = operar(acc, poligonosDe([f]), ClipperLib.ClipType.ctIntersection)
  return aFormas(acc, capa)
}

/** Contorno paralelo a "d" mm (positivo afuera, negativo adentro). Rutas abiertas: contorno alrededor. */
export function offset(formas: Forma[], d: number, esquinas: "redondas" | "rectas" = "redondas"): Forma[] {
  if (!d) return []
  const co = new ClipperLib.ClipperOffset(2, 0.01 * ESC)
  co.ArcTolerance = TOL * ESC
  const jt = esquinas === "redondas" ? ClipperLib.JoinType.jtRound : ClipperLib.JoinType.jtMiter
  const cerradas = formas.filter((f) => f.cerrada)
  const abiertas = formas.filter((f) => !f.cerrada)
  if (cerradas.length) {
    // unidas primero: así las formas dentro de otras quedan como huecos y el offset va al lado correcto
    const base = operar(poligonosDe(cerradas), [], ClipperLib.ClipType.ctUnion)
    co.AddPaths(base, jt, ClipperLib.EndType.etClosedPolygon)
  }
  if (abiertas.length) co.AddPaths(abiertas.map((f) => aClip(aplanar(f))), jt, esquinas === "redondas" ? ClipperLib.EndType.etOpenRound : ClipperLib.EndType.etOpenButt)
  const sol: IP[][] = []
  co.Execute(sol, abiertas.length && !cerradas.length ? Math.abs(d) * ESC : d * ESC)
  return aFormas(sol, formas[0]?.capa || "corte")
}

/** Redondea las esquinas rectas (nodos sin manijas) con radio r. */
export function redondearEsquinas(f: Forma, r: number): Forma {
  if (!(r > 0)) return f
  const n = f.nodos
  const N = n.length
  const out: Nodo[] = []
  for (let i = 0; i < N; i++) {
    const cur = n[i]
    const tieneVecinos = f.cerrada || (i > 0 && i < N - 1)
    if (cur.a || cur.b || !tieneVecinos) {
      out.push(copiaNodo(cur))
      continue
    }
    const prev = n[(i - 1 + N) % N], next = n[(i + 1) % N]
    if (prev.b || next.a) {
      out.push(copiaNodo(cur))
      continue
    }
    const v1: P = [prev.p[0] - cur.p[0], prev.p[1] - cur.p[1]]
    const v2: P = [next.p[0] - cur.p[0], next.p[1] - cur.p[1]]
    const l1 = Math.hypot(...v1), l2 = Math.hypot(...v2)
    if (l1 < 1e-9 || l2 < 1e-9) {
      out.push(copiaNodo(cur))
      continue
    }
    const u1: P = [v1[0] / l1, v1[1] / l1], u2: P = [v2[0] / l2, v2[1] / l2]
    const cosT = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))
    const theta = Math.acos(cosT) // ángulo interior de la esquina
    if (theta < 1e-3 || Math.PI - theta < 1e-3) {
      out.push(copiaNodo(cur))
      continue
    }
    // distancia de la esquina al punto de tangencia; sin pasar de la mitad de cada lado
    let t = r / Math.tan(theta / 2)
    t = Math.min(t, l1 / 2, l2 / 2)
    const rr = t * Math.tan(theta / 2)
    const barrido = Math.PI - theta
    const k = (4 / 3) * Math.tan(barrido / 4) * rr
    const pA: P = [cur.p[0] + u1[0] * t, cur.p[1] + u1[1] * t]
    const pB: P = [cur.p[0] + u2[0] * t, cur.p[1] + u2[1] * t]
    out.push({ p: pA, b: [pA[0] - u1[0] * k, pA[1] - u1[1] * k] })
    out.push({ p: pB, a: [pB[0] - u2[0] * k, pB[1] - u2[1] * k] })
  }
  return { ...f, nodos: out }
}

// ---------------------------------------------------------------------
// Entrada y salida
// ---------------------------------------------------------------------

/** Trazos de un DXF o SVG (o de un generador) → formas en el diseño. */
export function desdeTrazos(trazos: Trazo[], capaPorOmision = "corte", capasConocidas: string[] = []): Forma[] {
  return trazos
    .filter((t) => t.pts.length >= 2)
    .map((t) => {
      const capa = capasConocidas.includes(t.capa) ? t.capa : capaPorOmision
      const pts = t.cerrado ? simplificar(t.pts, 0.002) : t.pts
      return linea(pts as P[], t.cerrado, capa)
    })
}

// ---------------------------------------------------------------------
// Grosor del trazo: perfiles, contorno sólido y conversión a forma
// ---------------------------------------------------------------------

/** Perfiles de anchura listos (k = proporción del grosor base a lo largo del trazo). */
export const PERFILES_GROSOR: { id: string; nombre: string; k: [number, number][] }[] = [
  { id: "uniforme", nombre: "Uniforme", k: [[0, 1], [1, 1]] },
  { id: "puntaAmbos", nombre: "Punta en los dos extremos", k: [[0, 0.04], [0.5, 1], [1, 0.04]] },
  { id: "puntaInicio", nombre: "Punta al inicio", k: [[0, 0.04], [1, 1]] },
  { id: "puntaFin", nombre: "Punta al final", k: [[0, 1], [1, 0.04]] },
  { id: "gota", nombre: "Gota", k: [[0, 0.5], [0.3, 1], [1, 0.04]] },
  { id: "reloj", nombre: "Reloj de arena", k: [[0, 1], [0.5, 0.25], [1, 1]] },
]

export const grosorUniforme = (w: number, remate: Grosor["remate"] = "redondo", esquina: Grosor["esquina"] = "redonda"): Grosor => ({ pts: [{ t: 0, w }, { t: 1, w }], remate, esquina })

export const grosorDePerfil = (idPerfil: string, base: number, previo?: Grosor): Grosor => {
  const pf = PERFILES_GROSOR.find((x) => x.id === idPerfil) ?? PERFILES_GROSOR[0]
  return { pts: pf.k.map(([t, k]) => ({ t, w: Math.max(0.02, base * k) })), remate: previo?.remate ?? "redondo", esquina: previo?.esquina ?? "redonda" }
}

export const esGrosorUniforme = (g: Grosor) => g.pts.every((q) => Math.abs(q.w - g.pts[0].w) < 1e-6)

/** Ancho (mm) del trazo en la posición t (0 a 1), por interpolación entre los puntos del perfil. */
export function anchoEn(g: Grosor, t: number): number {
  const pts = [...g.pts].sort((a, b) => a.t - b.t)
  if (!pts.length) return 0
  if (t <= pts[0].t) return pts[0].w
  for (let i = 1; i < pts.length; i++) {
    if (t <= pts[i].t) {
      const a = pts[i - 1], b = pts[i]
      return b.t - a.t < 1e-9 ? b.w : a.w + ((b.w - a.w) * (t - a.t)) / (b.t - a.t)
    }
  }
  return pts[pts.length - 1].w
}

/** Punto de la forma más cercano a p: su posición t (0 a 1 por longitud), el punto y la distancia. */
export function posicionEnForma(f: Forma, p: P): { t: number; punto: P; dist: number } | null {
  const pts = aplanar(f, 0.05)
  if (pts.length < 2) return null
  const n = f.cerrada ? pts.length : pts.length - 1
  let total = 0
  const largos: number[] = []
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    largos.push(Math.hypot(b[0] - a[0], b[1] - a[1]))
    total += largos[i]
  }
  if (total < 1e-9) return null
  let mejor = { t: 0, punto: pts[0], dist: Infinity }
  let acum = 0
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy
    const u = l2 < 1e-12 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
    const q: P = [a[0] + dx * u, a[1] + dy * u]
    const d = Math.hypot(p[0] - q[0], p[1] - q[1])
    if (d < mejor.dist) mejor = { t: (acum + largos[i] * u) / total, punto: q, dist: d }
    acum += largos[i]
  }
  return mejor
}

/** Pone o mueve un punto del perfil de anchura en t (si ya hay uno muy cerca, lo mueve). */
export function conAnchoEn(g: Grosor, t: number, w: number): Grosor {
  const ancho = Math.max(0.02, w)
  const i = g.pts.findIndex((q) => Math.abs(q.t - t) < 0.02)
  const pts = i >= 0 ? g.pts.map((q, j) => (j === i ? { ...q, w: ancho } : q)) : [...g.pts, { t, w: ancho }].sort((a, b) => a.t - b.t)
  return { ...g, pts }
}

/** El trazo con su grosor, como formas cerradas (lo que se ve y se maquina). */
export function contornoGrosor(f: Forma): Forma[] {
  const g = f.grosor
  if (!g || f.nodos.length < 2) return []
  const capa = f.capa
  const pts = aplanar(f, 0.05)
  if (pts.length < 2) return []
  if (esGrosorUniforme(g)) {
    // grosor parejo: Clipper hace remates y esquinas de verdad
    const co = new ClipperLib.ClipperOffset(2, 0.01 * ESC)
    co.ArcTolerance = TOL * ESC
    const jt = g.esquina === "redonda" ? ClipperLib.JoinType.jtRound : g.esquina === "recta" ? ClipperLib.JoinType.jtMiter : ClipperLib.JoinType.jtSquare
    const et = f.cerrada ? ClipperLib.EndType.etClosedLine : g.remate === "redondo" ? ClipperLib.EndType.etOpenRound : g.remate === "cuadrado" ? ClipperLib.EndType.etOpenSquare : ClipperLib.EndType.etOpenButt
    co.AddPaths([aClip(pts)], jt, et)
    const sol: IP[][] = []
    co.Execute(sol, (g.pts[0].w / 2) * ESC)
    return aFormas(sol, capa).map((x) => ({ ...x, ...(f.grupo ? { grupo: f.grupo } : {}) }))
  }
  // grosor variable: tramos trapezoidales + círculos en las uniones (remates y esquinas redondos)
  // primero se parten los tramos largos, para que el ancho cambie poco a poco a lo largo de ellos
  let largoTotal = 0
  for (let i = 0; i < (f.cerrada ? pts.length : pts.length - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    largoTotal += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  const paso = Math.max(largoTotal / 120, 0.2)
  const fino: P[] = []
  for (let i = 0; i < (f.cerrada ? pts.length : pts.length - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso))
    for (let k = 0; k < m; k++) fino.push([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m])
  }
  if (!f.cerrada) fino.push(pts[pts.length - 1])
  pts.splice(0, pts.length, ...fino)
  const n = f.cerrada ? pts.length : pts.length - 1
  const acum: number[] = [0]
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    acum.push(acum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const total = acum[n]
  if (total < 1e-9) return []
  const r = pts.map((_, i) => anchoEn(g, acum[Math.min(i, n)] / total) / 2)
  const polys: IP[][] = []
  const orient = (q: P[]): P[] => {
    let a = 0
    for (let i = 0; i < q.length; i++) {
      const [x1, y1] = q[i], [x2, y2] = q[(i + 1) % q.length]
      a += x1 * y2 - x2 * y1
    }
    return a < 0 ? [...q].reverse() : q
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % pts.length
    const a = pts[i], b = pts[j]
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const l = Math.hypot(dx, dy)
    if (l < 1e-9) continue
    const nx = -dy / l, ny = dx / l
    polys.push(aClip(orient([[a[0] + nx * r[i], a[1] + ny * r[i]], [b[0] + nx * r[j], b[1] + ny * r[j]], [b[0] - nx * r[j], b[1] - ny * r[j]], [a[0] - nx * r[i], a[1] - ny * r[i]]])))
  }
  const circulo = (c: P, rad: number) => {
    const m = Math.max(8, Math.min(24, Math.ceil(rad * 6)))
    return aClip(Array.from({ length: m }, (_, k) => [c[0] + rad * Math.cos((2 * Math.PI * k) / m), c[1] + rad * Math.sin((2 * Math.PI * k) / m)] as P))
  }
  pts.forEach((c, i) => {
    if (r[i] < 0.01) return
    // sólo en los extremos y donde la línea cambia de dirección (así no se llenan de círculos las curvas)
    const extremo = !f.cerrada && (i === 0 || i === pts.length - 1)
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]
    const ang = Math.abs(Math.atan2(c[1] - a[1], c[0] - a[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]))
    if (extremo || ang > 0.05) polys.push(circulo(c, r[i]))
  })
  if (!polys.length) return []
  const union = operar(polys, [], ClipperLib.ClipType.ctUnion)
  return aFormas(union, capa).map((x) => ({ ...x, ...(f.grupo ? { grupo: f.grupo } : {}) }))
}

/**
 * Regiones cerradas que forman los trazos y contornos al cruzarse (como el "bote" o el "creador de formas").
 * Cada región es una lista de contornos: el primero es el borde y los demás son huecos (islas adentro).
 */
export function celdasDe(formas: Forma[]): P[][][] {
  const eps = 0.01 * ESC
  const tinta: IP[][] = []
  for (const f of formas) {
    const pts = aplanar(f)
    if (pts.length < 2) continue
    if (f.grosor) {
      for (const c of contornoGrosor(f)) tinta.push(aClip(aplanar(c)))
      continue
    }
    const co = new ClipperLib.ClipperOffset(2, 0.25 * ESC)
    co.AddPaths([aClip(pts)], ClipperLib.JoinType.jtMiter, f.cerrada ? ClipperLib.EndType.etClosedLine : ClipperLib.EndType.etOpenButt)
    const sol: IP[][] = []
    co.Execute(sol, eps)
    tinta.push(...sol)
  }
  if (!tinta.length) return []
  const union = operar(tinta, [], ClipperLib.ClipType.ctUnion)
  const huecos = union.filter((q) => ClipperLib.Clipper.Area(q) < 0)
  const islas = union.filter((q) => ClipperLib.Clipper.Area(q) >= 0)
  return huecos
    .map((h) => {
      const borde = [...h].reverse()
      const dentro = islas.filter((i) => puntoEnPoligono([i[0].X / ESC, i[0].Y / ESC], deClip(borde)))
      // un hueco de la tinta es una isla de espacio libre; las islas de tinta adentro se le restan
      const res = dentro.length ? operar([borde], dentro, ClipperLib.ClipType.ctDifference) : [borde]
      return res.map(deClip)
    })
    .filter((r) => r.length && Math.abs(areaPts(r[0])) > 0.01)
}

/** La región cerrada que contiene al punto, como formas (el contorno y sus huecos). */
export function celdaEn(formas: Forma[], p: P, capa: string): Forma[] {
  for (const r of celdasDe(formas)) {
    if (puntoEnPoligono(p, r[0]) && !r.slice(1).some((h) => puntoEnPoligono(p, h))) return r.map((c) => linea(c, true, capa))
  }
  return []
}

/** Todas las regiones cerradas, una forma por contorno. */
export function regionesDe(formas: Forma[], capa: string): Forma[] {
  return celdasDe(formas).flatMap((r) => r.map((c) => linea(c, true, capa)))
}

/** Une varios polígonos (listas de puntos) en formas cerradas. */
export function unirPoligonos(polys: P[][], capa: string): Forma[] {
  const sujetos = polys.filter((q) => q.length >= 3).map(aClip)
  return sujetos.length ? aFormas(operar(sujetos, [], ClipperLib.ClipType.ctUnion), capa) : []
}

/** Cambia cada trazo con grosor por su contorno cerrado (las demás formas quedan igual). */
export function expandirGrosores(formas: Forma[]): Forma[] {
  return formas.flatMap((f) => (f.grosor ? contornoGrosor(f) : [f]))
}

/**
 * Un punto de semitono viaja como polígono de 10 lados con la MISMA área que el círculo (el motor saca el
 * diámetro del área): miles de puntos con su curva completa harían un archivo de varios MB.
 */
export function puntoLigero(pts: P[], lados = 10): P[] {
  if (pts.length < 3) return pts
  let a2 = 0, cx = 0, cy = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]
    const k = x0 * y1 - x1 * y0
    a2 += k
    cx += (x0 + x1) * k
    cy += (y0 + y1) * k
  }
  const area = Math.abs(a2) / 2
  if (area < 1e-9) return pts
  cx /= 3 * a2
  cy /= 3 * a2
  const radio = Math.sqrt((2 * area) / (lados * Math.sin((2 * Math.PI) / lados)))
  const r3 = (v: number) => Math.round(v * 1000) / 1000
  return Array.from({ length: lados }, (_, i) => [r3(cx + radio * Math.cos((2 * Math.PI * i) / lados)), r3(cy + radio * Math.sin((2 * Math.PI * i) / lados))] as P)
}

/** Lo que se maquina, como dibujo para el CAM 2D o el DXF (capas visibles y que se maquinan). */
export function aDibujo(doc: Pick<Documento, "formas" | "capas">): Dibujo {
  const maquinar = new Set(doc.capas.filter((c) => c.maquinar && c.visible).map((c) => c.id))
  // el CAM reconoce la operación por el nombre de la capa: las capas propias se mandan con su operación
  const operacion = new Map(doc.capas.map((c) => [c.id, operacionDe(c)]))
  const trazos: Trazo[] = expandirGrosores(doc.formas)
    .filter((f) => maquinar.has(f.capa) && f.nodos.length >= 2)
    .map((f) => ({ pts: operacion.get(f.capa) === "semitono" && f.cerrada ? puntoLigero(aplanar(f, 0.002)) : aplanar(f), cerrado: f.cerrada, capa: operacion.get(f.capa) || f.capa }))
  return { trazos, avisos: [], unidades: "mm" }
}

/** Ruta SVG (para la pantalla) en coordenadas del mundo; la vista invierte Y. */
export function rutaSVG(f: Forma): string {
  const n = f.nodos
  if (!n.length) return ""
  const r = (x: number) => Math.round(x * 1000) / 1000
  let d = `M${r(n[0].p[0])} ${r(n[0].p[1])}`
  for (const t of tramos(f)) d += t.c1 ? `C${r(t.c1[0])} ${r(t.c1[1])} ${r(t.c2![0])} ${r(t.c2![1])} ${r(t.p1[0])} ${r(t.p1[1])}` : `L${r(t.p1[0])} ${r(t.p1[1])}`
  return f.cerrada ? `${d}Z` : d
}

/** Revisa un documento leído (de este navegador o de un proyecto guardado). */
export function documentoValido(x: unknown): Documento | null {
  const d = x as Documento
  if (!d || d.version !== 1 || !Array.isArray(d.formas) || !Array.isArray(d.capas) || !d.hoja) return null
  const num = (v: unknown) => typeof v === "number" && Number.isFinite(v)
  const pt = (p: unknown) => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1])
  const restriccionesBuenas = (lista: NonNullable<Documento["restricciones"]>) =>
    lista
            .filter((r) => r && typeof r.id === "string" && ["igualAncho", "igualAlto", "igualTamano", "centrar", "alinear"].includes(r.tipo) && Array.isArray(r.a) && Array.isArray(r.b) && r.a.every((i) => typeof i === "string") && r.b.every((i) => typeof i === "string"))
            .map((r) => ({ id: r.id, tipo: r.tipo, a: r.a, b: r.b, ...(r.modo ? { modo: r.modo } : {}) }))
  const formaBuena = (f: Forma) => f && typeof f.id === "string" && typeof f.capa === "string" && Array.isArray(f.nodos) && f.nodos.length && f.nodos.every((n) => n && pt(n.p) && (!n.a || pt(n.a)) && (!n.b || pt(n.b)))
  const formas = d.formas.filter(formaBuena)
  // varias hojas: de cada hoja guardada se revisa el dibujo; lo demás (relieve, cotas, guías) pasa por la misma revisión al activarla
  const hojasCrudas = d.hojas && Array.isArray(d.hojas.lista) ? d.hojas.lista.filter((h) => h && typeof h.id === "string" && typeof h.nombre === "string").slice(0, 12) : []
  const hojas = hojasCrudas.length > 1
    ? {
        activa: num(d.hojas!.activa) ? Math.min(Math.max(0, Math.round(d.hojas!.activa)), hojasCrudas.length - 1) : 0,
        lista: hojasCrudas.map((h) => ({
          id: h.id.slice(0, 12), nombre: h.nombre.slice(0, 40),
          ...(Array.isArray(h.formas) ? { formas: h.formas.filter(formaBuena) } : {}),
          ...(relieveValido(h.relieve) ? { relieve: relieveValido(h.relieve)! } : {}),
          ...(Array.isArray(h.cotas) ? { cotas: h.cotas.filter((c) => c && typeof c.id === "string" && pt(c.a) && pt(c.b) && num(c.d)).map(limpiarCota) } : {}),
          ...(Array.isArray(h.restricciones) ? { restricciones: restriccionesBuenas(h.restricciones) } : {}),
          ...(Array.isArray(h.guias) ? { guias: h.guias.filter((g) => g && typeof g.id === "string" && (g.eje === "x" || g.eje === "y") && num(g.pos)) } : {}),
        })),
      }
    : null
  const capas = d.capas.filter((c) => c && typeof c.id === "string" && typeof c.nombre === "string")
  if (!capas.length) return null
  return {
    version: 1,
    nombre: typeof d.nombre === "string" ? d.nombre.slice(0, 80) : "Diseño",
    formas,
    ...(hojas ? { hojas } : {}),
    capas,
    hoja: { ancho: num(d.hoja.ancho) ? d.hoja.ancho : 600, alto: num(d.hoja.alto) ? d.hoja.alto : 400, espesor: num(d.hoja.espesor) ? d.hoja.espesor : 18 },
    unidades: d.unidades === "in" ? "in" : "mm",
    ...(relieveValido(d.relieve) ? { relieve: relieveValido(d.relieve) } : {}),
    ...(Array.isArray(d.cotas) ? { cotas: d.cotas.filter((c) => c && typeof c.id === "string" && pt(c.a) && pt(c.b) && num(c.d)).map(limpiarCota) } : {}),
    ...(d.parametros && typeof d.parametros === "object" && !Array.isArray(d.parametros)
      ? { parametros: Object.fromEntries(Object.entries(d.parametros).filter(([k, v]) => k.trim() && k.length <= 30 && num(v) && v > 0)) }
      : {}),
    ...(Array.isArray(d.restricciones) ? { restricciones: restriccionesBuenas(d.restricciones) } : {}),
    ...(Array.isArray(d.guias) ? { guias: d.guias.filter((g) => g && typeof g.id === "string" && (g.eje === "x" || g.eje === "y") && num(g.pos)) } : {}),
  }
}

// ---------------------------------------------------------------------
// Editar vectores: cerrar, partir en un punto, suavizar, distribuir y duplicados
// ---------------------------------------------------------------------

export function contar(formas: Forma[]) {
  return { cerradas: formas.filter((f) => f.cerrada).length, abiertas: formas.filter((f) => !f.cerrada).length }
}

/** Cierra las rutas abiertas con un tramo recto del último punto al primero. */
export function cerrarRutas(formas: Forma[]): Forma[] {
  return formas.map((f) => {
    if (f.cerrada || f.nodos.length < 3) return f
    const n = f.nodos.map(copiaNodo)
    const a = n[0], z = n[n.length - 1]
    if (Math.hypot(a.p[0] - z.p[0], a.p[1] - z.p[1]) < 1e-6) {
      n.pop()
      if (z.a) n[0] = { ...n[0], a: z.a }
    }
    return { ...f, nodos: n, cerrada: true }
  })
}

/** Corta la forma en el punto de su línea más cercano a p (tijeras). Cerrada: queda abierta ahí. */
export function partirEnPunto(f: Forma, p: P): Forma[] {
  const q = puntoMasCercano(f, p)
  const casiInicio = q.u < 1e-3, casiFin = q.u > 1 - 1e-3
  let g = f, i = q.tramo
  if (casiFin) i = (q.tramo + 1) % f.nodos.length
  else if (!casiInicio) {
    g = insertarNodo(f, q.tramo, q.u)
    i = q.tramo + 1
  }
  return partirEnNodo(g, i)
}

/** Suaviza todos los nodos (curvas que pasan por los mismos puntos). */
export function suavizarForma(f: Forma): Forma {
  let g = f
  for (let i = 0; i < f.nodos.length; i++) {
    if (!g.cerrada && (i === 0 || i === g.nodos.length - 1)) continue
    g = suavizarNodo(g, i)
  }
  return g
}

/** Reparte las formas (o grupos) con el mismo espacio entre ellas, de la primera a la última. */
export function distribuir(formas: Forma[], eje: "x" | "y"): Forma[] {
  const bloques = agruparPorGrupo(formas).map((b) => ({ b, c: cajaDe(b)! })).filter((x) => x.c)
  if (bloques.length < 3) return formas
  const lo = eje === "x" ? "x0" : "y0", hi = eje === "x" ? "x1" : "y1"
  bloques.sort((a, b) => a.c[lo] - b.c[lo])
  const total = bloques.reduce((t, x) => t + (x.c[hi] - x.c[lo]), 0)
  const espacio = (bloques[bloques.length - 1].c[hi] - bloques[0].c[lo] - total) / (bloques.length - 1)
  let pos = bloques[0].c[lo]
  const out: Forma[] = []
  for (const x of bloques) {
    const d = pos - x.c[lo]
    out.push(...x.b.map((f) => (eje === "x" ? mover(f, d, 0) : mover(f, 0, d))))
    pos += x.c[hi] - x.c[lo] + espacio
  }
  return out
}

/** Ids de las formas repetidas (misma línea encima de otra, como deja un DXF exportado dos veces). */
export function duplicados(formas: Forma[], tol = 0.05): string[] {
  const firma = (f: Forma) => {
    const pts = aplanar(f, 0.1)
    const c = cajaDe([f])!
    return `${f.cerrada ? 1 : 0}|${pts.length}|${[c.x0, c.y0, c.x1, c.y1].map((v) => Math.round(v / tol)).join(",")}|${Math.round(Math.abs(areaPts(pts)) / (tol * 10))}`
  }
  const vistos = new Set<string>()
  const fuera: string[] = []
  for (const f of formas) {
    const k = firma(f)
    if (vistos.has(k)) fuera.push(f.id)
    else vistos.add(k)
  }
  return fuera
}

/**
 * Plantilla (stencil): en cada figura con huecos (la O, la A, el 8…) la isla de adentro se caería al
 * cortar. Se abren puentes de "puente" mm de ancho arriba y abajo del hueco para que la isla quede
 * sujeta al material. Las figuras sin huecos pasan igual. Los huecos son las figuras que quedan
 * dentro de otra (profundidad impar).
 */
/** angulo: dirección del puente en grados (0 = vertical, 90 = horizontal). */
export function plantillaStencil(formas: Forma[], puente: number, angulo = 0): Forma[] {
  const cerradas = formas.filter((f) => f.cerrada && f.nodos.length >= 2)
  const pts = cerradas.map((f) => aplanar(f))
  const area = pts.map((p) => Math.abs(areaPts(p)))
  const padres = pts.map((p, i) => {
    // contenedores = figuras que tienen adentro un punto de esta
    const cont: number[] = []
    for (let j = 0; j < pts.length; j++) if (j !== i && area[j] > area[i] && puntoEnPoligono(p[0], pts[j])) cont.push(j)
    return cont
  })
  const profundidad = padres.map((c) => c.length)
  const inmediato = (i: number) => padres[i].slice().sort((a, b) => area[a] - area[b])[0] // el contenedor más chico
  const salida: Forma[] = []
  const w = Math.max(0.2, puente)
  cerradas.forEach((f, i) => {
    if (profundidad[i] % 2 === 1) return // los huecos se tratan con su figura
    const huecos = cerradas.map((_, j) => j).filter((j) => profundidad[j] === profundidad[i] + 1 && padres[j].length && inmediato(j) === i)
    if (!huecos.length) return void salida.push(copiaForma(f, true))
    let tinta = poligonosDe([f])
    for (const j of huecos) tinta = operar(tinta, poligonosDe([cerradas[j]]), ClipperLib.ClipType.ctXor)
    const caja = cajaDe([f])!
    const rad = (angulo * Math.PI) / 180
    const nx = Math.cos(rad), ny = Math.sin(rad)
    const largo = Math.hypot(caja.x1 - caja.x0, caja.y1 - caja.y0) + 2
    const xs: number[] = []
    const cortes: Forma[] = []
    for (const j of huecos) {
      const b = cajaDe([cerradas[j]])!
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2
      const s = cx * nx + cy * ny // posición del puente de lado a lado: dos huecos en la misma línea comparten puente
      if (xs.some((x) => Math.abs(x - s) < w)) continue
      xs.push(s)
      // el corte pasa por el centro del hueco y se centra a lo largo de la figura entera
      const dx = -ny, dy = nx
      const t = ((caja.x0 + caja.x1) / 2 - cx) * dx + ((caja.y0 + caja.y1) / 2 - cy) * dy
      const mx = cx + dx * t, my = cy + dy * t
      cortes.push(girar(rectangulo(mx - w / 2, my - largo / 2, w, largo), rad, [mx, my]))
    }
    salida.push(...aFormas(operar(tinta, poligonosDe(cortes), ClipperLib.ClipType.ctDifference), f.capa))
  })
  return salida
}

/** ¿Alguna de las figuras cerradas tiene otra adentro (un hueco)? */
export function tieneHuecos(formas: Forma[]): boolean {
  const cerradas = formas.filter((f) => f.cerrada && f.nodos.length >= 2).map((f) => aplanar(f))
  return cerradas.some((p, i) => cerradas.some((q, j) => j !== i && Math.abs(areaPts(q)) > Math.abs(areaPts(p)) && puntoEnPoligono(p[0], q)))
}
