// Cada 10 minutos: anticipos cobrados con PayPal que no alcanzaron a anotarse
// (se cayó algo justo después de cobrar) o que PayPal dejó pendientes. Los lee en
// PayPal y los anota; nunca cobra. Ver lib/paypal-ordenes.ts.
import { MedusaContainer } from "@medusajs/framework/types"

import { terminarOrdenesPaypal } from "../lib/cotizacion-liga"
import { paypalListo } from "../lib/paypal-api"

export default async function cotizadorPaypalOrdenes(container: MedusaContainer) {
  const logger = container.resolve("logger")
  if (!paypalListo()) return
  try {
    const n = await terminarOrdenesPaypal(logger)
    if (n) logger.info(`[cotizador] ${n} pago(s) de PayPal que faltaban quedaron anotados`)
  } catch (e) {
    logger.error(`[cotizador] no se pudieron revisar las órdenes de PayPal: ${(e as Error).message}`)
  }
}

export const config = {
  name: "cotizador-paypal-ordenes",
  schedule: "4-59/10 * * * *",
}
