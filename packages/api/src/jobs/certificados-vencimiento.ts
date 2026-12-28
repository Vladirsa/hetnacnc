// Cada día a las 10:12 (centro de México): avisa de los certificados por vencer
// y quita del perfil los que vencieron (lib/certificados-vencimiento.ts).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { revisarVencimientos } from "../lib/certificados-vencimiento"

export default async function certificadosVencimiento(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await revisarVencimientos(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
    if (r.por_vencer || r.vencidas) logger.info(`[certificados] ${r.por_vencer} por vencer avisados, ${r.vencidas} vencidos fuera del perfil`)
  } catch (e) {
    logger.error(`[certificados] ${(e as Error).message}`)
  }
}

export const config = { name: "certificados-vencimiento", schedule: "12 16 * * *" }
