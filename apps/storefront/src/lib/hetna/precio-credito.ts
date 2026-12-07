// Precio de un crédito HETNA en pesos mexicanos, decidido por el dueño
// (dic 2026). Cambiar aquí cambia todos los textos del sitio.
export const PRECIO_CREDITO_MXN = 5

/** "$5 MXN" o, para n créditos, "$25 MXN". */
export function precioCreditosTexto(creditos = 1): string {
  return `$${(creditos * PRECIO_CREDITO_MXN).toLocaleString("es-MX")} MXN`
}
