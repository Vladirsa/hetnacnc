// Formato de precios con tipo de cambio (cliente y servidor). Los precios
// base están en MXN; en /us se muestran en USD con el MXN como referencia.
// Se cobra en MXN (Mercado Pago / checkout en pesos).

export type TipoCambio = { mxnPorUsd: number; fecha: string; fuente: string }

export const esLocaleUsd = (locale?: string | null) => (locale || "").toLowerCase() === "us"

export function aUsd(precioMXN: number, tc: TipoCambio): number {
  if (!(tc.mxnPorUsd > 0)) return NaN
  return precioMXN / tc.mxnPorUsd
}

const usdFmt = (n: number) =>
  "US$" + n.toLocaleString("en-US", { minimumFractionDigits: n < 100 ? 2 : 0, maximumFractionDigits: n < 100 ? 2 : 0 })
const mxnFmt = (n: number) =>
  "$" + n.toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: n < 100 ? 2 : 0 })

/**
 * En /us: "US$X (≈ $Y MXN, TC del día Z)". En cualquier otro locale, o sin
 * tipo de cambio válido: "$Y MXN".
 */
export function formatear(precioMXN: number, locale?: string | null, tc?: TipoCambio | null, opciones?: { corto?: boolean }): string {
  if (!esLocaleUsd(locale) || !tc || !(tc.mxnPorUsd > 0)) return `${mxnFmt(precioMXN)} MXN`
  const usd = usdFmt(aUsd(precioMXN, tc))
  if (opciones?.corto) return `${usd} (≈ ${mxnFmt(precioMXN)} MXN)`
  return `${usd} (≈ ${mxnFmt(precioMXN)} MXN, TC del día ${tc.mxnPorUsd.toFixed(2)})`
}

/** Sólo la parte en USD (sin MXN); devuelve null si no aplica. */
export function soloUsd(precioMXN: number, locale?: string | null, tc?: TipoCambio | null): string | null {
  if (!esLocaleUsd(locale) || !tc || !(tc.mxnPorUsd > 0)) return null
  return usdFmt(aUsd(precioMXN, tc))
}

export const LEYENDA_COBRO_MXN = "Charged in MXN; USD shown at today's exchange rate."
