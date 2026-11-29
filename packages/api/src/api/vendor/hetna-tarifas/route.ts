// La misma lista de precios y comisiones (lib/tarifas.ts), para la portada
// del panel del taller, más lo que paga HOY ese taller (comisión de bienvenida).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { comisionDelTaller } from "../../../lib/comision-promo"
import { tarifasHetna } from "../../../lib/tarifas"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const tarifas = await tarifasHetna(req.scope)
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  let mi_comision: ReturnType<typeof comisionDelTaller> | null = null
  if (sellerId) {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const t = await knex("seller").where({ id: sellerId }).first("id", "created_at", "metadata").catch(() => null)
    if (t) mi_comision = comisionDelTaller({ ...t, metadata: typeof t.metadata === "string" ? JSON.parse(t.metadata) : t.metadata })
  }
  res.json({ ...tarifas, mi_comision })
}
