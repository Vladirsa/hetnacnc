// GET /store/hetna-casos — trabajos reales publicados (con permiso del cliente)
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { casosPublicos } from "../../../lib/casos-reales"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  res.json({ casos: await casosPublicos(knex) })
}
