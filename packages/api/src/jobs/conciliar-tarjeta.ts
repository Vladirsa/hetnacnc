// Cada 10 minutos: cobros con tarjeta (Stripe Checkout) sin pedido (lib/conciliar-tarjeta.ts).
import type { MedusaContainer } from "@medusajs/framework/types"

import { conciliarTarjeta } from "../lib/conciliar-tarjeta"

export default async function conciliarTarjetaJob(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await conciliarTarjeta(container)
    if (r.completados || r.avisos) {
      logger.info(`[conciliar-tarjeta] ${r.revisados} pagos revisados, ${r.completados} pedidos creados, ${r.avisos} avisos`)
    }
  } catch (e) {
    logger.error(`[conciliar-tarjeta] no se pudo revisar: ${(e as Error).message}`)
  }
}

export const config = {
  name: "conciliar-tarjeta",
  schedule: "*/10 * * * *",
}
