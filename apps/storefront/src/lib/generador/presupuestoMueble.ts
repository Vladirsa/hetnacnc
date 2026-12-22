// Presupuesto en PDF para los modos sin panel de costos (Un mueble): usa los mismos
// precios y datos del taller que la persona guardó en el editor pieza por pieza
// (localStorage "hetna-precios" y "hetna-presupuesto"), así el PDF sale igual en
// los tres modos. Lo que no tenga precio no se suma (el PDF lo dice como "falta").
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15 } from "@/lib/cotizador/referencias-dueno"
import { materialDe } from "@/lib/generador/componentes"
import type { DatosPresupuesto } from "@/lib/generador/planosTaller"

type Pieza = { material: string; grosor: number }
type Compra = { nombre: string; cantidad: number; precio?: number }
export type MuebleParaPrecio = { piezas: Pieza[]; compras: Compra[] }

export const PRECIOS_GUARDADOS = "hetna-precios"
export const PRESUPUESTO_GUARDADO = "hetna-presupuesto"

export type AjustesPresupuesto = Omit<DatosPresupuesto, "material" | "partidas" | "cliente" | "nota">
export const PRESUPUESTO_INICIO: AjustesPresupuesto = {
  taller: "",
  telefono: "",
  manoObra: 0,
  margen: 30,
  iva: true,
  vigencia: 15,
  anticipo: 50,
  entrega: "10 días hábiles",
  desglose: false,
}

