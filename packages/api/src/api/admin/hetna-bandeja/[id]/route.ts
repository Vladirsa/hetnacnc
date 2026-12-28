// POST /admin/hetna-bandeja/:id { accion: en_proceso | espera | resolver | reabrir | nota, dias?, nota? }
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorBandeja, moverCaso } from "../../../../lib/bandeja"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  try {
    res.json({ caso: await moverCaso(knex, req.params.id, (req.body || {}) as Record<string, unknown>) })
  } catch (e) {
    if (e instanceof ErrorBandeja) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
