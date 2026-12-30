// Cada 10 minutos: agranda hasta 5 portadas de diseños subidos con el motor anterior
// (lib/agrandar-portadas.ts). Cuando ya no quedan, sólo es una consulta.
// Se apaga con AGRANDAR_PORTADAS=off.
import type { MedusaContainer } from "@medusajs/framework/types"

import { agrandarPortadas } from "../lib/agrandar-portadas"

export default async function agrandarPortadasJob(container: MedusaContainer) {
  if (process.env.AGRANDAR_PORTADAS === "off") return
  const logger = container.resolve("logger")
  try {
    await agrandarPortadas(container, logger)
  } catch (e) {
    logger.warn(`[agrandar-portadas] falló: ${(e as Error).message}`)
  }
}

export const config = {
  name: "agrandar-portadas",
  schedule: "3,13,23,33,43,53 * * * *",
}
