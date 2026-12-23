// Escribir la medida exacta después de jalar una pieza en el 3D (como en SketchUp: jalas, sueltas
// y tecleas el número). Se rehace el jalón desde cómo estaba el mueble antes de empezar.
import type { TableroC } from "./componentes"
import { type Eje, empujar, hi, lo } from "./editorTableros"
import { empujarConVecinas } from "./vecinas"

export type Jalon = {
  antes: TableroC[]
  i: number
  eje: Eje
  lado: 0 | 1
  /** se movió el tablero completo (cara grande) o sólo se estiró una orilla */
  completa: boolean
  siguen: boolean
}

export function despuesDeJalar(j: Jalon, delta: number): TableroC[] {
  if (!delta) return j.antes
  return j.completa && j.siguen ? empujarConVecinas(j.antes, j.i, delta) : empujar(j.antes, j.i, j.eje, j.lado, delta)
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Lo que dice el cuadro: cuánto se movió el tablero o cuánto mide ya estirado. */
export function medidaJalada(j: Jalon, tras: TableroC[]): { valor: number; nombre: string } {
  const a = j.antes[j.i], b = tras[j.i]
  return { valor: r1(j.completa ? Math.abs(lo(b, j.eje) - lo(a, j.eje)) : hi(b, j.eje) - lo(b, j.eje)), nombre: b.nombre }
}

/**
 * Lo escrito, convertido en cuánto jalar. Al mover, el número va hacia donde se jaló (con menos,
 * al revés). Al estirar, es la medida final de la pieza. null si no se entiende.
 */
export function deltaDeMedida(j: Jalon & { tras: TableroC[] }, texto: string): number | null {
  const n = Number(texto.replace(/mm/i, "").replace(",", ".").trim() || NaN)
  if (!Number.isFinite(n) || Math.abs(n) > 6000) return null
  const a = j.antes[j.i], b = j.tras[j.i]
  if (j.completa) return n * (Math.sign(lo(b, j.eje) - lo(a, j.eje)) || 1)
  if (n < 20) return null
  const crece = n - (hi(a, j.eje) - lo(a, j.eje))
  return j.lado === 1 ? crece : -crece
}
