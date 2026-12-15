// GET /store/hetna-gobierno-estados -> los 32 estados de México con cuántas
// licitaciones de gobierno abiertas tienen (del giro y en total). Pública.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { conteosPorEstado } from "../../../lib/licitaciones-gobierno"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  res.json({ estados: await conteosPorEstado(knex) })
}
