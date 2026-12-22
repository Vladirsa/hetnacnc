// Pagos que se confirman después de salir de Mercado Pago (OXXO, SPEI, tarjeta en revisión).

/** "hetna_cart_01ABC_1712345678901" → "cart_01ABC" (la referencia la arma modules/mercadopago). */
export function carritoDeReferencia(ref: string | null | undefined): string | null {
  return /^hetna_(cart_[A-Za-z0-9]{10,40})_\d+$/.exec(String(ref || ""))?.[1] ?? null
}

/**
 * Referencia de la ficha viva de un carrito, o null. La marca la pone el API
 * (packages/api/src/lib/pago-pendiente.ts) al ver el pago pendiente en Mercado Pago.
 */
export function fichaViva(metadata: Record<string, unknown> | null | undefined, ahora = Date.now()): string | null {
  const hasta = new Date(String(metadata?.mp_pago_pendiente_hasta || "")).getTime()
  const ref = String(metadata?.mp_pago_ref || "")
  return hasta > ahora && carritoDeReferencia(ref) ? ref : null
}

export const rutaDeEspera = (locale: string, referencia: string) =>
  `/${locale}/checkout/mercadopago?status=pending&external_reference=${encodeURIComponent(referencia)}`

/** Con qué estado regresó el cliente de Mercado Pago (?status= o ?collection_status=). */
export function regresoDeMercadoPago(estado: string | null | undefined): "aprobado" | "pendiente" | "no-pagado" {
  if (estado === "approved") return "aprobado"
  return estado === "pending" || estado === "in_process" ? "pendiente" : "no-pagado"
}
