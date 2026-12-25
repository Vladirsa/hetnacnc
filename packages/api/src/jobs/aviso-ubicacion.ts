// Cada día a las 11:52 (centro de México), desde el 30 de diciembre de 2026: pide su
// ciudad y estado a los talleres que no los han puesto (lib/aviso-ubicacion.ts).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoUbicacion } from "../lib/aviso-ubicacion"

export default async function avisoUbicacion(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoUbicacion(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-ubicacion] ${r.enviados} talleres avisados`)
  } catch (e) {
    logger.error(`[aviso-ubicacion] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-ubicacion", schedule: "52 17 * * *" }
