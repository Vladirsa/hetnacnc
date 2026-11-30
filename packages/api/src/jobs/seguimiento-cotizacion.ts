// Cada hora (lunes a sábado de 10 a 19 h): a las solicitudes de 2 días le
// escribe al cliente por WhatsApp «¿cómo le fue? ¿ya le resolvieron?»
// (lib/seguimiento-cotizacion). SEGUIMIENTO_COTIZACION=off lo apaga.
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { correrSeguimientos } from "../lib/seguimiento-cotizacion"

export default async function seguimientoCotizacion(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await correrSeguimientos(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
  } catch (e) {
    logger.error(`[seguimiento-cotizacion] ${(e as Error).message}`)
  }
}

export const config = { name: "seguimiento-cotizacion", schedule: "27 * * * *" }
