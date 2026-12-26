// Cada 2 minutos: sigue con la cola de «Cortos desde un video» (Estudio). La
// cola avanza sola al agregar videos; esto la retoma si el servidor se reinició.
import { MedusaContainer } from "@medusajs/framework/types"

import { atenderCola } from "../lib/fabrica/cortos-video"

export default async function cortosCola(container: MedusaContainer) {
  const logger = container.resolve("logger")
  // Puede tardar horas: no se espera (atenderCola no deja que haya dos a la vez)
  atenderCola(container, logger).catch((e) => logger.warn(`[cortos] cola: ${(e as Error).message}`))
}

export const config = { name: "cortos-cola", schedule: "*/2 * * * *" }
