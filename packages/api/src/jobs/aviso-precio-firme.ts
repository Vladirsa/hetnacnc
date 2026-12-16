// Cada día a las 12:52 (centro de México): siguiente lote de la invitación a los
// talleres para activar el precio firme (lib/aviso-precio-firme.ts). Cuando ya se
// invitó a todos, no hace nada. AVISO_PRECIO_FIRME=off lo apaga.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoPrecioFirme } from "../lib/aviso-precio-firme"

export default async function avisoPrecioFirme(container: MedusaContainer) {
  if (!process.env.RESEND_API_KEY) return
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoPrecioFirme(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-precio-firme] ${r.enviados} talleres invitados`)
  } catch (e) {
    logger.error(`[aviso-precio-firme] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-precio-firme", schedule: "52 18 * * *" }
