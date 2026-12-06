// GET /store/hetna-gobierno/:id -> detalle de una licitación de gobierno (pública, gratis)
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { licitacionGobierno } from "../../../../lib/licitaciones-gobierno"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const lic = await licitacionGobierno(knex, String(req.params.id))
  if (!lic) return res.status(404).json({ message: "No encontramos esa licitación." })
  res.json({ licitacion: lic })
}
