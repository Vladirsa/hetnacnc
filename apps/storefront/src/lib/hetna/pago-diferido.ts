// Pagos que se confirman después de salir de Mercado Pago (OXXO, SPEI, tarjeta en revisión).

/** "hetna_cart_01ABC_1712345678901" → "cart_01ABC" (la referencia la arma modules/mercadopago). */
export function carritoDeReferencia(ref: string | null | undefined): string | null {
  return /^hetna_(cart_[A-Za-z0-9]{10,40})_\d+$/.exec(String(ref || ""))?.[1] ?? null
}

/** Con qué estado regresó el cliente de Mercado Pago (?status= o ?collection_status=). */
export function regresoDeMercadoPago(estado: string | null | undefined): "aprobado" | "pendiente" | "no-pagado" {
  if (estado === "approved") return "aprobado"
  return estado === "pending" || estado === "in_process" ? "pendiente" : "no-pagado"
}
