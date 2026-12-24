// Cada mañana (9:47, centro de México): tendencias de YouTube (alarma si un
// video hace 10× la media de su canal) y retención de los videos del Estudio
// (le deja notas al guionista), si Google está conectado. Después, una vez por
// semana y con o sin Google, las 10 ideas de la semana (estudio-ideas.ts).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { estadoGoogle, revisarRetencion, revisarTendencias } from "../lib/fabrica/estudio-datos"
import { generarIdeas } from "../lib/fabrica/estudio-ideas"

export default async function estudioDatos(container: MedusaContainer) {
  const logger = container.resolve("logger")
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  try {
    if ((await estadoGoogle(knex)).conectado) {
      const t = await revisarTendencias(knex, logger)
      const r = await revisarRetencion(knex, logger)
      logger.info(`[estudio-datos] tendencias: ${t.revisados} videos, ${t.alarmas.length} alarmas · retención: ${r.notas.length} notas`)
    }
  } catch (e) {
    logger.error(`[estudio-datos] ${(e as Error).message}`)
  }
  // Corre a diario, pero sólo hace ideas si aún no hay de esta semana (así un lunes caído se repone)
  await generarIdeas(knex, logger).catch((e) => logger.error(`[estudio-ideas] ${(e as Error).message}`))
}

export const config = { name: "estudio-datos", schedule: "47 15 * * *" }
