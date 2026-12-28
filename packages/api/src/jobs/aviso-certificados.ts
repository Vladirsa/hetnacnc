// Cada día a las 11:08 (centro de México): invita a los talleres que faltan a
// subir sus certificados (lib/aviso-certificados.ts). Cuando ya se avisó a
// todos, no hace nada.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoCertificados } from "../lib/aviso-certificados"

export default async function avisoCertificados(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoCertificados(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-certificados] ${r.enviados} talleres invitados`)
  } catch (e) {
    logger.error(`[aviso-certificados] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-certificados", schedule: "8 17 * * *" }
