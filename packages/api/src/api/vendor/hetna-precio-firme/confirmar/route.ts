// El taller confirma un pedido con precio firme (lib/precio-firme.ts, parte 3).
// POST /vendor/hetna-precio-firme/confirmar { solicitud_id }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { confirmarPrecioFirme } from "../../../../lib/precio-firme"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  try {
    res.json(await confirmarPrecioFirme(knex, sellerId, String((req.body as any)?.solicitud_id || ""), logger))
  } catch (e) {
    const err = e as Error & { status?: number }
    res.status(err.status || 500).json({ message: err.status ? err.message : "No se pudo confirmar. Intenta de nuevo." })
  }
}
