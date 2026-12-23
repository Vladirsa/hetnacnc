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

export type PrecioCliente = { material: number; manoObra: number; costo: number; ganancia: number; subtotal: number; iva: number; total: number }

const r2 = (n: number) => Math.round(n * 100) / 100

export function precioCliente(material: number, a: AjustesVenta): PrecioCliente {
  const mat = Math.max(0, material || 0)
  const costo = mat + a.manoObra
  const subtotal = costo * (1 + a.margen / 100)
  const iva = a.iva ? subtotal * IVA : 0
  return { material: r2(mat), manoObra: r2(a.manoObra), costo: r2(costo), ganancia: r2(subtotal - costo), subtotal: r2(subtotal), iva: r2(iva), total: r2(subtotal + iva) }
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
