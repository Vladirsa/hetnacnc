// Cada 30 minutos: huella de hasta 5 diseños que se subieron antes de que existiera
// el aviso de repetidos (lib/huellas-pendientes.ts). Cuando ya no quedan, sólo es
// una consulta. Se apaga con HUELLAS_DISENOS=off.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { huellasPendientes } from "../lib/huellas-pendientes"

export default async function huellasDisenos(container: MedusaContainer) {
  if (process.env.HUELLAS_DISENOS === "off") return
  const logger = container.resolve("logger")
  try {
    await huellasPendientes(container.resolve(ContainerRegistrationKeys.PG_CONNECTION), logger)
  } catch (e) {
    logger.warn(`[huellas-disenos] falló: ${(e as Error).message}`)
  }
}

export const config = {
  name: "huellas-disenos",
  schedule: "11,41 * * * *",
}
