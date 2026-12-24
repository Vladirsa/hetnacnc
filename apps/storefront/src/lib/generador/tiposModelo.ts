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

/** Primer filtro: el cuarto. Los mismos en Cuarto completo y en Diseño libre. */
export const LUGARES_MODELO = [
  { id: "cocina", nombre: "Cocina", grupos: ["Bajos", "Altos", "Columnas"] },
  { id: "closet", nombre: "Closet", grupos: ["Closet"] },
  { id: "bano", nombre: "Baño", grupos: ["Baño"] },
  { id: "oficina", nombre: "Oficina", grupos: ["Oficina"] },
  { id: "casa", nombre: "Casa", grupos: ["Casa"] },
] as const
/** El cuarto de un grupo de la biblioteca ("Altos" → "cocina"). */
export const lugarDeGrupo = (grupo: string): string => LUGARES_MODELO.find((l) => (l.grupos as readonly string[]).includes(grupo))?.id ?? "casa"

/** El tipo de un mueble que no viene de una receta, por su frente («Un mueble»). */
export function tiposDeFrente(frente: string): TipoModelo[] {
  const es: TipoModelo[] = []
  if (/puerta|abatible/.test(frente)) es.push("puertas")
  if (/cajon/.test(frente)) es.push("cajones")
  if (frente === "nada") es.push("abiertos")
  if (frente === "esquinero") es.push("esquineros")
  return es
}

/** Y por sus piezas ya armadas (catálogo de «Desde una foto»): sin puertas ni cajones es abierto. */
export function tiposDePiezas(piezas: readonly { rol?: string }[]): TipoModelo[] {
  const es: TipoModelo[] = []
  if (piezas.some((p) => p.rol === "puerta")) es.push("puertas")
  if (piezas.some((p) => p.rol === "cajon")) es.push("cajones")
  return es.length ? es : ["abiertos"]
}

/** Texto para comparar: sin acentos ni mayúsculas ("comoda" encuentra "Cómoda"). */
export const paraBuscar = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
