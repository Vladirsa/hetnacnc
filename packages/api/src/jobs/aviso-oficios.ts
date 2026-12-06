// Cada día a las 12:13 (centro de México): manda el siguiente lote del aviso
// para que talleres y artesanos marquen sus oficios (lib/aviso-oficios.ts).
// Cuando ya se avisó a todos, no hace nada.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoOficios } from "../lib/aviso-oficios"

export default async function avisoOficios(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoOficios(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-oficios] ${r.enviados} talleres avisados`)
  } catch (e) {
    logger.error(`[aviso-oficios] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-oficios", schedule: "13 18 * * *" }
