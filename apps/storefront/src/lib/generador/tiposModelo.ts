// Segundo filtro de la biblioteca de Cuarto completo: dentro de cada pestaña
// (Cocina, Closet…) se escoge por cómo es el mueble. El tipo sale de la receta
// del modelo, no de una lista aparte: un modelo nuevo entra solo a su filtro.
import type { ModeloCocina } from "./bibliotecaCocina"

export const TIPOS_MODELO = [
  { id: "puertas", nombre: "Puertas" },
  { id: "cajones", nombre: "Cajones" },
  { id: "abiertos", nombre: "Abiertos" },
  { id: "colgar", nombre: "Para colgar" },
  { id: "esquineros", nombre: "Esquineros" },
] as const
export type TipoModelo = (typeof TIPOS_MODELO)[number]["id"]

/** Un mueble puede ser de varios tipos: un bajo de cajón y puertas sale en los dos filtros. */
export function tiposDeModelo(m: ModeloCocina): TipoModelo[] {
  const { frente = "puertas", colgador, cajonesInternos = 0 } = m.receta
  const es: TipoModelo[] = []
  if (/puerta|abatible/.test(frente)) es.push("puertas")
  if (/cajon/.test(frente) || cajonesInternos > 0) es.push("cajones")
  if (frente === "nada") es.push("abiertos")
  if (colgador) es.push("colgar")
  if (frente === "esquinero") es.push("esquineros")
  return es
}

/** Los filtros que sí tienen muebles en esa lista (los vacíos no se enseñan). */
export function tiposEn(modelos: readonly ModeloCocina[]) {
  const hay = new Set(modelos.flatMap(tiposDeModelo))
  return TIPOS_MODELO.filter((t) => hay.has(t.id))
}

/** Texto para comparar: sin acentos ni mayúsculas ("comoda" encuentra "Cómoda"). */
export const paraBuscar = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
