// Los cobros de una cotización de muebles, además del material: mano de obra, cubierta, instalación
// y flete. Cada uno se prende o se apaga y se cobra fijo, por mueble o por metro. La tarifa se
// recuerda por forma de cobro (y por material de cubierta) y vale para todos los proyectos.
//
// Se guardan en «hetna-presupuesto» → `cobros`, como texto por clave («inst.metro»: "850"), para que
// viajen a la cuenta igual que los precios (ventaCuenta.ts). La mano de obra fija es la de siempre
// (`manoObra`), la misma que usa el editor pieza por pieza. Sin pantalla ni navegador.
import { baseDeGrupo, claveGrupo } from "@/lib/generador/presupuestoMueble"

import { numeroEscrito } from "./precioCliente"

export type IdCobro = "mo" | "cub" | "inst" | "flete"
export type Unidad = "fijo" | "mueble" | "metro"
export const COBROS: { id: IdCobro; nombre: string; formas: { id: string; nombre: string; unidad: Unidad }[] }[] = [
  { id: "mo", nombre: "Mano de obra", formas: [{ id: "mueble", nombre: "Por mueble", unidad: "mueble" }, { id: "metro", nombre: "Por metro", unidad: "metro" }, { id: "fijo", nombre: "Precio fijo", unidad: "fijo" }] },
  { id: "cub", nombre: "Cubierta", formas: ["Granito", "Cuarzo", "Porcelánico", "Postformado", "Otra"].map((n) => ({ id: n.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase(), nombre: n, unidad: "metro" as const })) },
  { id: "inst", nombre: "Instalación", formas: [{ id: "metro", nombre: "Por metro", unidad: "metro" }, { id: "mueble", nombre: "Por mueble", unidad: "mueble" }, { id: "fijo", nombre: "Precio fijo", unidad: "fijo" }] },
  { id: "flete", nombre: "Flete", formas: [{ id: "fijo", nombre: "Precio fijo", unidad: "fijo" }] },
]

/** De qué tamaño es el proyecto. Metros lineales: lo que ocupan los muebles a lo largo de sus paredes. */
export type BaseCobro = { muebles: number; metros: number; metrosCubierta: number }
export type LineaCobro = {
  id: IdCobro
  nombre: string
  si: boolean
  forma: string
  unidad: Unidad
  cantidad: number
  tarifa: number
  importe: number
  /** está prendido y no tiene tarifa: no se está sumando */
  falta: boolean
}
export type SumaCobros = { lineas: LineaCobro[]; manoObra: number; cubierta: number; instalacion: number; flete: number; faltan: number }

const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
const r2 = (n: number) => Math.round(n * 100) / 100
/** Metros con un decimal, como se dicen: 2.2 m. */
export const metrosDe = (mm: number) => Math.round(mm / 100) / 10

/** Lo guardado en `cobros`: sólo texto corto con las claves conocidas. */
export function cobrosGuardados(presupuesto: unknown): Record<string, string> {
  const c = objeto(objeto(presupuesto).cobros)
  return Object.fromEntries(Object.entries(c).filter((e): e is [string, string] => /^(mo|cub|inst|flete)\.[a-z]{2,12}$/.test(e[0]) && typeof e[1] === "string" && e[1].length <= 20))
}

/** Los renglones con su cuenta. Sin nada guardado sólo va prendida la mano de obra. */
export function sumarCobros(presupuesto: unknown, base: BaseCobro): SumaCobros {
  const c = cobrosGuardados(presupuesto)
  const fija = numeroEscrito(objeto(presupuesto).manoObra)
  const lineas = COBROS.map(({ id, nombre, formas }): LineaCobro => {
    // quien ya tenía su mano de obra fija la conserva
    const inicio = id === "mo" && fija ? "fijo" : formas[0].id
    const f = formas.find((x) => x.id === (c[`${id}.como`] ?? inicio)) ?? formas[0]
    const cantidad = f.unidad === "fijo" ? 1 : f.unidad === "mueble" ? base.muebles : id === "cub" ? base.metrosCubierta : base.metros
    const tarifa = id === "mo" && f.id === "fijo" ? fija : numeroEscrito(c[`${id}.${f.id}`])
    // sin cubierta en el diseño no hay cubierta que cobrar, aunque la tarifa siga guardada
    const si = (c[`${id}.si`] ?? (id === "mo" ? "1" : "0")) === "1" && !(id === "cub" && !(base.metrosCubierta > 0))
    return { id, nombre, si, forma: f.id, unidad: f.unidad, cantidad, tarifa, importe: si ? r2(cantidad * tarifa) : 0, falta: si && !tarifa }
  })
  const de = (id: IdCobro) => lineas.find((l) => l.id === id)!.importe
  return { lineas, manoObra: de("mo"), cubierta: de("cub"), instalacion: de("inst"), flete: de("flete"), faltan: lineas.filter((l) => l.falta).length }
}

