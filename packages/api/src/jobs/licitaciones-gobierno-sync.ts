// Job diario: jala las licitaciones de gobierno (fuente oficial, gratis) y
// guarda sólo las del giro CNC/metal-mecánica. Ver lib/licitaciones-gobierno.ts
// para la lógica completa y las notas de producción.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sincronizarLicitacionesGobierno } from "../lib/licitaciones-gobierno"

export default async function licitacionesGobiernoSyncJob(container: MedusaContainer) {
  const logger = container.resolve("logger") as any
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  await sincronizarLicitacionesGobierno(knex, logger)
}

export const config = {
  name: "licitaciones-gobierno-sync",
  schedule: "0 7 * * *", // una vez al día, 7am hora del servidor
}
