// POST /vendor/hetna-maquinas/preguntas/:id { respuesta } -> responde (queda pública).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorComunidad, responder } from "../../../../../lib/maquinas/comunidad"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  try {
    res.json(await responder(req.scope, req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), req.scope.resolve("logger"), sellerId, String(req.params.id), String((req.body as any)?.respuesta || "")))
  } catch (e) {
    if (e instanceof ErrorComunidad) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
