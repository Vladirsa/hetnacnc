// GET /vendor/hetna-maquinas/buscar?categoria=router-cnc&q=1325 -> modelos que ya están
// en el catálogo: si el del vendedor ya existe, sólo agrega su oferta.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { buscarModelos } from "../../../../lib/maquinas/vendedor"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const q = (req.query || {}) as Record<string, string>
  res.json({ modelos: await buscarModelos(req.scope, String(q.categoria || ""), String(q.q || "")) })
}
