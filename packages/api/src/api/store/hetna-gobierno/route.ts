// GET /store/hetna-gobierno?q=&limit=  -> licitaciones de gobierno del giro CNC
// Pública, gratis, sin sesión (igual que /store/envio-gratis).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { listarLicitacionesGobierno } from "../../../lib/licitaciones-gobierno"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { q, limit } = req.query as { q?: string; limit?: string }
  const licitaciones = await listarLicitacionesGobierno(knex, {
    q,
    limit: limit ? Number(limit) : undefined,
  })
  res.json({ licitaciones })
}
