// Varias hojas en un mismo diseño (como las hojas de Vectric): cada hoja tiene su propio dibujo, sus cotas, guías y relieve;
// comparten el tamaño del material, las capas y los parámetros. El dibujo de la hoja ACTIVA vive en doc.formas (y demás
// campos de siempre), así el resto del programa no cambia; las otras hojas esperan guardadas en doc.hojas.lista.
import type { Documento } from "./geometria"

/** Lo que cambia de una hoja a otra. */
const CAMPOS = ["formas", "relieve", "cotas", "guias", "restricciones"] as const
type Campo = (typeof CAMPOS)[number]
export type ContenidoHoja = Partial<Pick<Documento, Campo>>
export type HojaGuardada = { id: string; nombre: string } & ContenidoHoja
export type HojasDoc = { activa: number; lista: HojaGuardada[] }
export const MAX_HOJAS = 12

const tomar = (d: Documento): ContenidoHoja => Object.fromEntries(CAMPOS.filter((k) => d[k] !== undefined).map((k) => [k, d[k]])) as ContenidoHoja
const nuevoId = (lista: { id: string }[]) => {
  for (let n = lista.length + 1; ; n++) if (!lista.some((h) => h.id === `h${n}`)) return `h${n}`
}
const nombreLibre = (lista: { nombre: string }[]) => {
  for (let n = lista.length + 1; ; n++) if (!lista.some((h) => h.nombre === `Hoja ${n}`)) return `Hoja ${n}`
}

/** Las hojas del diseño (un diseño de antes tiene una sola: «Hoja 1»). */
export function hojasDe(doc: Documento): { activa: number; lista: { id: string; nombre: string }[] } {
  const h = doc.hojas
  if (!h || !h.lista.length) return { activa: 0, lista: [{ id: "h1", nombre: "Hoja 1" }] }
  return { activa: Math.min(Math.max(0, h.activa), h.lista.length - 1), lista: h.lista.map((x) => ({ id: x.id, nombre: x.nombre })) }
}
/** Lista completa, con el contenido de la hoja activa puesto al día desde el documento. */
function alDia(doc: Documento): HojasDoc {
  const base = hojasDe(doc), guardadas = doc.hojas?.lista ?? []
  return { activa: base.activa, lista: base.lista.map((h, i) => (i === base.activa ? { ...h, ...tomar(doc) } : { ...h, ...(guardadas[i] ?? {}), id: h.id, nombre: h.nombre })) }
}
/** Deja en el documento el contenido de la hoja i (y vacía su copia guardada, que ya no hace falta). */
function poner(doc: Documento, hojas: HojasDoc, i: number): Documento {
  const h = hojas.lista[i], limpio = { ...doc } as Documento
  for (const k of CAMPOS) delete (limpio as Record<string, unknown>)[k]
  const contenido = Object.fromEntries(CAMPOS.filter((k) => h[k] !== undefined).map((k) => [k, h[k]])) as ContenidoHoja
  return { ...limpio, formas: [], ...contenido, hojas: { activa: i, lista: hojas.lista.map((x, j) => (j === i ? { id: x.id, nombre: x.nombre } : x)) } }
}

export function cambiarHoja(doc: Documento, i: number): Documento {
  const h = alDia(doc)
  if (i === h.activa || i < 0 || i >= h.lista.length) return doc
  return poner(doc, h, i)
}
/** Agrega una hoja vacía al final y se pasa a ella. */
export function agregarHoja(doc: Documento): Documento {
  const h = alDia(doc)
  if (h.lista.length >= MAX_HOJAS) return doc
  const lista = [...h.lista, { id: nuevoId(h.lista), nombre: nombreLibre(h.lista), formas: [] }]
  return poner(doc, { activa: h.activa, lista }, lista.length - 1)
}
/** Copia la hoja activa (mismo dibujo) justo después y se pasa a la copia. */
export function duplicarHoja(doc: Documento): Documento {
  const h = alDia(doc)
  if (h.lista.length >= MAX_HOJAS) return doc
  const origen = h.lista[h.activa], copia: HojaGuardada = { ...JSON.parse(JSON.stringify(origen)), id: nuevoId(h.lista), nombre: `${origen.nombre} (copia)`.slice(0, 40) }
  const lista = [...h.lista.slice(0, h.activa + 1), copia, ...h.lista.slice(h.activa + 1)]
  return poner(doc, { activa: h.activa, lista }, h.activa + 1)
}
export function renombrarHoja(doc: Documento, i: number, nombre: string): Documento {
  const h = alDia(doc), limpio = nombre.trim().slice(0, 40)
  if (!limpio || i < 0 || i >= h.lista.length || h.lista[i].nombre === limpio) return doc
  const lista = h.lista.map((x, j) => (j === i ? { ...x, nombre: limpio } : x))
  return poner(doc, { activa: h.activa, lista }, h.activa)
}
/** Borra la hoja i (nunca la última que queda). Si era la activa, se pasa a la de al lado. */
export function borrarHoja(doc: Documento, i: number): Documento {
  const h = alDia(doc)
  if (h.lista.length <= 1 || i < 0 || i >= h.lista.length) return doc
  const lista = h.lista.filter((_, j) => j !== i)
  const activa = i === h.activa ? Math.min(i, lista.length - 1) : h.activa > i ? h.activa - 1 : h.activa
  return poner(doc, { activa, lista }, activa)
}
/** Cuántas figuras tiene cada hoja (para la pestaña). */
export function figurasPorHoja(doc: Documento): number[] {
  return alDia(doc).lista.map((h) => h.formas?.length ?? 0)
}
