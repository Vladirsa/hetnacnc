// De lunes a viernes, 11:23 y 16:23 (Ciudad de México): seguimiento por
// WhatsApp con una herramienta que la persona todavía no usa, sólo a números
// verificados y con todas las reglas de lib/whatsapp-promo.ts (una cada 7 días,
// nada si ya le llegó otro mensaje, BAJA respetada). WHATSAPP_PROMO=off lo apaga.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { correrPromosWhatsapp } from "../lib/whatsapp-promo"

export default async function whatsappPromo(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await correrPromosWhatsapp(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
  } catch (e) {
    logger.error(`[whatsapp-promo] ${(e as Error).message}`)
  }
}

// UTC (el servidor): 17:23 y 22:23 = 11:23 y 16:23 en Ciudad de México
export const config = { name: "whatsapp-promo", schedule: "23 17,22 * * 1-5" }
