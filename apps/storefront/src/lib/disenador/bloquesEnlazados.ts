// Bloques enlazados: varias copias de un mismo bloque que se actualizan juntas.
// Cada copia es un grupo de formas que llevan `inst: { b: idDelBloque }`.
import { cajaDe, centro, copiaForma, mover, nuevoId, type Forma, type P } from "./geometria"

/** Copias de un bloque dentro del diseño: id de grupo → sus formas. */
export function copiasDe(formas: Forma[], bloqueId: string): Map<string, Forma[]> {
  const m = new Map<string, Forma[]>()
  for (const f of formas) {
    if (f.inst?.b !== bloqueId || !f.grupo) continue
    if (!m.has(f.grupo)) m.set(f.grupo, [])
    m.get(f.grupo)!.push(f)
  }
  return m
}

/** Pone una copia enlazada del bloque con su centro en (cx, cy). Toda la copia es un grupo. */
export function colocarEnlazado(maestro: Forma[], bloqueId: string, [cx, cy]: P, capaValida: (id: string) => boolean, capaPorDefecto: string): Forma[] {
  const grupo = nuevoId()
  return maestro.map((f) => ({ ...mover(copiaForma(f, true), cx, cy), capa: capaValida(f.capa) ? f.capa : capaPorDefecto, grupo, inst: { b: bloqueId } }))
}

/** El bloque que representa una selección: todas sus formas son de una sola copia enlazada. */
export function copiaDeSeleccion(formas: Forma[], sel: Forma[]): { bloque: string; grupo: string } | null {
  if (!sel.length) return null
  const b = sel[0].inst?.b
  const g = sel[0].grupo
  if (!b || !g) return null
  return sel.every((f) => f.inst?.b === b && f.grupo === g) ? { bloque: b, grupo: g } : null
}

/**
 * Toma la copia `grupo` como la versión buena y la aplica a las demás copias del mismo bloque
 * (cada una conserva su centro). Devuelve el bloque nuevo (centrado en 0,0) y las formas del diseño.
 */
export function aplicarCopiaAlBloque(formas: Forma[], grupo: string): { bloque: string; maestro: Forma[]; formas: Forma[]; otras: number } | null {
  const mia = formas.filter((f) => f.grupo === grupo && f.inst)
  if (!mia.length) return null
  const bloque = mia[0].inst!.b
  const caja = cajaDe(mia)
  if (!caja) return null
  const [cx, cy] = centro(caja)
  const maestro = mia.map((f) => {
    const { grupo: _g, inst: _i, ...resto } = mover(copiaForma(f, true), -cx, -cy)
    return resto as Forma
  })
  const otras = [...copiasDe(formas, bloque).entries()].filter(([g]) => g !== grupo)
  if (!otras.length) return { bloque, maestro, formas, otras: 0 }
  const quitar = new Set(otras.map(([g]) => g))
  const resto = formas.filter((f) => !(f.grupo && quitar.has(f.grupo) && f.inst?.b === bloque))
  const nuevas: Forma[] = []
  for (const [g, fs] of otras) {
    const c = cajaDe(fs)
    if (!c) continue
    const [x, y] = centro(c)
    const capas = new Set(formas.map((f) => f.capa))
    nuevas.push(...maestro.map((f) => ({ ...mover(copiaForma(f, true), x, y), capa: capas.has(f.capa) ? f.capa : fs[0].capa, grupo: g, inst: { b: bloque } })))
  }
  return { bloque, maestro, formas: [...resto, ...nuevas], otras: otras.length }
}

/** Quita el enlace (las formas quedan como están, agrupadas). */
export const soltarEnlace = (f: Forma): Forma => {
  const { inst: _i, ...resto } = f
  return resto as Forma
}
