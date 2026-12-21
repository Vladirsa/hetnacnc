// Interior del mueble con la mano: subir y bajar repisas, recorrer divisiones y poner una repisa
// más, tomándolas de su orilla en el 3D. Aquí va sólo la geometría (mm del mueble: x = ancho,
// y = fondo, z = alto) y el cambio que hay que hacerle al diseño; el 3D pone el dedo.
//
// Una repisa movible descansa en los pines del sistema 32: se acomoda en el barreno más cercano,
// que es donde de verdad va a quedar. Una repisa fija se pone donde se quiera.

import type { MuebleCompleto, PiezaMueble } from "@/lib/generador/componentes"

import { type EstadoMueble, admiteInterior, armar, plantillaDe } from "./estudio"

type Pt = [number, number, number]

export const REGLAS_INTERIOR = {
  claroMin: 60, // mm libres, como mínimo, entre una repisa y lo que tenga arriba o abajo
  seccionMin: 100, // mm libres, como mínimo, a cada lado de una división
  paso: 5, // mm: de cuánto en cuánto se mueve lo que no va en pines
}

export type Movible = {
  tipo: "repisa" | "division"
  /** cuál es (0 = la de más abajo o la de más a la izquierda) */
  k: number
  /** eje en que se mueve: 0 = ancho, 2 = alto */
  eje: 0 | 2
  /** dónde está: cara de abajo de la repisa, o centro de la división */
  valor: number
  min: number
  max: number
  /** alturas permitidas (repisa sobre pines) */
  topes?: number[]
  /** espacio libre a cada lado, con la pieza donde está */
  libre: [number, number]
  /** orilla del frente, de donde se toma */
  borde: [Pt, Pt]
  /** piezas que se mueven juntas (la misma repisa en cada sección) */
  piezas: number[]
}

const RE_REPISA = /^Repisa(?: movible)?(?: (\d+))?(?: \(hueco \d+\))?$/
const RE_DIVISION = /^División (\d+)$/
const r1 = (v: number) => Math.round(v * 10) / 10

const caja = (p: PiezaMueble) => {
  const us = p.contorno.map((q) => q[0]), vs = p.contorno.map((q) => q[1])
  return { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) }
}
const numeroRepisa = (p: PiezaMueble) => {
  const x = p.plano === "horizontal" ? RE_REPISA.exec(p.nombre) : null
  return x ? Number(x[1] || 1) - 1 : null
}
const numeroDivision = (p: PiezaMueble) => {
  const x = p.plano === "lateral" ? RE_DIVISION.exec(p.nombre) : null
  return x ? Number(x[1]) - 1 : null
}

/** Altura (cara de abajo) de cada repisa y centro de cada división, como quedaron en el mueble armado. */
export function posiciones(m: MuebleCompleto): { repisas: number[]; divisiones: number[] } {
  const repisas: number[] = [], divisiones: number[] = []
  for (const p of m.piezas) {
    const k = numeroRepisa(p), d = numeroDivision(p)
    if (k !== null) repisas[k] = r1(p.desfase)
    if (d !== null) divisiones[d] = r1(p.desfase + p.grosor / 2)
  }
  return { repisas, divisiones }
}

/** Alturas donde puede descansar una repisa movible: encima de cada pin de los costados. */
function alturasDePines(m: MuebleCompleto): number[] {
  const c = m.piezas.find((p) => p.nombre === "Costado izquierdo")
  return [...new Set((c?.barrenos || []).filter((b) => b.tipo === "soporte-repisa").map((b) => r1(b.v + b.d / 2)))].sort((a, b) => a - b)
}

/** Piso y techo del hueco donde vive una repisa a esa altura (sin contar las otras repisas que se mueven). */
function hueco(m: MuebleCompleto, z: number, g: number) {
  let piso = 0, techo = m.medidas.alto
  for (const p of m.piezas) {
    if (p.plano !== "horizontal" || p.rol === "cajon" || numeroRepisa(p) !== null) continue
    if (p.desfase + p.grosor <= z + 0.5) piso = Math.max(piso, p.desfase + p.grosor)
    else if (p.desfase >= z + g - 0.5) techo = Math.min(techo, p.desfase)
  }
  return { piso, techo }
}

