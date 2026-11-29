// POST /store/maquinas/preguntar { product_id, nombre, email, pregunta } -> pregunta pública
// al vendedor (se publica cuando la responde). lib/maquinas/comunidad.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ipCliente } from "../../../../lib/ip-cliente"
import { ErrorComunidad, preguntar } from "../../../../lib/maquinas/comunidad"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  try {
    res.json(await preguntar(req.scope, knex, req.scope.resolve("logger"), (req.body || {}) as any, ipCliente(req as any)))
  } catch (e) {
    if (e instanceof ErrorComunidad) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
