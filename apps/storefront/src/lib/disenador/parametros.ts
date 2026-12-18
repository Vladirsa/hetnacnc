// Parámetros: medidas con nombre que mandan sobre cotas (ancho, alto, separación…).
// Al cambiar una cota o su parámetro, las figuras a las que está pegada se estiran o se mueven.
import type { Documento, Forma } from "./geometria"
import { transformar } from "./geometria"
import { geometriaCota, resolverCota } from "./cotas"
import type { Ancla, Cota } from "./geometria"

const idsDe = (an: Ancla | undefined): string[] | null => (!an ? null : "f" in an ? [an.f] : [...an.c])
const mismo = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|")

/** ¿Se puede mandar sobre esta cota? Debe ser de medida lineal y estar pegada a figuras en sus dos extremos. */
export const esMandable = (c: Cota): boolean => (!c.tipo && !!c.ra && !!c.rb) || ((c.tipo === "radio" || c.tipo === "diametro") && !!c.rf)

/**
 * Hace que la cota mida `nueva`:
 * - si los dos extremos están en las mismas figuras, las estira a lo largo de la cota (el extremo A no se mueve);
 * - si están en figuras distintas, mueve las figuras del extremo B (el A se queda).
 */
export function fijarLongitudCota(doc: Documento, cotaId: string, nueva: number): Documento {
  const cruda = (doc.cotas ?? []).find((c) => c.id === cotaId)
  if (!cruda || !esMandable(cruda) || !(nueva > 0)) return doc
  const c = resolverCota(cruda, doc.formas)
  if (c.rf) {
    // radio o diámetro: el círculo crece o se encoge alrededor de su centro
    const r = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1])
    const rNuevo = c.tipo === "diametro" ? nueva / 2 : nueva
    if (r < 1e-9 || Math.abs(rNuevo - r) < 1e-9) return doc
    const k = rNuevo / r
    return { ...doc, formas: doc.formas.map((f) => (f.id === c.rf ? transformar(f, ([x, y]) => [c.a[0] + (x - c.a[0]) * k, c.a[1] + (y - c.a[1]) * k]) : f)) }
  }
  const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1])
  if (L < 1e-9 || Math.abs(nueva - L) < 1e-9) return doc
  const ux = (c.b[0] - c.a[0]) / L, uy = (c.b[1] - c.a[1]) / L
  const A = idsDe(c.ra)!, B = idsDe(c.rb)!
  let mueve: (f: Forma) => Forma
  let ids: Set<string>
  if (mismo(A, B)) {
    const k = nueva / L
    ids = new Set(A)
    mueve = (f) => transformar(f, ([x, y]) => {
      const t = (x - c.a[0]) * ux + (y - c.a[1]) * uy
      return [x + (k - 1) * t * ux, y + (k - 1) * t * uy]
    })
  } else {
    const delta = nueva - L
    ids = new Set(B.filter((i) => !A.includes(i)))
    if (!ids.size) return doc
    mueve = (f) => transformar(f, ([x, y]) => [x + delta * ux, y + delta * uy])
  }
  return { ...doc, formas: doc.formas.map((f) => (ids.has(f.id) ? mueve(f) : f)) }
}

/** Longitud de la cota hoy (con sus extremos al día). */
export function longitudCota(doc: Documento, c: Cota): number {
  const r = resolverCota(c, doc.formas)
  return geometriaCota(r)?.longitud ?? Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1])
}

/** Da el valor al parámetro y hace que todas las cotas ligadas a él midan eso. */
export function aplicarParametro(doc: Documento, nombre: string, valor: number): Documento {
  if (!nombre.trim() || !(valor > 0)) return doc
  let d: Documento = { ...doc, parametros: { ...(doc.parametros ?? {}), [nombre]: valor } }
  for (const c of d.cotas ?? []) if (c.par === nombre) d = fijarLongitudCota(d, c.id, valor)
  return d
}

/** Liga una cota a un parámetro. Si el parámetro ya existe, la cota toma su valor; si no, se crea con la medida actual. */
export function ligarParametro(doc: Documento, cotaId: string, nombre: string): Documento {
  const n = nombre.trim().slice(0, 30)
  const c = (doc.cotas ?? []).find((x) => x.id === cotaId)
  if (!c || !esMandable(c)) return doc
  if (!n) return { ...doc, cotas: doc.cotas!.map((x) => (x.id === cotaId ? { ...x, par: undefined } : x)) }
  let d: Documento = { ...doc, cotas: doc.cotas!.map((x) => (x.id === cotaId ? { ...x, par: n } : x)) }
  const actual = d.parametros?.[n]
  if (actual && actual > 0) return fijarLongitudCota(d, cotaId, actual)
  return { ...d, parametros: { ...(d.parametros ?? {}), [n]: longitudCota(d, c) } }
}

/** Borra el parámetro y suelta las cotas que dependían de él (las figuras se quedan como están). */
export function quitarParametro(doc: Documento, nombre: string): Documento {
  const { [nombre]: _quitado, ...resto } = doc.parametros ?? {}
  return { ...doc, parametros: resto, cotas: (doc.cotas ?? []).map((c) => (c.par === nombre ? { ...c, par: undefined } : c)) }
}
