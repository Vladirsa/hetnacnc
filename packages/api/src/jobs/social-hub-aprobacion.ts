// Cada hora (minuto 31): a la hora configurada manda por Telegram los
// borradores del día para aprobarlos desde el celular. A las 10:31, además, lo que
// conviene compartir en el grupo y el canal de WhatsApp (lib/whatsapp-comunidad.ts).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { avisoDiario, mandarPrivado } from "../lib/social-telegram"
import { avisoComunidad } from "../lib/whatsapp-comunidad"

export default async function socialHubAprobacion(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await avisoDiario(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
  } catch (e) {
    logger.error(`[social] aviso por Telegram: ${(e as Error).message}`)
  }
  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    await avisoComunidad(knex, (texto) => mandarPrivado(knex, { texto }), logger)
  } catch (e) {
    logger.error(`[comunidad] mensajes de WhatsApp: ${(e as Error).message}`)
  }
}

export const config = { name: "social-hub-aprobacion", schedule: "31 * * * *" }
