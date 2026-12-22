// Panel del taller > Mis precios (lib/mis-precios.ts).
//   GET  /vendor/hetna-mis-precios   { tarifas, servicios, sugeridos, avance, ... }
//   POST /vendor/hetna-mis-precios   { tarifas, descuentos, diseno } -> { ok, tarifas, diseno }
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorPrecios, guardarMisPrecios, leerMisPrecios } from "../../../lib/mis-precios"
import { leerConfigPrecios } from "../../../lib/precios-config"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const { cfg } = await leerConfigPrecios(knex).catch(() => ({ cfg: null }))
  res.json(await leerMisPrecios(knex, sellerId, cfg))
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  try {
    res.json({ ok: true, ...(await guardarMisPrecios(knex, sellerId, req.body)) })
  } catch (e) {
    if (e instanceof ErrorPrecios) return res.status(400).json({ message: e.message })
    throw e
  }
}
