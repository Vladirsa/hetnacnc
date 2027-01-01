// Fase 12: la cotización del taller se arma dentro de HETNA.
//
// Antes el taller escribía un precio total y subía su cotización en PDF. Ese
// PDF no se podía comparar con las demás propuestas y a veces traía datos de
// contacto. Ahora el taller llena los conceptos en el formulario (qué es,
// cuántos y a cuánto), el envío y si sus precios llevan IVA; HETNA calcula el
// total y ése es el precio de la propuesta. El cliente ve todas las
// cotizaciones con el mismo formato.
//
// Se guarda en la columna jsonb `cotizacion` de la propuesta:
//   { conceptos: [{ descripcion, cantidad, precio_unitario }], envio, mas_iva }
// Este archivo no importa nada más para poder probarlo solo.

export const MAX_CONCEPTOS = 20
export const TASA_IVA = 0.16
const MAX_MONTO = 50_000_000
const MAX_CANTIDAD = 1_000_000

export type Concepto = { descripcion: string; cantidad: number; precio_unitario: number }
export type Cotizacion = { conceptos: Concepto[]; envio: number; mas_iva: boolean }
export type Totales = { subtotal: number; envio: number; iva: number; total: number }

const r2 = (n: number) => Math.round(n * 100) / 100
const vacio = (v: unknown) => v == null || String(v).trim() === ""
// "4,500", "$ 4500" y "4500.50" sí; "-3" o "abc" no
const numero = (v: unknown) => Number(String(v ?? "").replace(/[\s,$]/g, ""))

function objeto(v: unknown): Record<string, unknown> | null {
  let x = v
  if (typeof x === "string") {
    try {
      x = JSON.parse(x)
    } catch {
      return null
    }
  }
  return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : null
}

const siNo = (v: unknown) => v === true || v === "true" || v === "si" || v === 1

/**
 * Lee la cotización que mandó el taller, con mensajes claros si algo está mal.
 * Sin cotización (otros caminos, como WhatsApp) devuelve `cotizacion: null`.
 */
export function leerCotizacion(
  v: unknown,
  ocultar: (s: string) => string = (s) => s
): { cotizacion: Cotizacion | null; totales?: Totales; error?: string } {
  if (v == null || v === "") return { cotizacion: null }
  const o = objeto(v)
  if (!o || !Array.isArray(o.conceptos)) return { cotizacion: null, error: "La cotización no se pudo leer. Vuelve a llenar los conceptos." }
  const conceptos: Concepto[] = []
  for (const [i, fila] of (o.conceptos as unknown[]).entries()) {
    const f = (fila && typeof fila === "object" ? fila : {}) as Record<string, unknown>
    // Una fila en blanco no cuenta
    if (vacio(f.descripcion) && vacio(f.precio_unitario)) continue
    const n = i + 1
    const descripcion = ocultar(String(f.descripcion ?? "").trim().replace(/\s+/g, " ").slice(0, 160))
    if (!descripcion) return { cotizacion: null, error: `Escribe qué es el concepto ${n}.` }
    const cantidad = vacio(f.cantidad) ? 1 : numero(f.cantidad)
    if (!(Number.isFinite(cantidad) && cantidad > 0 && cantidad <= MAX_CANTIDAD)) return { cotizacion: null, error: `Revisa la cantidad del concepto ${n} (${descripcion}).` }
    const pu = numero(f.precio_unitario)
    if (!(Number.isFinite(pu) && pu >= 0 && pu <= MAX_MONTO)) return { cotizacion: null, error: `Revisa el precio unitario del concepto ${n} (${descripcion}).` }
    conceptos.push({ descripcion, cantidad: Math.round(cantidad * 1000) / 1000, precio_unitario: r2(pu) })
  }
  if (!conceptos.length) return { cotizacion: null, error: "Agrega al menos un concepto con su precio." }
  if (conceptos.length > MAX_CONCEPTOS) return { cotizacion: null, error: `Máximo ${MAX_CONCEPTOS} conceptos por cotización.` }
  const envio = vacio(o.envio) ? 0 : numero(o.envio)
  if (!(Number.isFinite(envio) && envio >= 0 && envio <= MAX_MONTO)) return { cotizacion: null, error: "Revisa el costo de envío." }
  const cotizacion: Cotizacion = { conceptos, envio: r2(envio), mas_iva: siNo(o.mas_iva) }
  const totales = totalesCotizacion(cotizacion)
  if (!(totales.total > 0)) return { cotizacion: null, error: "El total de la cotización tiene que ser mayor a $0." }
  if (totales.total > MAX_MONTO) return { cotizacion: null, error: "El total de la cotización es demasiado alto." }
  return { cotizacion, totales }
}

/** Subtotal de conceptos, envío, IVA (si los precios no lo incluyen) y total. */
export function totalesCotizacion(c: Cotizacion): Totales {
  const subtotal = r2(c.conceptos.reduce((a, x) => a + r2(x.cantidad * x.precio_unitario), 0))
  const envio = r2(c.envio || 0)
  const iva = c.mas_iva ? r2((subtotal + envio) * TASA_IVA) : 0
  return { subtotal, envio, iva, total: r2(subtotal + envio + iva) }
}

/** La cotización guardada, ya limpia (para el historial de versiones); null si no hay. */
export function limpiarCotizacion(v: unknown): Cotizacion | null {
  const r = leerCotizacion(v)
  return r.error ? null : r.cotizacion
}

/**
 * La cotización que ve el cliente, sólo si su total todavía es el precio de la
 * propuesta (±$1). Si el precio cambió por otro camino (una contraoferta
 * aceptada, WhatsApp), ya no cuadra y no se muestra.
 */
export function cotizacionVigente(v: unknown, precio: number): (Cotizacion & Totales) | null {
  const c = limpiarCotizacion(v)
  if (!c) return null
  const t = totalesCotizacion(c)
  return Math.abs(t.total - Number(precio)) <= 1 ? { ...c, ...t } : null
}
