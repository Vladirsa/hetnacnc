// El Agente de WhatsApp aprende y da seguimiento (lib/agente-mejora.ts):
//   - 7:13 de CDMX: revisa las pláticas de ayer, guarda sus lecciones y manda el
//     resumen a Telegram;
//   - cada hora (9 a 20 h): un seguimiento a quien dejó de contestar hace ~20 h.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { revisarPlaticas, seguimientoPlaticas } from "../lib/agente-mejora"

export default async function agenteMejora(container: MedusaContainer) {
  const logger = container.resolve("logger")
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const h = Number(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City", hour: "numeric", hour12: false })) % 24
  if (h === 7) await revisarPlaticas(knex, logger).catch((e: Error) => logger.warn(`[agente-mejora] revisión: ${e.message}`))
  await seguimientoPlaticas(knex, logger).catch((e: Error) => logger.warn(`[agente-mejora] seguimiento: ${e.message}`))
}

export const config = { name: "agente-mejora", schedule: "13 * * * *" }
