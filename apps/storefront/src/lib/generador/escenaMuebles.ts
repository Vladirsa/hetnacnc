// Escena del Estudio de Muebles: una pared con muebles puestos en fila, como en
// un programa de cocinas. Cada mueble es un modelo de la biblioteca
// (bibliotecaCocina) con sus medidas; los de piso (bajos, columnas, muebles de
// la casa) van en una fila y los de pared (altos) en otra, de izquierda a
// derecha, pegados a la pared. Sobre los bajos de cocina seguidos va una
// cubierta corrida.
//
// Ejes como el resto del generador (mm): X a lo ancho, Y a lo hondo (0 = frente
// del mueble más hondo; la pared queda en y = fondo de la escena), Z alto.

import { MODELOS_COCINA, opcionesModelo, type ModeloCocina } from "./bibliotecaCocina"
import type { TableroC } from "./componentes"
import { gabinete, type Frente } from "./gabinete"

export type ItemEscena = {
  id: string
  modelo: string // id de MODELOS_COCINA o HUECO
  ancho: number
  alto: number
  fondo: number
  frente?: Frente
  repisas?: number
  cajones?: number
}

export type Fila = "piso" | "pared"
export type CajaItem = { lo: [number, number, number]; hi: [number, number, number] }

export type OpcionesEscena = {
  grosor: number
  alturaAltos: number // de dónde salen los altos (su piso), desde el suelo
  cubierta: boolean
  gCubierta: number
}

// alto de referencia de los altos (los más chicos se alinean arriba con éste)
const ALTO_ALTOS = 720

export const ESCENA_INICIO: OpcionesEscena = { grosor: 16, alturaAltos: 1450, cubierta: true, gCubierta: 28 }

// espacio vacío (para el refri, la estufa o una ventana): no lleva tableros
export const HUECO = "hueco"
export const MODELO_HUECO: ModeloCocina = { id: HUECO, nombre: "Espacio libre", grupo: "Bajos", base: "bajo", medidas: { ancho: 600, alto: 720, fondo: 560 }, receta: {} }

export const modeloDe = (id: string) => (id === HUECO ? MODELO_HUECO : MODELOS_COCINA.find((m) => m.id === id))
export const filaDe = (it: Pick<ItemEscena, "modelo">): Fila => (modeloDe(it.modelo)?.base === "alto" ? "pared" : "piso")

let ultimoId = 0
export const idNuevo = () => `i${Date.now().toString(36)}${(ultimoId++).toString(36)}`

/** Mueble nuevo con las medidas de inicio de su modelo. */
export function itemNuevo(modelo: string): ItemEscena | null {
  const m = modeloDe(modelo)
  if (!m) return null
  return { id: idNuevo(), modelo, ...m.medidas }
}

/** Cocina de inicio: dos bajos y su par de altos. */
export function escenaInicio(): ItemEscena[] {
  return ["cajonera-3", "fregadero", "bajo-2p", "alto-1p", "alto-2p", "alto-2p"].map((id) => itemNuevo(id)!).map((it, i) => ({ ...it, ancho: [600, 800, 800, 600, 800, 800][i] }))
}

export type Escena = {
  tableros: TableroC[]
  avisos: string[]
  cajas: Record<string, CajaItem> // por id del mueble
  prefijo: Record<string, string> // por id: con qué empiezan los nombres de sus tableros
  largo: { piso: number; pared: number }
  fondoPared: number // y de la pared
}

const r1 = (v: number) => Math.round(v * 10) / 10

