// Cada noche (12:11 am, centro de México): si está prendido, hace UN video para niños con el
// siguiente tema de la lista y sus 3 cortos (lib/fabrica/ninos-diario). No publica nada.
// Va temprano para terminar antes del video diario de HETNA (3:23 am).
import { MedusaContainer } from "@medusajs/framework/types"

import { ninosDelDia } from "../lib/fabrica/ninos-diario"

export default async function ninosDiario(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const r = await ninosDelDia(container, logger)
    if (!r.hecho) logger.info(`[ninos-diario] hoy no: ${r.motivo}`)
  } catch (e) {
    logger.error(`[ninos-diario] ${(e as Error).message}`)
  }
}

export const config = { name: "ninos-diario", schedule: "11 6 * * *" }
