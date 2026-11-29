// POST /admin/hetna-maquinas/:id { accion: "publicar" | "rechazar" | "fabricado_mexico", motivo?, valor? }
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ErrorRevision, revisarMaquina } from "../../../../lib/maquinas/revision"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    res.json(await revisarMaquina(req.scope as any, String(req.params.id), (req.body || {}) as any))
  } catch (e) {
    if (e instanceof ErrorRevision) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
