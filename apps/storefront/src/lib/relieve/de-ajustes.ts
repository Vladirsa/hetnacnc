// Proyectos de Relieve guardados con el formato anterior: el perfil de cada forma venía aparte ("ajustes",
// por id de forma o grupo) y no dentro del diseño. Aquí se pasan a los pasos de relieve del diseño.
import type { Documento } from "@/lib/disenador/geometria"

import { relieveValido } from "./documento"
import { gruposCerrados } from "./pasos"

export function docConRelieveDeAjustes(doc: Documento | null | undefined, ajustes: unknown, suavizado?: unknown, molde?: unknown): Documento | null {
  if (!doc) return null
  if (doc.relieve?.pasos.length || !ajustes || typeof ajustes !== "object") return doc
  const grupos = gruposCerrados(doc.formas)
  const pasos = Object.entries(ajustes as Record<string, object>)
    .filter(([id, a]) => grupos.has(id) && a && typeof a === "object")
    .map(([id, a]) => ({ ...a, id }))
  const relieve = relieveValido({ pasos, suavizado, molde })
  return relieve?.pasos.length ? { ...doc, relieve } : doc
}
