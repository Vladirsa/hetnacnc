// Precio firme: pedidos pagados que el taller no confirmó en 12 horas
// (lib/precio-firme.ts → revisarVencidos). Cada 10 minutos.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { revisarVencidos } from "../lib/precio-firme"

export default async function precioFirmeVencidos(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    await revisarVencidos(knex, logger)
  } catch (e) {
    logger.warn(`[precio-firme-vencidos] ${(e as Error).message}`)
  }
}

export const config = {
  name: "precio-firme-vencidos",
  schedule: "*/10 * * * *",
}
