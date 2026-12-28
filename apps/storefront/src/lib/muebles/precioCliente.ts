// Precio al cliente: del costo del material al precio de venta, con la mano de obra y la
// ganancia del taller. Es la misma cuenta que hace el Presupuesto PDF (lib/generador/
// planosTaller.ts): (material + mano de obra) × (1 + ganancia %) y luego el IVA.
// Sin pantalla ni navegador: lo usan Cuarto completo y Un mueble.
import { PRESUPUESTO_INICIO } from "@/lib/generador/presupuestoMueble"

export const IVA = 0.16

/** Lo que el taller pone una vez y vale para todos sus muebles. */
export type AjustesVenta = { manoObra: number; margen: number; iva: boolean }

export const VENTA_INICIO: AjustesVenta = { manoObra: PRESUPUESTO_INICIO.manoObra, margen: PRESUPUESTO_INICIO.margen, iva: PRESUPUESTO_INICIO.iva }

/** Un número de lo que la persona escribe: «$1,500», «30 %», «1500.50». Lo que no se entiende es 0. */
export function numeroEscrito(x: unknown): number {
  const n = typeof x === "number" ? x : parseFloat(String(x ?? "").replace(/[$,%\s]/g, ""))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** Lo guardado puede venir incompleto, de una versión vieja o con texto: siempre sale algo usable. */
export function ventaValida(x: unknown): AjustesVenta {
  const a = (x && typeof x === "object" ? x : {}) as Record<string, unknown>
  return {
    manoObra: numeroEscrito(a.manoObra),
    // ganancia de 0 % sí se vale (vender al costo); sólo si no hay nada guardado va la de inicio
    margen: a.margen === undefined || a.margen === null || a.margen === "" ? VENTA_INICIO.margen : Math.min(1000, numeroEscrito(a.margen)),
    iva: a.iva !== false,
  }
}

/** Cobros además del material y la mano de obra: la cubierta lleva ganancia; instalación y flete se cobran tal cual. */
export type CobrosAparte = { cubierta: number; instalacion: number; flete: number }
export type PrecioCliente = CobrosAparte & { material: number; manoObra: number; costo: number; ganancia: number; subtotal: number; iva: number; total: number }

const r2 = (n: number) => Math.round(n * 100) / 100

export function precioCliente(material: number, a: AjustesVenta, x: CobrosAparte = { cubierta: 0, instalacion: 0, flete: 0 }): PrecioCliente {
  const mat = Math.max(0, material || 0)
  const conGanancia = mat + a.manoObra + x.cubierta
  const costo = conGanancia + x.instalacion + x.flete
  const subtotal = conGanancia * (1 + a.margen / 100) + x.instalacion + x.flete
  const iva = a.iva ? subtotal * IVA : 0
  return { material: r2(mat), manoObra: r2(a.manoObra), cubierta: r2(x.cubierta), instalacion: r2(x.instalacion), flete: r2(x.flete), costo: r2(costo), ganancia: r2(subtotal - costo), subtotal: r2(subtotal), iva: r2(iva), total: r2(subtotal + iva) }
}

/**
 * Lo que se escribe en «hetna-presupuesto» al cambiar la mano de obra o la ganancia: lo demás
 * que ya estaba guardado (taller, teléfono, anticipo…) se queda, y los textos que enseña el
 * editor pieza por pieza quedan iguales a los números.
 */
export function guardarVenta(antes: unknown, a: AjustesVenta): Record<string, unknown> {
  const base = antes && typeof antes === "object" && !Array.isArray(antes) ? (antes as Record<string, unknown>) : {}
  return { ...base, manoObra: a.manoObra, manoObraTxt: a.manoObra ? String(a.manoObra) : "", margen: a.margen, margenTxt: String(a.margen), iva: a.iva }
}

/** ¿El taller pidió que el PDF de Cuarto completo lleve el precio al cliente? De inicio no. */
export const ventaEnPdf = (x: unknown): boolean => !!x && typeof x === "object" && (x as Record<string, unknown>).enPdf === true

/** Lo que el PDF del proyecto enseña cuando lleva el precio al cliente (sin costo del material ni ganancia a la vista). */
export type VentaPdf = { subtotal: number; iva: number; total: number; conIva: boolean; taller: string; telefono: string; condiciones: string[] }

const corto = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "")

