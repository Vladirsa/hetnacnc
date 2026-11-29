// Cada 5 minutos: dibujos con medidas de las fresas y brocas (lib/dibujos-fresas-auto.ts).
import { MedusaContainer } from "@medusajs/framework/types"

import { dibujosFresasPendientes } from "../lib/dibujos-fresas-auto"

export default async function dibujosFresas(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    await dibujosFresasPendientes(container, logger)
  } catch (e) {
    logger.warn(`[dibujos-fresas] ${(e as Error).message}`)
  }
}

export const config = { name: "dibujos-fresas", schedule: "*/5 * * * *" }
