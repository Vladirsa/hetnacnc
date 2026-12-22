// Dos preguntas del checkout que se contestaban mal (revisión del pago, dic 2026):
//
//  - ¿La liga de pago todavía sirve? Stripe Checkout la vence a las 24 h y PayPal
//    en unas horas, pero el checkout reutilizaba la misma mientras el total no
//    cambiara. Quien volvía por el correo de «dejaste algo en tu carrito» tocaba
//    «Pagar» y caía en una página vencida.
//  - ¿Ya hay dirección? Medusa le pone a todo carrito nuevo una dirección con
//    sólo el país, así que `!!cart.shipping_address` siempre dice que sí.
import { isPaypal, isTarjeta } from "../constants"

const HORA = 3_600_000

type SesionPago = { provider_id?: string; data?: unknown } | null | undefined

// La hora de la liga la pone el servidor. Un celular con el reloj adelantado vería
// vencida una liga recién hecha y nunca podría pagar: se corrige con la hora del
// servidor que manda la página del checkout.
let desfase = 0
let ultimaHora = 0

export function ajustarReloj(horaServidor: number, ahora = Date.now()) {
  // Sólo al llegar una hora nueva: repetir la misma más tarde la atrasaría
  if (!horaServidor || horaServidor === ultimaHora) return
  ultimaHora = horaServidor
  desfase = horaServidor - ahora
}

/** Con margen: la liga se renueva antes de que el proveedor la venza. */
function vidaDeLaLiga(providerId?: string): number | null {
  if (isTarjeta(providerId)) return 23 * HORA
  if (isPaypal(providerId)) return 2 * HORA
  return null // las preferencias de Mercado Pago no traen fecha de vencimiento
}

/**
 * Los tres proveedores guardan en la sesión `referencia: hetna_<carrito>_<hora en ms>`
 * (packages/api/src/modules/*): de ahí sale cuándo se creó la liga.
 * Sin referencia legible no se puede saber: se da por buena.
 */
export function ligaVencida(sesion: SesionPago, ahora = Date.now() + desfase): boolean {
  const vida = vidaDeLaLiga(sesion?.provider_id)
  if (!vida) return false
  const referencia = (sesion?.data as { referencia?: unknown } | undefined)?.referencia
  const creada = Number(/_(\d{13})$/.exec(String(referencia ?? ""))?.[1])
  return Number.isFinite(creada) && ahora - creada > vida
}

export function direccionCompleta(dir: { address_1?: string | null; postal_code?: string | null } | null | undefined): boolean {
  return !!(dir?.address_1?.trim() && dir?.postal_code?.trim())
}
