// Presupuesto en PDF para los modos sin panel de costos (Un mueble): usa los mismos
// precios y datos del taller que la persona guardó en el editor pieza por pieza
// (localStorage "hetna-precios" y "hetna-presupuesto"), así el PDF sale igual en
// los tres modos. Lo que no tenga precio no se suma (el PDF lo dice como "falta").
import { MATERIALES as MATERIALES_REF } from "@/lib/cotizador/estimador"
import { HOJA_MELAMINA_16, HOJA_TRIPLAY_15 } from "@/lib/cotizador/referencias-dueno"
import { CANTO_METRO, precioHerrajeReferencia } from "@/lib/cotizador/referencias-herrajes"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { esIdPropio, largoOrilla, materialDe } from "@/lib/generador/componentes"
import type { DatosPresupuesto } from "@/lib/generador/planosTaller"
import type { LadoCanto } from "@/lib/generador/tableros"

// contorno y cantoLados (las orillas con canto) sólo hacen falta para cobrar el canto por tablero
type Pieza = { material: string; grosor: number; contorno?: [number, number][]; cantoLados?: LadoCanto[] }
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

// ---- claves de precio («Mis materiales») -------------------------------------------------
//   melamina-blanca|16             la hoja de 1.22 × 2.44 (la clave de siempre)
//   melamina-blanca|16|2440x1830   la misma melamina en otra medida de hoja: tiene su propio precio
//   c:melamina-blanca              el canto de ese tablero, por metro (si no, vale el precio «canto»)
//   hoja:melamina-blanca|16        la medida de hoja en que el taller compra ese tablero (sin ella, la de 1.22 × 2.44)
/** La medida de hoja de los precios de siempre y de los precios de referencia. */
export const HOJA_BASE = "2440x1220"
export const esHojaBase = (hoja?: string) => !hoja || hoja === HOJA_BASE
export const claveHoja = (k: string, hoja?: string) => (esHojaBase(hoja) ? k : `${k}|${hoja}`)
export const claveCanto = (material: string) => `c:${material}`
export const claveHojaEnUso = (base: string) => `hoja:${base}`
/** En los selectores de hoja (Un mueble y el editor): «la de cada tablero», en lugar de una misma medida para todo. */
export const CADA_TABLERO = "tablero"
/** Las medidas de hoja de tablero (la de 1300 × 900 es de láser). */
export const HOJAS_DE_TABLERO = HOJAS_TABLERO.filter((h) => h.id !== "1300x900")
export type MedidaDeHoja = { id: string; largo: number; ancho: number }
/** Largo y ancho de una medida de hoja; la que no se conozca cae en la de 1.22 × 2.44. */
export function medidasDeHoja(id: string): MedidaDeHoja {
  const h = HOJAS_DE_TABLERO.find((x) => x.id === id) ?? HOJAS_DE_TABLERO[0]
  return { id: h.id, largo: h.largo, ancho: h.ancho }
}
/**
 * La «hoja de compra» de un tablero: la medida con la que se cuentan sus hojas y se cobra, en todas
 * las pantallas. La marca el taller en Mis materiales; sin marca es la de 1.22 × 2.44.
 * `base` = material y grosor, como lo conoce Mis materiales (baseDeGrupo).
 */
export function hojaEnUso(precios: Record<string, unknown>, base: string): string {
  const id = precios[claveHojaEnUso(base)]
  return typeof id === "string" && id !== HOJA_BASE && HOJAS_DE_TABLERO.some((h) => h.id === id) ? id : HOJA_BASE
}
/** Las hojas de compra que hay marcadas, como texto: si esto no cambia, el acomodo no cambia (un precio nuevo no lo mueve). */
export const marcasDeHoja = (precios: Record<string, unknown>) =>
  Object.keys(precios)
    .filter((k) => k.startsWith("hoja:"))
    .sort()
    .map((k) => `${k}=${String(precios[k])}`)
    .join(";")
