// De los vectores del diseño + la lista de pasos → los componentes que calcula el motor de relieve.
import { type Forma, type P, aplanar } from "@/lib/disenador/geometria"

import type { RelieveDoc } from "./documento"
import type { Componente } from "./relieve"

/** La llave de relieve de una forma: su grupo (letras con sus huecos van juntas) o ella misma. */
export const llaveRelieve = (f: Forma) => f.grupo || f.id

/** Formas cerradas agrupadas por llave, con sus contornos aplanados. */
export function gruposCerrados(formas: Forma[], tol = 0.1): Map<string, P[][]> {
  const m = new Map<string, P[][]>()
  for (const f of formas) {
    if (!f.cerrada) continue
    const k = llaveRelieve(f)
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(aplanar(f, tol))
  }
  return m
}

/** Los pasos activos, en su orden, con la geometría actual. Un paso cuya forma ya no existe se salta. */
export function componentesDePasos(formas: Forma[], relieve: RelieveDoc | undefined): Componente[] {
  if (!relieve?.pasos.length) return []
  const grupos = gruposCerrados(formas)
  const out: Componente[] = []
  relieve.pasos.forEach((p, i) => {
    const lazos = grupos.get(p.id)
    if (!lazos || !p.usar) return
    out.push({ ...p, nombre: `Paso ${i + 1}`, lazos })
  })
  return out
}
