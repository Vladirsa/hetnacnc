// Cada día a las 11:36 (centro de México), desde el 28 de diciembre de 2026: manda
// el siguiente lote del aviso «Publica tus productos por WhatsApp»
// (lib/aviso-vender-whatsapp.ts). Cuando ya se avisó a todos, no hace nada.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoVenderWhatsapp } from "../lib/aviso-vender-whatsapp"

export default async function avisoVenderWhatsapp(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoVenderWhatsapp(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-vender] ${r.enviados} talleres avisados`)
  } catch (e) {
    logger.error(`[aviso-vender] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-vender-whatsapp", schedule: "36 17 * * *" }