/** "2440x1830" → "1.83 × 2.44 m", como se le dice a la hoja en la maderería. */
export function medidaHoja(hoja: string): string {
  const [largo, ancho] = hoja.split("x").map(Number)
  return largo > 0 && ancho > 0 ? `${(Math.min(largo, ancho) / 1000).toFixed(2)} × ${(Math.max(largo, ancho) / 1000).toFixed(2)} m` : hoja
}
/** Un tablero propio tiene un solo grosor, el medido: su precio se guarda con ése aunque el cuarto se dibuje con el nominal. */
export function clavePrecio(k: string): string {
  const [id] = k.split("|")
  const real = esIdPropio(id) ? materialDe(id).grosorReal : undefined
  return real ? `${id}|${real}` : k
}

/**
 * Precio de referencia por hoja de 1.22 × 2.44 (0: no hay): el que dio el dueño para la melamina y
 * el triplay de 15, y el del cotizador para MDF, fibracel y los demás triplay. Es UNO para todas
 * las pantallas de Muebles; vale mientras el taller no ponga el suyo.
 */
export function precioHojaReferencia(material: string, grosor: number): number {
  if (material.startsWith("melamina")) return HOJA_MELAMINA_16
  if (material.startsWith("triplay") && Math.round(grosor) === 15) return HOJA_TRIPLAY_15
  if (material === "mdf" || material === "hdf" || material.startsWith("triplay")) {
    const clave = material.startsWith("triplay") ? "triplay" : "mdf"
    const lista = MATERIALES_REF.filter((m) => m.clave === clave && m.unidad === "hoja")
    const ref = lista.length ? lista.reduce((a, b) => (Math.abs(b.espesor - grosor) < Math.abs(a.espesor - grosor) ? b : a)) : null
    return ref && Math.abs(ref.espesor - grosor) <= 1 ? ref.precio : 0
  }
  return 0
}
/** El precio de referencia de un grupo («material|grosor»), como texto; sólo si la persona no ha puesto el suyo. */
export function precioInicialHoja(k: string): string | undefined {
  const [id, g] = k.split("|")
  const p = precioHojaReferencia(id, Number(g))
  return p ? String(p) : undefined
}

/**
 * El precio de una compra que no es tablero (el canto o un herraje) y de dónde sale: el que puso el
 * taller; si no ha puesto ninguno, el de referencia (referencias-herrajes.ts). Con un 0 escrito,
 * igual que en los tableros, no hay precio.
 */
function precioODeInicio(guardado: unknown, referencia: number): { precio: number; inicio: boolean } {
  const suyo = numero(guardado)
  const inicio = !suyo && referencia > 0 && (guardado === undefined || guardado === null || String(guardado).trim() === "")
  return { precio: inicio ? referencia : suyo, inicio }
}

