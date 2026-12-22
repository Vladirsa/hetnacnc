// Espacio del zoclo en los costados (adelante para el pie, atrás para la pared) en Cuarto
// completo: a qué muebles se les puede poner y cómo se copia a todos los de piso.
import { esAccesorio } from "./accesorios"
import { opcionesModelo } from "./bibliotecaCocina"
import { type ItemEscena, modeloDe, sinCaja } from "./escenaMuebles"

/** ¿Este mueble tiene costados y zoclo? (los altos, los espacios y los accesorios no) */
export function llevaZoclo(it: Pick<ItemEscena, "modelo" | "ancho" | "alto" | "fondo">): boolean {
  const m = modeloDe(it.modelo)
  if (!m || esAccesorio(it.modelo) || sinCaja(it.modelo) || m.base === "alto") return false
  return opcionesModelo(m, { ancho: it.ancho, alto: it.alto, fondo: it.fondo }, 18).zoclo > 0
}

type Recorte = Pick<ItemEscena, "recorteFrente" | "recorteAtras">

/** Pone el mismo recorte a todos los muebles que lo pueden llevar; los demás quedan igual. */
export const recorteEnTodos = (items: ItemEscena[], r: Recorte): ItemEscena[] =>
  items.map((it) => (llevaZoclo(it) ? { ...it, recorteFrente: r.recorteFrente || undefined, recorteAtras: r.recorteAtras || undefined } : it))

/** ¿Ya todos los que lo pueden llevar tienen ese recorte? */
export const todosIguales = (items: ItemEscena[], r: Recorte): boolean =>
  items.every((it) => !llevaZoclo(it) || (!!it.recorteFrente === !!r.recorteFrente && !!it.recorteAtras === !!r.recorteAtras))