/** ¿Esta pieza se puede mover con la mano? Con todo lo que el 3D necesita para hacerlo (o null). */
export function movibleDe(e: EstadoMueble, m: MuebleCompleto, indice: number | null): Movible | null {
  const p = indice === null ? undefined : m.piezas[indice]
  if (!p || !admiteInterior(e)) return null
  const g = p.grosor, c = caja(p), pos = posiciones(m)
  const k = numeroRepisa(p)
  if (k !== null) {
    const valor = pos.repisas[k], h = hueco(m, valor, g)
    const abajo = k > 0 ? pos.repisas[k - 1] + g : h.piso, arriba = k < pos.repisas.length - 1 ? pos.repisas[k + 1] : h.techo
    const min = Math.min(valor, abajo + REGLAS_INTERIOR.claroMin), max = Math.max(valor, arriba - g - REGLAS_INTERIOR.claroMin)
    const topes = e.repisasMovibles ? alturasDePines(m).filter((z) => z >= min && z <= max) : []
    const z = p.desfase + g / 2
    return {
      tipo: "repisa", k, eje: 2, valor, min, max,
      ...(topes.length ? { topes } : {}),
      libre: [valor - abajo, arriba - valor - g],
      borde: [[c.u0, c.v0, z], [c.u1, c.v0, z]],
      piezas: m.piezas.flatMap((x, i) => (numeroRepisa(x) === k ? [i] : [])),
    }
  }
  const d = numeroDivision(p)
  if (d === null) return null
  const izq = m.piezas.find((x) => x.nombre === "Costado izquierdo"), der = m.piezas.find((x) => x.nombre === "Costado derecho")
  if (!izq || !der) return null
  const valor = pos.divisiones[d]
  const a = d > 0 ? pos.divisiones[d - 1] + g / 2 : izq.desfase + izq.grosor, b = d < pos.divisiones.length - 1 ? pos.divisiones[d + 1] - g / 2 : der.desfase
  const x = p.desfase + g / 2
  return {
    tipo: "division", k: d, eje: 0, valor,
    min: Math.min(valor, a + REGLAS_INTERIOR.seccionMin + g / 2), max: Math.max(valor, b - REGLAS_INTERIOR.seccionMin - g / 2),
    libre: [valor - g / 2 - a, b - valor - g / 2],
    borde: [[x, c.u0, c.v0], [x, c.u0, c.v1]],
    piezas: [indice!],
  }
}

/** A dónde llega la pieza si se le empuja `delta` mm: dentro de sus topes y, sobre pines, en el pin más cercano. */
export function llegaA(mv: Movible, delta: number, fino = false): number {
  const v = Math.max(mv.min, Math.min(mv.max, mv.valor + delta))
  if (mv.topes) return mv.topes.reduce((a, z) => (Math.abs(z - v) < Math.abs(a - v) ? z : a), mv.valor)
  const paso = fino ? 1 : REGLAS_INTERIOR.paso
  return Math.max(mv.min, Math.min(mv.max, Math.abs(delta) < paso / 2 ? mv.valor : Math.round(v / paso) * paso))
}

/** Un paso hacia arriba/derecha (+1) o abajo/izquierda (−1): el pin que sigue, o 5 mm. */
export function pasoDe(mv: Movible, signo: 1 | -1): number {
  if (!mv.topes) return llegaA(mv, signo * REGLAS_INTERIOR.paso)
  const siguientes = mv.topes.filter((z) => (z - mv.valor) * signo > 0.5)
  return siguientes.length ? (signo > 0 ? Math.min(...siguientes) : Math.max(...siguientes)) : mv.valor
}

