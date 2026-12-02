// Cada día (3:29 am, centro de México): imagen y video de un producto de la tienda;
// De madrugada para que el video salga animado (HyperFrames sólo trabaja de 2 a 6 am;
// a las 10:29 siempre salía el video viejo de diapositivas. Cambio del 1 dic 2026).
// martes y viernes de un artículo del blog; lunes y jueves de una herramienta.
import { MedusaContainer } from "@medusajs/framework/types"

import { promocionesDelDia } from "../lib/fabrica/promociones"

export default async function promocionesDiarias(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await promocionesDelDia(container, logger)
  } catch (e) {
    logger.error(`[promo] fallo: ${(e as Error).message}`)
  }
}

export const config = { name: "promociones-diarias", schedule: "29 9 * * *" }
