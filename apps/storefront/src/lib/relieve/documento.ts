// El relieve guardado DENTRO del diseño: la lista de pasos (qué forma se levanta, con qué perfil
// y en qué orden) viaja con los vectores. Cambias un vector o un número y el relieve se recalcula.
// Sin imports de geometría a propósito: lib/disenador/geometria.ts usa este archivo.
import { COMBINAR, type Combinar, PERFILES, type Perfil } from "./relieve"

/** Un paso: levanta la forma (o grupo) "id" con su perfil. El orden de la lista es el orden en que se combinan. */
export type PasoRelieve = {
  id: string
  perfil: Perfil
  altura: number
  angulo: number
  base: number
  combinar: Combinar
  usar: boolean
  tope?: number
  inclinacion?: number
  rumbo?: number
}
export type RelieveDoc = { pasos: PasoRelieve[]; suavizado: number; molde: boolean }

export const PASO_INICIO: Omit<PasoRelieve, "id"> = { perfil: "domo", altura: 6, angulo: 45, base: 0, combinar: "sumar", usar: true }
export const RELIEVE_VACIO: RelieveDoc = { pasos: [], suavizado: 1, molde: false }

const n = (v: unknown, min: number, max: number, def: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def)

/** Limpia un relieve leído de un archivo o del navegador. Devuelve undefined si no hay nada útil. */
export function relieveValido(x: unknown): RelieveDoc | undefined {
  const r = x as RelieveDoc
  if (!r || !Array.isArray(r.pasos)) return undefined
  const vistos = new Set<string>()
  const pasos: PasoRelieve[] = []
  for (const p of r.pasos.slice(0, 500)) {
    if (!p || typeof p.id !== "string" || vistos.has(p.id)) continue
    vistos.add(p.id)
    pasos.push({
      id: p.id,
      perfil: PERFILES.some((q) => q.id === p.perfil) ? p.perfil : "domo",
      altura: n(p.altura, 0.1, 200, 6),
      angulo: n(p.angulo, 1, 89, 45),
      base: n(p.base, 0, 200, 0),
      combinar: COMBINAR.some((q) => q.id === p.combinar) ? p.combinar : "sumar",
      usar: p.usar !== false,
      tope: n(p.tope, 0, 200, 0),
      inclinacion: n(p.inclinacion, 0, 60, 0),
      rumbo: n(p.rumbo, 0, 360, 0),
    })
  }
  return { pasos, suavizado: n(r.suavizado, 0, 6, 1), molde: r.molde === true }
}
