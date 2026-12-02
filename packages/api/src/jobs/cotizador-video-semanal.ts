// Video de la semana del Cotizador (lib/cotizador-semanal.ts → videoCotizadorSemanal).
// Corre los martes a las 3:13 am del centro de México (9:13 UTC): de madrugada,
// para que armar el video no le quite procesador a la tienda.
import { MedusaContainer } from "@medusajs/framework/types"

import { videoCotizadorSemanal } from "../lib/cotizador-semanal"

export default async function cotizadorVideoSemanal(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await videoCotizadorSemanal(container, logger)
  } catch (e) {
    logger.warn(`[cotizador-video-semanal] ${(e as Error).message}`)
  }
}

export const config = {
  name: "cotizador-video-semanal",
  schedule: "13 9 * * 2",
}
