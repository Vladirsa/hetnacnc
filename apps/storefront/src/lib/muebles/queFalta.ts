// «¿Qué falta?» antes de cotizar: lo que todavía no deja mandar la cotización, con su casilla, y lo
// que ya está bien. Es la misma regla con la que el botón «Cotizar» se niega (PrecioCliente.tsx): si
// aquí no falta nada, la cotización sale. Sin pantalla ni navegador.
import type { RenglonCosto } from "@/lib/generador/presupuestoMueble"

import type { IdCobro, LineaCobro, SumaCobros } from "./cobros"

export type CosaPrecio = {
  /** clave para no confundirla con otra: la del precio guardado o «cobro:mo» */
  id: string
  nombre: string
  detalle: string
  valor: number
  falta: boolean
  /** es un cobro del taller (mano de obra, flete…) y no un material */
  cobro?: LineaCobro
  /** es la madera de la cubierta: también se puede cobrar otra y entonces no hace falta su precio */
  cubierta?: boolean
}

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const POR: Record<LineaCobro["unidad"], (l: LineaCobro) => string> = {
  fijo: () => "Precio por todo el trabajo",
  mueble: (l) => `Precio por mueble (${contar(l.cantidad, "mueble", "muebles")})`,
  metro: (l) => `Precio por metro (${l.cantidad} m)`,
}
const NOMBRE_COBRO: Partial<Record<IdCobro, string>> = { mo: "Tu mano de obra" }

/** Materiales y cobros que llevan precio, falte o no. `cubiertas`: claves de los tableros que son todo cubierta. */
export function cosasConPrecio(renglones: RenglonCosto[], cobros: SumaCobros, cubiertas: ReadonlySet<string> = new Set()): CosaPrecio[] {
  const de = (r: RenglonCosto): CosaPrecio => {
    const cubierta = r.unidad === "hoja" && cubiertas.has(r.k.split("|").slice(0, 2).join("|"))
    const detalle = r.unidad === "hoja" ? `Precio por hoja (${contar(r.cantidad, "hoja", "hojas")})` : r.unidad === "m" ? `Precio por metro (${r.cantidad} m)` : `Precio de cada una (${contar(r.cantidad, "pieza", "piezas")})`
    return { id: r.k, nombre: r.nombre, detalle, valor: r.precio, falta: r.origen === "falta", ...(cubierta ? { cubierta } : {}) }
  }
  return [
    // lo que viene con precio fijo de la biblioteca de herrajes no se llena aquí
    ...renglones.filter((r) => r.origen !== "herraje").map(de),
    ...cobros.lineas.filter((l) => l.si).map((l): CosaPrecio => ({ id: `cobro:${l.id}`, nombre: NOMBRE_COBRO[l.id] ?? l.nombre, detalle: POR[l.unidad](l), valor: l.tarifa, falta: l.falta, cobro: l })),
  ]
}

/**
 * Lo que se enseña en la lista: lo que falta y lo que faltaba al abrirla. Lo que se acaba de llenar se
 * queda en su lugar, palomeado, para poder corregirlo; lo que ya tenía precio no estorba.
 */
export const enLista = (cosas: CosaPrecio[], vistas: ReadonlySet<string>) => cosas.filter((c) => c.falta || vistas.has(c.id))
