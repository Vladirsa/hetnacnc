// Publicación semanal de la app del Cotizador (lib/cotizador-semanal.ts).
// Corre los martes a las 11:13 del centro de México (17:13 UTC).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { publicarCotizadorSemanal } from "../lib/cotizador-semanal"

export default async function cotizadorSemanal(container: MedusaContainer) {
  const logger = container.resolve("logger")
  const knex: any = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  try {
    await publicarCotizadorSemanal(knex, logger)
  } catch (e) {
    logger.warn(`[cotizador-semanal] ${(e as Error).message}`)
  }
}

export const config = {
  name: "cotizador-semanal",
  schedule: "13 17 * * 2",
}
