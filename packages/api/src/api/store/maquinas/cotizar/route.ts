// POST /store/maquinas/cotizar { offer_id, nombre, email, telefono?, ciudad?, mensaje? }
// "Cotizar con este vendedor" (lib/maquinas/cotizar).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ipCliente } from "../../../../lib/ip-cliente"
import { ErrorCotizar, cotizarMaquina } from "../../../../lib/maquinas/cotizar"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  const actor = (req as any).auth_context?.actor_type === "customer" ? (req as any).auth_context?.actor_id : null
  try {
    res.json(await cotizarMaquina(req.scope, knex, logger, (req.body || {}) as any, { ip: ipCliente(req as any), customerId: actor }))
  } catch (e) {
    if (e instanceof ErrorCotizar) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
