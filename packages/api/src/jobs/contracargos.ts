// Cada hora: contracargos de Mercado Pago y disputas de PayPal de la tienda
// (lib/contracargos.ts). Los de Stripe llegan al momento por api/stripe-webhook.
import type { MedusaContainer } from "@medusajs/framework/types"

import { revisarContracargosMercadoPago, revisarDisputasPayPal } from "../lib/contracargos"

export default async function contracargosJob(container: MedusaContainer) {
  const logger = container.resolve("logger")
  for (const [nombre, fn] of [["Mercado Pago", revisarContracargosMercadoPago], ["PayPal", revisarDisputasPayPal]] as const) {
    try {
      const n = await fn(container)
      if (n) logger.warn(`[contracargos] ${n} nuevo(s) en ${nombre}`)
    } catch (e) {
      logger.error(`[contracargos] no se pudo revisar ${nombre}: ${(e as Error).message}`)
    }
  }
}

export const config = {
  name: "contracargos",
  schedule: "17 * * * *",
}
