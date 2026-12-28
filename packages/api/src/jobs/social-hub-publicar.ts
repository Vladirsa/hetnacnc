// Cada 5 minutos: publica en redes lo programado del Social Hub (lib/social-hub.ts) y
// confirma con TikTok si los borradores llegaron (lib/social-tiktok.ts).
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { publicarPendientes } from "../lib/social-hub"
import { publicarSerieYoutube } from "../lib/social-serie-youtube"
import { mandarPrivado, pilotoAutomatico } from "../lib/social-telegram"
import { revisarEntregasTikTok } from "../lib/social-tiktok"
import { revisarBorradores } from "../lib/social-revisor"

export default async function socialHubPublicar(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    await revisarEntregasTikTok(knex, (texto) => mandarPrivado(knex, { texto }), logger).catch((e: Error) => logger.warn(`[social] entregas de TikTok: ${e.message}`))
    await revisarBorradores(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger).catch((e: Error) => logger.warn(`[social] revisor: ${e.message}`))
    await pilotoAutomatico(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger).catch((e: Error) => logger.warn(`[social] piloto: ${e.message}`))
    await publicarSerieYoutube(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger).catch((e: Error) => logger.warn(`[social] serie de YouTube: ${e.message}`))
    await publicarPendientes(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
  } catch (e) {
    logger.error(`[social] fallo al publicar pendientes: ${(e as Error).message}`)
  }
}

export const config = { name: "social-hub-publicar", schedule: "*/5 * * * *" }
