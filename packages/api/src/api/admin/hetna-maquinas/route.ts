// GET /admin/hetna-maquinas?estado=draft|published|rejected -> máquinas del catálogo para
// revisar (dashboard › Maquinaria), con su ficha, fotos, ofertas y lo que les falte.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listaRevision } from "../../../lib/maquinas/revision"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const e = String((req.query as any)?.estado || "draft")
  const estado = (["draft", "published", "rejected"].includes(e) ? e : "draft") as "draft" | "published" | "rejected"
  res.json({ maquinas: await listaRevision(req.scope as any, estado) })
}
