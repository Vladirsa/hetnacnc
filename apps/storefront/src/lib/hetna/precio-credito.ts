// Precio de un crédito HETNA en pesos mexicanos, decidido por el dueño
// (dic 2026). Cambiar aquí cambia todos los textos del sitio.
export const PRECIO_CREDITO_MXN = 5

/** "$5 MXN" o, para n créditos, "$25 MXN". */
export function precioCreditosTexto(creditos = 1): string {
  return `$${(creditos * PRECIO_CREDITO_MXN).toLocaleString("es-MX")} MXN`
}

// Lo que pagas por cada paquete (créditos pagados × precio; los paquetes
// grandes regalan créditos extra). Igual que PAQUETES del API
// (packages/api/src/lib/creditos-compra.ts).
const PAGADOS: Record<string, number> = {
  "creditos-3d-prueba": 5,
  "creditos-3d-basico": 10,
  "creditos-3d-estandar": 20,
  "creditos-3d-pro": 50,
}

/** Precio de un paquete de créditos de la tienda, para que la tarjeta no
 *  diga "Próximamente". Manda metadata.precio_mxn (lo pone el panel); si no,
 *  créditos pagados × precio del crédito. null si no es un paquete. */
export function precioPaqueteCreditos(producto?: { handle?: string | null; metadata?: Record<string, unknown> | null } | null): string | null {
  const m = producto?.metadata || {}
  if (m.producto_creditos_3d !== true && m.producto_creditos_3d !== "true") return null
  const fijo = Number(m.precio_mxn)
  if (fijo > 0) return `$${fijo.toLocaleString("es-MX")} MXN`
  const pagados = PAGADOS[producto?.handle || ""] || Number(m.creditos_otorgados)
  return pagados > 0 ? precioCreditosTexto(pagados) : null
}
