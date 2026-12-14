// Job diario: jala las licitaciones de gobierno (ComprasMX y otros países) y
// guarda sólo las del giro CNC/metal-mecánica. Ver lib/licitaciones-gobierno.ts
// para la lógica completa y las notas de producción.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sincronizarLicitacionesGobierno } from "../lib/licitaciones-gobierno"
import { avisarNuevasGobierno, recordatoriosGobierno } from "../lib/licitaciones-gobierno-avisos"
import { sincronizarInternacionales } from "../lib/licitaciones-internacionales"

export default async function licitacionesGobiernoSyncJob(container: MedusaContainer) {
  const logger = container.resolve("logger") as any
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const r = await sincronizarLicitacionesGobierno(knex, logger)
  // Otros países (EE.UU., Colombia, Chile, Brasil, Rep. Dominicana)
  await sincronizarInternacionales(knex, logger).catch((e) => logger.warn(`[licitaciones-gobierno] otros países: ${e.message}`))
  // Avisos: sólo si la lectura salió bien (si no, mañana se avisa lo que llegue)
  if (r.ok) await avisarNuevasGobierno(knex, logger).catch((e) => logger.warn(`[licitaciones-gobierno] avisos: ${e.message}`))
  await recordatoriosGobierno(knex, logger).catch((e) => logger.warn(`[licitaciones-gobierno] recordatorios: ${e.message}`))
}

export const config = {
  name: "licitaciones-gobierno-sync",
  schedule: "0 7 * * *", // una vez al día, 7am hora del servidor
}