/** La clave del grupo de hoja: material y grosor de la pieza, en décimas. */
export const claveGrupo = (material: string, grosor: number) => `${material}|${Math.round(grosor * 10) / 10}`
/** Grupo de hoja de una pieza: la misma clave y nombre que el panel de costos y el acomodo. */
export function grupoHoja(p: Pieza) {
  const g = Math.round(p.grosor * 10) / 10
  return { k: claveGrupo(p.material, p.grosor), nombre: `${materialDe(p.material).nombre} ${g} mm` }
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

/** Dónde buscar el precio de un grupo de tablero en la medida de hoja con la que se acomodó. */
function clavesDeGrupo(k: string, grosorNominal: number | undefined, hoja: string | undefined) {
  const propia = clavePrecio(k)
  // con el tablero medido, el precio guardado sigue siendo el de la hoja «de 18»; el propio ya tiene su clave
  const kn = esIdPropio(k.split("|")[0]) ? undefined : claveNominal(k, grosorNominal)
  // el precio de referencia es de la hoja de 1.22 × 2.44: en otra medida hay que poner el propio
  return { exacta: claveHoja(propia, hoja), nominal: kn ? claveHoja(kn, hoja) : undefined, inicio: esHojaBase(hoja) ? precioInicialHoja(kn ?? propia) : undefined }
}

/**
 * Los metros de canto de la compra (ya con su 10 % extra) repartidos por tablero: los que tienen su
 * propio precio de canto van aparte; el resto se cobra con el precio general. Sin precios por
 * tablero queda un solo renglón, como siempre.
 */
function repartoCanto(m: MuebleParaPrecio, metros: number, precios: Record<string, unknown>): { k: string; nombre: string; metros: number; precio: number; inicio?: boolean }[] {
  const general = { k: "canto", nombre: "Canto", metros, ...precioODeInicio(precios.canto, CANTO_METRO) }
  const porTablero = new Map<string, number>()
  for (const p of m.piezas) {
    if (!p.contorno || !p.cantoLados?.length || !numero(precios[claveCanto(p.material)])) continue
    porTablero.set(p.material, (porTablero.get(p.material) || 0) + p.cantoLados.reduce((t, l) => t + largoOrilla({ contorno: p.contorno! }, l), 0))
  }
  if (!porTablero.size) return metros > 0 ? [general] : []
  let total = 0
  for (const p of m.piezas) if (p.contorno && p.cantoLados?.length) total += p.cantoLados.reduce((t, l) => t + largoOrilla({ contorno: p.contorno! }, l), 0)
  const lista: { k: string; nombre: string; metros: number; precio: number; inicio?: boolean }[] = []
  let resto = metros
  for (const [id, mm] of porTablero) {
    const parte = Math.min(resto, Math.round(((metros * mm) / total) * 10) / 10)
    if (parte <= 0) continue
    resto = Math.round((resto - parte) * 10) / 10
    lista.push({ k: claveCanto(id), nombre: `Canto de ${materialDe(id).nombre}`, metros: parte, precio: numero(precios[claveCanto(id)]) })
  }
  if (resto > 0) lista.push({ ...general, metros: resto })
  return lista
}

/** Cómo conoce Mis materiales al tablero de un grupo de piezas («material|grosor» de grupoHoja): su clave de precio sin medida de hoja. */
export function baseDeGrupo(k: string, grosorNominal?: number): string {
  const c = clavesDeGrupo(k, grosorNominal, undefined)
  return c.nominal ?? c.exacta
}
/** Las claves de precio (material y grosor, sin medida de hoja) de los tableros que lleva el mueble: los que «están en este proyecto». */
export function basesDePrecio(m: { piezas: Pieza[] }, grosorNominal?: number): string[] {
  return [...new Set(m.piezas.map((p) => baseDeGrupo(grupoHoja(p).k, grosorNominal)))]
}
/** La medida de hoja de cada grupo: una para todos ("2440x1830"), o la de cada tablero (recibe la clave del grupo, «material|grosor»). */
export type HojaDeGrupo = string | ((k: string) => string | undefined)
const hojaDelGrupo = (hoja: HojaDeGrupo | undefined, k: string) => (typeof hoja === "function" ? hoja(k) : hoja)
/**
 * La hoja de compra de cada tablero, para el acomodo (recibe material y grosor de la pieza) y para
 * el costo (`.deGrupo`, recibe la clave del grupo). Las dos salen de lo mismo: no pueden diferir.
 */
export function hojasDeCompra(precios: Record<string, unknown>, grosorNominal?: number) {
  const deGrupo = (k: string) => hojaEnUso(precios, baseDeGrupo(k, grosorNominal))
  const dePieza = (material: string, grosor: number): MedidaDeHoja => medidasDeHoja(deGrupo(claveGrupo(material, grosor)))
  return Object.assign(dePieza, { deGrupo })
}

export function costoMaterial(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, grosorNominal?: number, hoja?: HojaDeGrupo) {
  const grupos = new Map<string, string>()
  for (const p of m.piezas) {
    const { k, nombre } = grupoHoja(p)
    grupos.set(k, nombre)
  }
  const partidas: { concepto: string; importe: number }[] = []
  let faltan = false
  for (const [k, nombre] of grupos) {
    const n = hojas[nombre] || 0
    const suya = hojaDelGrupo(hoja, k)
    const c = clavesDeGrupo(k, grosorNominal, suya)
    const precio = numero(precios[c.exacta] ?? (c.nominal ? precios[c.nominal] : undefined) ?? c.inicio)
    if (!precio) faltan = true
    // en otra medida de hoja la partida lo dice, igual que el renglón del costo
    else if (n) partidas.push({ concepto: `${esHojaBase(suya) ? nombre : `${nombre}, hoja de ${medidaHoja(suya!)}`} (${n} ${n === 1 ? "hoja" : "hojas"})`, importe: n * precio })
  }
  // igual que el panel de costos: los metros de la compra «Canto de PVC» (ya con su 10 % extra)
  const cantoCompra = m.compras.find((c) => c.nombre.startsWith("Canto de PVC"))?.cantidad
  metrosCanto = cantoCompra ?? metrosCanto
  for (const c of repartoCanto(m, metrosCanto, precios)) {
    if (c.precio) partidas.push({ concepto: `${c.nombre} (${c.metros} m)`, importe: c.metros * c.precio })
    else faltan = true
  }
  let herr = 0
  for (const c of m.compras) {
    if (/^Canto/.test(c.nombre)) continue
    const unit = c.precio || precioODeInicio(precios[`h:${c.nombre}`], precioHerrajeReferencia(c.nombre)).precio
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
export function renglonesCosto(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, grosorNominal?: number, hoja?: HojaDeGrupo): RenglonCosto[] {
  const lista: RenglonCosto[] = []
  const poner = (k: string, nombre: string, cantidad: number, unidad: RenglonCosto["unidad"], guardado: number, otro: number, deOtro: "inicio" | "herraje") => {
    const precio = guardado || otro
    lista.push({ k, nombre, cantidad, unidad, precio, importe: cantidad * precio, origen: guardado ? "guardado" : otro ? deOtro : "falta" })
  }
  const vistos = new Set<string>()
  // un renglón por precio: el mismo tablero puede venir en dos grupos (el cuerpo con su grosor medido
  // y las cajas de cajón con el cerrado) que se compran y se pagan igual
  const porClave = new Map<string, { fila: RenglonCosto; mayor: number }>()
  for (const p of m.piezas) {
    const { k, nombre } = grupoHoja(p)
    if (vistos.has(k)) continue
    vistos.add(k)
    const suya = hojaDelGrupo(hoja, k)
    const c = clavesDeGrupo(k, grosorNominal, suya)
    const clave = precios[c.exacta] !== undefined ? c.exacta : (c.nominal ?? c.exacta)
    const puesto = precios[clave] !== undefined
    // en otra medida de hoja el renglón lo dice: su precio no es el de la hoja de 1.22 × 2.44
    const visible = esHojaBase(suya) ? nombre : `${nombre}, hoja de ${medidaHoja(suya!)}`
    const n = hojas[nombre] || 0
    const ya = porClave.get(clave)
    if (ya) {
      // lleva el nombre del grupo con más hojas
      if (n > ya.mayor) {
        ya.mayor = n
        ya.fila.nombre = visible
      }
      ya.fila.cantidad += n
      ya.fila.importe = ya.fila.cantidad * ya.fila.precio
      continue
    }
    poner(clave, visible, n, "hoja", numero(precios[clave]), puesto ? 0 : numero(c.inicio), "inicio")
    porClave.set(clave, { fila: lista[lista.length - 1], mayor: n })
  }
  const metros = m.compras.find((c) => c.nombre.startsWith("Canto de PVC"))?.cantidad ?? metrosCanto
  for (const c of repartoCanto(m, metros, precios)) poner(c.k, c.nombre, c.metros, "m", c.inicio ? 0 : c.precio, c.inicio ? c.precio : 0, "inicio")
  for (const c of m.compras) {
    if (/^Canto/.test(c.nombre)) continue
    const k = `h:${c.nombre}`
    // el precio que trae el herraje manda, igual que en el presupuesto
    if (c.precio) poner(k, c.nombre, c.cantidad, "pieza", 0, c.precio, "herraje")
    else {
      const x = precioODeInicio(precios[k], precioHerrajeReferencia(c.nombre))
      poner(k, c.nombre, c.cantidad, "pieza", x.inicio ? 0 : x.precio, x.inicio ? x.precio : 0, "inicio")
    }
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

export function datosPresupuestoMueble(m: MuebleParaPrecio, hojas: Record<string, number>, metrosCanto: number, precios: Record<string, unknown>, ajustes: Partial<AjustesPresupuesto>, cliente = "", grosorNominal?: number, hoja?: HojaDeGrupo): DatosPresupuesto & { faltan: boolean } {
  const a = { ...PRESUPUESTO_INICIO, ...ajustes }
  const c = costoMaterial(m, hojas, metrosCanto, precios, grosorNominal, hoja)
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