/**
 * Del presupuesto guardado y el costo del material, lo que va en el PDF; undefined si el taller
 * no lo pidió o no hay material que cobrar (el PDF sale como antes, sólo con el material).
 */
export function ventaPdf(guardado: unknown, material: number): VentaPdf | undefined {
  if (!ventaEnPdf(guardado) || !(material > 0)) return undefined
  const g = guardado as Record<string, unknown>
  const a = ventaValida(g)
  const p = precioCliente(material, a)
  const anticipo = Math.min(100, Math.max(0, Math.round(numeroEscrito(g.anticipo))))
  const vigencia = Math.min(365, Math.round(numeroEscrito(g.vigencia)))
  const entrega = corto(g.entrega, 40)
  return {
    subtotal: p.subtotal,
    iva: p.iva,
    total: p.total,
    conIva: a.iva,
    taller: corto(g.taller, 60),
    telefono: corto(g.telefono, 30),
    condiciones: [anticipo ? `Anticipo: ${anticipo}%` : "", entrega ? `Entrega: ${entrega}` : "", vigencia ? `Vigencia: ${vigencia} días` : ""].filter(Boolean),
  }
}

/** Lo que se manda al Cotizador (la app del taller) para que ahí quede la cotización con su folio. */
export type PedidoCotizador = { partidas: { concepto: string; cantidad: number; precio: number }[]; iva: boolean; anticipo_pct: number; vigencia_dias: number; notas: string; /** lo que paga el cliente, con IVA si lo lleva */ total: number }

/**
 * La cotización de un mueble o de un cuarto para el Cotizador: la fabricación en una partida y, si se
 * cobran, la cubierta, la instalación y el flete en la suya; precios al cliente antes de IVA (el cliente no ve el costo del material ni la ganancia), y el anticipo, la
 * vigencia y la entrega que el taller ya tiene guardados. null si no hay material que cobrar.
 */
export function pedidoCotizador(nombre: string, material: number, guardado: unknown, detalle = "", cobros?: CobrosAparte & { manoObra: number; partidas: PedidoCotizador["partidas"] }): PedidoCotizador | null {
  if (!(material > 0)) return null
  const g = (guardado && typeof guardado === "object" && !Array.isArray(guardado) ? guardado : {}) as Record<string, unknown>
  const a = { ...ventaValida(g), ...(cobros ? { manoObra: cobros.manoObra } : {}) }
  const p = precioCliente(material, a, cobros)
  const fabricacion = precioCliente(material, a).subtotal
  const dato = (x: unknown, inicio: number) => (x === undefined || x === null || x === "" ? inicio : numeroEscrito(x))
  const anticipo = Math.min(100, Math.max(0, Math.round(dato(g.anticipo, PRESUPUESTO_INICIO.anticipo))))
  const vigencia = Math.min(365, Math.max(1, Math.round(dato(g.vigencia, PRESUPUESTO_INICIO.vigencia)) || PRESUPUESTO_INICIO.vigencia))
  const entrega = g.entrega === undefined ? PRESUPUESTO_INICIO.entrega : corto(g.entrega, 40)
  const que = nombre.trim().slice(0, 120) || "mueble a la medida"
  return {
    partidas: [{ concepto: `Fabricación de ${que}, con materiales y herrajes`, cantidad: 1, precio: fabricacion }, ...(cobros?.partidas ?? [])],
    iva: a.iva,
    anticipo_pct: anticipo,
    vigencia_dias: vigencia,
    notas: [detalle.trim(), entrega ? `Entrega: ${entrega} a partir del anticipo.` : ""].filter(Boolean).join(" ").slice(0, 600),
    total: p.total,
  }
}