/** El cambio al diseño para dejar la pieza en `a` (mm). */
export function mover(m: MuebleCompleto, mv: Movible, a: number): Partial<EstadoMueble> {
  const pos = posiciones(m)
  const lista = (mv.tipo === "repisa" ? pos.repisas : pos.divisiones).map((v, i) => (i === mv.k ? r1(a) : v))
  return mv.tipo === "repisa" ? { repisas: lista.length, repisasEn: lista } : { divisiones: lista.length, divisionesEn: lista }
}

/** Quitar una repisa o una división; las demás se quedan donde están. */
export function quitar(m: MuebleCompleto, mv: Movible): Partial<EstadoMueble> {
  const pos = posiciones(m)
  const lista = (mv.tipo === "repisa" ? pos.repisas : pos.divisiones).filter((_, i) => i !== mv.k)
  if (mv.tipo === "repisa") return { repisas: lista.length, repisasEn: lista.length ? lista : undefined }
  return { divisiones: lista.length || undefined, divisionesEn: lista.length ? lista : undefined }
}

/** ¿Se le puede poner otra repisa? (la plantilla tiene un máximo) */
export const cabeOtraRepisa = (e: EstadoMueble): boolean => admiteInterior(e) && e.frente !== "cajones" && e.repisas < (plantillaDe(e.plantilla).limites.repisas?.max ?? 0)

/**
 * Una repisa más: a la altura `z` si se tocó un punto y ahí cabe; si no, a la mitad del claro más
 * grande. Regresa el cambio y qué pieza es la nueva, o null si ya no cabe ninguna.
 */
export function ponerRepisa(e: EstadoMueble, m: MuebleCompleto, z?: number): { cambio: Partial<EstadoMueble>; indice: number } | null {
  if (!cabeOtraRepisa(e)) return null
  const g = m.piezas.find((p) => p.nombre === "Piso")?.grosor ?? e.grosor
  const zs = posiciones(m).repisas
  // el hueco de las repisas empieza en el piso del mueble y acaba en lo primero que haya arriba
  const suelo = m.piezas.find((p) => p.nombre === "Piso")
  if (!suelo) return null
  const h = hueco(m, suelo.desfase + g, 1)
  const cortes = [h.piso, ...zs.flatMap((v) => [v, v + g]), h.techo]
  const claros: [number, number][] = []
  for (let i = 0; i < cortes.length; i += 2) claros.push([cortes[i] + REGLAS_INTERIOR.claroMin, cortes[i + 1] - g - REGLAS_INTERIOR.claroMin])
  const buenos = claros.filter(([a, b]) => b >= a)
  if (!buenos.length) return null
  const tocado = z === undefined ? undefined : buenos.find(([a, b]) => z >= a - REGLAS_INTERIOR.claroMin && z <= b + g + REGLAS_INTERIOR.claroMin)
  const claro = tocado || buenos.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a))
  const nueva = Math.round(tocado ? Math.max(claro[0], Math.min(claro[1], z! - g / 2)) : (claro[0] + claro[1]) / 2)
  const lista = [...zs, nueva].sort((a, b) => a - b)
  const k = lista.indexOf(nueva)
  let cambio: Partial<EstadoMueble> = { repisas: lista.length, repisasEn: lista }
  let mueble = armar({ ...e, ...cambio }).mueble
  const cual = () => mueble.piezas.findIndex((p) => numeroRepisa(p) === k)
  // sobre pines: queda en el barreno más cercano
  const mv = movibleDe({ ...e, ...cambio }, mueble, cual())
  if (mv?.topes) {
    cambio = mover(mueble, mv, mv.topes.reduce((a, t) => (Math.abs(t - mv.valor) < Math.abs(a - mv.valor) ? t : a)))
    mueble = armar({ ...e, ...cambio }).mueble
  }
  const indice = cual()
  return indice < 0 || posiciones(mueble).repisas.length !== lista.length ? null : { cambio, indice }
}