const numero = (x: unknown) => {
  const n = typeof x === "number" ? x : parseFloat(String(x ?? "").replace(/[$,\s]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** Precio inicial por hoja que dio el dueño; solo si la persona no ha puesto el suyo. */
export function precioInicialHoja(k: string): string | undefined {
  const [id, g] = k.split("|")
  if (id.startsWith("melamina")) return String(HOJA_MELAMINA_16)
  if (id.startsWith("triplay") && Number(g) === 15) return String(HOJA_TRIPLAY_15)
  return undefined
}

/** Grupo de hoja de una pieza: la misma clave y nombre que el panel de costos y el acomodo. */
export function grupoHoja(p: Pieza) {
  const g = Math.round(p.grosor * 10) / 10
  return { k: `${p.material}|${g}`, nombre: `${materialDe(p.material).nombre} ${g} mm` }
}

/**
 * Materiales del mueble con los precios guardados. `hojas` da las hojas reales por
 * nombre de grupo (del acomodo); `metrosCanto` los metros de canto.
 */
/** La clave del mismo material con el grosor de catálogo, si la pieza es ese tablero medido con vernier (17.6 de un «18»). */
function claveNominal(k: string, nominal?: number): string | undefined {
  if (nominal === undefined) return undefined
  const [id, g] = k.split("|")
  const medido = Number(g)
  return medido !== nominal && Math.abs(medido - nominal) <= 1.5 ? `${id}|${nominal}` : undefined
}

export function costoMaterial(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, grosorNominal?: number) {
  const grupos = new Map<string, string>()
  for (const p of m.piezas) {
    const { k, nombre } = grupoHoja(p)
    grupos.set(k, nombre)
  }
  const partidas: { concepto: string; importe: number }[] = []
  let faltan = false
  for (const [k, nombre] of grupos) {
    const n = hojas[nombre] || 0
    // con el tablero medido, el precio guardado sigue siendo el de la hoja «de 18»
    const kn = claveNominal(k, grosorNominal)
    const precio = numero(precios[k] ?? (kn ? precios[kn] : undefined) ?? precioInicialHoja(kn ?? k))
    if (!precio) faltan = true
    else if (n) partidas.push({ concepto: `${nombre} (${n} ${n === 1 ? "hoja" : "hojas"})`, importe: n * precio })
  }
  // igual que el panel de costos: los metros de la compra «Canto de PVC» (ya con su 10 % extra)
  const cantoCompra = m.compras.find((c) => c.nombre.startsWith("Canto de PVC"))?.cantidad
  metrosCanto = cantoCompra ?? metrosCanto
  const pCanto = numero(precios.canto)
  if (metrosCanto > 0) {
    if (pCanto) partidas.push({ concepto: `Canto (${metrosCanto} m)`, importe: metrosCanto * pCanto })
    else faltan = true
  }
  let herr = 0
  for (const c of m.compras) {
    if (/^Canto/.test(c.nombre)) continue
    const unit = c.precio || numero(precios[`h:${c.nombre}`])
    if (!unit) faltan = true
    herr += c.cantidad * unit
  }
  if (herr) partidas.push({ concepto: "Herrajes", importe: herr })
  const total = partidas.reduce((t, x) => t + x.importe, 0)
  return { partidas, total, faltan }
}

/** Un renglón del costo, para verlo y ponerle precio sin salir del mueble. */
export type RenglonCosto = {
  /** con esta clave se guarda el precio (la misma del editor pieza por pieza) */
  k: string
  nombre: string
  cantidad: number
  unidad: "hoja" | "m" | "pieza"
  precio: number
  importe: number
  /** guardado: lo puso la persona · inicio: el de HETNA · herraje: viene con el herraje (no se cambia aquí) · falta */
  origen: "guardado" | "inicio" | "herraje" | "falta"
}

/** Lo mismo que suma costoMaterial, renglón por renglón. */
export function renglonesCosto(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, grosorNominal?: number): RenglonCosto[] {
  const lista: RenglonCosto[] = []
  const poner = (k: string, nombre: string, cantidad: number, unidad: RenglonCosto["unidad"], guardado: number, otro: number, deOtro: "inicio" | "herraje") => {
    const precio = guardado || otro
    lista.push({ k, nombre, cantidad, unidad, precio, importe: cantidad * precio, origen: guardado ? "guardado" : otro ? deOtro : "falta" })
  }
  const vistos = new Set<string>()
  for (const p of m.piezas) {
    const { k, nombre } = grupoHoja(p)
    if (vistos.has(k)) continue
    vistos.add(k)
    const kn = claveNominal(k, grosorNominal)
    const clave = precios[k] !== undefined ? k : (kn ?? k)
    const puesto = precios[clave] !== undefined
    poner(clave, nombre, hojas[nombre] || 0, "hoja", numero(precios[clave]), puesto ? 0 : numero(precioInicialHoja(kn ?? k)), "inicio")
  }
  const metros = m.compras.find((c) => c.nombre.startsWith("Canto de PVC"))?.cantidad ?? metrosCanto
  if (metros > 0) poner("canto", "Canto", metros, "m", numero(precios.canto), 0, "inicio")
  for (const c of m.compras) {
    if (/^Canto/.test(c.nombre)) continue
    const k = `h:${c.nombre}`
    // el precio que trae el herraje manda, igual que en el presupuesto
    poner(k, c.nombre, c.cantidad, "pieza", c.precio ? 0 : numero(precios[k]), c.precio || 0, "herraje")
  }
  return lista
}

/** Lee del navegador lo que la persona guardó; si no hay nada, los valores de inicio. */
export function leerGuardado<T extends object>(clave: string, inicio: T): T {
  try {
    const x = typeof localStorage !== "undefined" ? localStorage.getItem(clave) : null
    return x ? { ...inicio, ...JSON.parse(x) } : inicio
  } catch {
    return inicio
  }
}

export function datosPresupuestoMueble(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, ajustes: Partial<AjustesPresupuesto>, cliente = "", grosorNominal?: number): DatosPresupuesto & { faltan: boolean } {
  const a = { ...PRESUPUESTO_INICIO, ...ajustes }
  const c = costoMaterial(m, hojas, metrosCanto, precios, grosorNominal)
  return {
    taller: String(a.taller || ""),
    telefono: String(a.telefono || ""),
    manoObra: numero(a.manoObra),
    margen: Math.max(0, Number(a.margen) || 0),
    iva: a.iva !== false,
    vigencia: Number(a.vigencia) || 15,
    anticipo: Math.min(100, Math.max(0, Number(a.anticipo) || 0)),
    entrega: String(a.entrega || ""),
    desglose: !!a.desglose,
    cliente,
    nota: "",
    material: c.total,
    partidas: c.partidas,
    faltan: c.faltan,
  }
}