/** «hetna-presupuesto» con un cobro cambiado; lo demás se queda como estaba. */
export function guardarCobro(presupuesto: unknown, id: IdCobro, a: { si?: boolean; forma?: string; tarifa?: number }, formaHoy: string): Record<string, unknown> {
  const g = objeto(presupuesto)
  const forma = a.forma ?? formaHoy
  const cobros = { ...cobrosGuardados(g), [`${id}.como`]: forma }
  if (a.si !== undefined) cobros[`${id}.si`] = a.si ? "1" : "0"
  const fija = id === "mo" && forma === "fijo"
  if (a.tarifa !== undefined && !fija) cobros[`${id}.${forma}`] = a.tarifa ? String(r2(a.tarifa)) : ""
  return { ...g, cobros, ...(a.tarifa !== undefined && fija ? { manoObra: a.tarifa, manoObraTxt: a.tarifa ? String(a.tarifa) : "" } : {}) }
}

/** Las partidas que ve el cliente además de la fabricación (la ganancia ya va en la cubierta; instalación y flete se cobran tal cual). */
export function partidasCobros(s: SumaCobros, margen: number): { concepto: string; cantidad: number; precio: number }[] {
  const cub = s.lineas.find((l) => l.id === "cub")!
  const material = COBROS[1].formas.find((f) => f.id === cub.forma)!.nombre.toLowerCase()
  return [
    { concepto: `Cubierta${material === "otra" ? "" : ` de ${material}`}, ${cub.cantidad} m`, cantidad: 1, precio: r2(s.cubierta * (1 + margen / 100)) },
    { concepto: "Instalación", cantidad: 1, precio: s.instalacion },
    { concepto: "Flete", cantidad: 1, precio: s.flete },
  ].filter((p) => p.precio > 0)
}

/** Metros lineales de un cuarto: por pared, lo que cubren los muebles (los altos sobre los bajos no cuentan doble). */
export function metrosLineales(lugares: { pared: string; s0: number; s1: number }[]): number {
  let total = 0
  for (const pared of new Set(lugares.map((l) => l.pared))) {
    let fin = -Infinity
    for (const l of lugares.filter((x) => x.pared === pared).sort((a, b) => a.s0 - b.s0)) {
      total += Math.max(0, l.s1 - Math.max(fin, l.s0))
      fin = Math.max(fin, l.s1)
    }
  }
  return metrosDe(total)
}

/**
 * Lo que la cubierta de madera del diseño pesa en el costo: cuando se cobra una de piedra, esa tabla
 * no se compra. Sólo cuenta el tablero que es todo cubierta.
 */
export function cubiertaDeMadera(piezas: { nombre: string; material: string; grosor: number; rol?: string }[], p: { porTablero: { base: string; importe: number; origen: string; noCaben: string[] }[]; noCaben: string[] }): { importe: number; faltan: number } {
  const r = { importe: 0, faltan: 0 }
  let noCaben = 0
  for (const t of p.porTablero) {
    const suyas = piezas.filter((x) => baseDeGrupo(claveGrupo(x.material, x.grosor)) === t.base)
    if (!suyas.length || suyas.some((x) => x.rol !== "cubierta")) continue
    r.importe += t.importe
    if (t.origen === "falta") r.faltan++
    noCaben += t.noCaben.length
  }
  if (noCaben && noCaben === p.noCaben.length) r.faltan++
  return r
}
