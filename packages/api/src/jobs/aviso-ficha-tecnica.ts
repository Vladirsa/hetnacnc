// Cada día a las 11:23 (centro de México): manda el siguiente lote del aviso
// para que los talleres llenen su ficha técnica (lib/aviso-ficha-tecnica.ts).
// Cuando ya se avisó a todos, no hace nada.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loteAvisoFichaTecnica } from "../lib/aviso-ficha-tecnica"

export default async function avisoFichaTecnica(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await loteAvisoFichaTecnica(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.enviados) logger.info(`[aviso-ficha] ${r.enviados} talleres avisados`)
  } catch (e) {
    logger.error(`[aviso-ficha] ${(e as Error).message}`)
  }
}

export const config = { name: "aviso-ficha-tecnica", schedule: "23 17 * * *" }
