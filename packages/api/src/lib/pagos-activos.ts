// Qué formas de pago se le enseñan al cliente en el checkout (30 nov 2026).
//
// - Tarjeta (Stripe): sólo si hay llave de Stripe (si no, el cliente la elegía y
//   le salía «El pago con tarjeta todavía no está activo»).
// - PayPal: apagado desde el 26 dic 2026 (paypalSeOfrece en lib/paypal-api.ts). Si
//   PayPal contesta PAYEE_ACCOUNT_RESTRICTED (cuenta del vendedor restringida),
//   se esconde 6 horas para no mostrar un error en inglés a cada cliente; cuando
//   se arregla la cuenta en PayPal vuelve a salir sola.
// - PAGOS_PAUSADOS (env, opcional): proveedores a esconder a mano, p. ej. "paypal".
import { stripeListo } from "./stripe-api"
import { paypalSeOfrece } from "./paypal-api"

const HORAS_PAUSA = 6
let paypalRestringidoHasta = 0

/** Marca a PayPal como restringido (lo llama el proveedor al recibir el error). */
export function avisarErrorPaypal(mensaje: string) {
  if (/PAYEE_ACCOUNT_RESTRICTED|ACCOUNT_RESTRICTED|PAYEE_ACCOUNT_LOCKED/i.test(mensaje)) {
    paypalRestringidoHasta = Date.now() + HORAS_PAUSA * 3600_000
    return true
  }
  return false
}

export function pagoActivo(id: string, ahora = Date.now()): boolean {
  const pausados = String(process.env.PAGOS_PAUSADOS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean)
  const i = id.toLowerCase()
  if (pausados.some((p) => i.includes(p))) return false
  if (i.includes("tarjeta") && !stripeListo()) return false
  if (i.includes("paypal") && (!paypalSeOfrece() || ahora < paypalRestringidoHasta)) return false
  return true
}

export const _reiniciarPausas = () => { paypalRestringidoHasta = 0 }