export function armarEscena(items: ItemEscena[], o: OpcionesEscena = ESCENA_INICIO): Escena {
  const avisos: string[] = []
  const tableros: TableroC[] = []
  const cajas: Record<string, CajaItem> = {}
  const prefijo: Record<string, string> = {}
  // la pared va detrás del mueble más hondo
  const W = Math.max(300, ...items.map((it) => it.fondo || 0))
  const x = { piso: 0, pared: 0 }
  // bajos de cocina seguidos (para la cubierta): [x0, x1, alto, fondo]
  const bajos: { x0: number; x1: number; alto: number; fondo: number; corrido: boolean }[] = []
  let n = 0
  // tramos del piso ocupados por muebles que suben más que el piso de los altos
  // (primero se acomoda el piso, para que un alto vea también las columnas que van después en la lista)
  const altas: [number, number][] = []
  let xp = 0
  for (const it of items) {
    const md = modeloDe(it.modelo)
    if (!md || filaDe(it) !== "piso") continue
    const ancho = Math.max(150, Math.min(1200, it.ancho || md.medidas.ancho))
    if (it.modelo !== HUECO && it.alto > o.alturaAltos) altas.push([xp, xp + ancho])
    xp += ancho
  }
  const saltarColumnas = (xa: number, ancho: number) => {
    let x1 = xa
    for (let k = 0; k < 20; k++) {
      const c = altas.find(([a, b]) => x1 < b - 0.5 && x1 + ancho > a + 0.5)
      if (!c) break
      x1 = c[1]
    }
    return x1
  }
  for (const it of items) {
    const m = modeloDe(it.modelo)
    if (!m) continue
    const fila = filaDe(it)
    // un alto no se cuelga donde hay una columna (alacena, ropero…) que sube hasta su altura
    if (fila === "pared") x.pared = saltarColumnas(x.pared, Math.max(150, Math.min(1200, it.ancho || m.medidas.ancho)))
    const x0 = x[fila]
    const ancho = Math.max(150, Math.min(1200, it.ancho || m.medidas.ancho))
    if (it.modelo === HUECO) {
      cajas[it.id] = { lo: [x0, W - it.fondo, fila === "pared" ? o.alturaAltos : 0], hi: [x0 + ancho, W, (fila === "pared" ? o.alturaAltos : 0) + it.alto] }
      x[fila] += ancho
      if (fila === "piso") bajos.push({ x0, x1: x0 + ancho, alto: 0, fondo: 0, corrido: false })
      continue
    }
    n++
    const op = opcionesModelo(m, { ancho, alto: it.alto, fondo: it.fondo }, o.grosor)
    if (it.frente) op.frente = it.frente
    if (it.repisas !== undefined) op.repisas = it.repisas
    if (it.cajones !== undefined) op.cajones = it.cajones
    const g = gabinete(op)
    const pre = `M${n}`
    prefijo[it.id] = `${pre} `
    for (const a of g.avisos) avisos.push(`${pre} ${m.nombre}: ${a}`)
    // los altos chicos (abatible, sobre el refri) se alinean arriba con los de 720
    const dx = x0, dy = W - op.fondo, dz = fila === "pared" ? o.alturaAltos + Math.max(0, ALTO_ALTOS - op.alto) : 0
    const lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity]
    for (const b of g.tableros) {
      const t = { ...b, nombre: `${pre} ${m.nombre}: ${b.nombre}`, x0: r1(b.x0 + dx), x1: r1(b.x1 + dx), y0: r1(b.y0 + dy), y1: r1(b.y1 + dy), z0: r1(b.z0 + dz), z1: r1(b.z1 + dz) }
      tableros.push(t)
      lo[0] = Math.min(lo[0], t.x0), lo[1] = Math.min(lo[1], t.y0), lo[2] = Math.min(lo[2], t.z0)
      hi[0] = Math.max(hi[0], t.x1), hi[1] = Math.max(hi[1], t.y1), hi[2] = Math.max(hi[2], t.z1)
    }
    cajas[it.id] = { lo, hi }
    x[fila] += op.ancho
    if (fila === "piso") {
      bajos.push({ x0, x1: x0 + op.ancho, alto: op.alto, fondo: op.fondo, corrido: m.grupo === "Bajos" })
    }
  }

  // cubierta corrida sobre bajos de cocina seguidos y de la misma altura
  if (o.cubierta) {
    const tramos: { a: number; b: number; alto: number; fondo: number; cortes: number[] }[] = []
    for (const b of bajos) {
      const ult = tramos[tramos.length - 1]
      if (!b.corrido) continue
      if (ult && Math.abs(ult.b - b.x0) < 0.5 && ult.alto === b.alto) {
        ult.cortes.push(ult.b)
        ult.b = b.x1
        ult.fondo = Math.max(ult.fondo, b.fondo)
      } else tramos.push({ a: b.x0, b: b.x1, alto: b.alto, fondo: b.fondo, cortes: [] })
    }
    let k = 0
    const partes: { a: number; b: number; alto: number; fondo: number }[] = []
    const partir = (t: (typeof tramos)[number], a: number, b: number) => {
      if (b - a <= 2440) return partes.push({ a, b, alto: t.alto, fondo: t.fondo })
      const posibles = t.cortes.filter((c) => c > a + 1 && c < b - 1 && c - a <= 2440)
      if (!posibles.length) return partes.push({ a, b, alto: t.alto, fondo: t.fondo })
      const c = posibles.sort((p, q) => Math.abs(p - (a + b) / 2) - Math.abs(q - (a + b) / 2))[0]
      partir(t, a, c)
      partir(t, c, b)
    }
    for (const t of tramos) partir(t, t.a, t.b)
    if (partes.length > tramos.length) avisos.push(`La cubierta se parte en ${partes.length} piezas en la unión de los muebles: se juntan con tornillo de unión para cubierta y silicón.`)
    for (const p of partes) {
      k++
      if (p.b - p.a > 2440) avisos.push(`Una cubierta mide ${Math.round(p.b - p.a)} mm y no cabe en un tablero de 2440: pide una de 3050 mm.`)
      // sale 20 mm al frente de las puertas
      const y0 = W - p.fondo - o.grosor - 20
      tableros.push({ nombre: partes.length > 1 ? `Cubierta ${k}` : "Cubierta", plano: "horizontal", rol: "cubierta", material: "encino", x0: r1(p.a), x1: r1(p.b), y0: r1(y0), y1: W, z0: p.alto, z1: p.alto + o.gCubierta })
    }
  }
  const zCub = Math.max(0, ...bajos.filter((b) => b.corrido).map((b) => b.alto)) + (o.cubierta ? o.gCubierta : 0)
  if (items.some((it) => filaDe(it) === "pared") && bajos.some((b) => b.corrido) && o.alturaAltos < zCub + 450)
    avisos.push("Los altos quedan muy cerca de la cubierta: súbelos (lo común es dejar 600 mm).")
  return { tableros, avisos, cajas, prefijo, largo: { piso: x.piso, pared: x.pared }, fondoPared: W }
}

/** Mueble (id) al que pertenece un tablero, por el prefijo de su nombre. */
export function itemDeNombre(e: Escena, nombre: string): string | null {
  for (const [id, p] of Object.entries(e.prefijo)) if (nombre.startsWith(p)) return id
  return null
}
