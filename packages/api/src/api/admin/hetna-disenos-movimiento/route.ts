// Dashboard > Diseños sin movimiento (lib/disenos-sin-movimiento.ts). Sólo lectura.
//   GET /admin/hetna-disenos-movimiento -> { reglas, resumen, disenos }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { disenosSinMovimiento } from "../../../lib/disenos-sin-movimiento"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  try {
    res.json(await disenosSinMovimiento(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)))
  } catch (e) {
    res.status(500).json({ message: (e as Error).message })
  }
}
