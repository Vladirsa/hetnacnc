// POST /vendor/hetna-maquinas/opinion { product_id, estrellas, texto } -> opinión de un
// taller sobre una máquina que usa (una por modelo).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorComunidad, opinar } from "../../../../lib/maquinas/comunidad"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  try {
    res.json(await opinar(req.scope, req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), sellerId, (req.body || {}) as any))
  } catch (e) {
    if (e instanceof ErrorComunidad) return res.status(e.status).json({ message: e.message })
    throw e
  }
}

// GET /vendor/hetna-maquinas/opinion?product_id= -> nombre de la máquina para el formulario
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "thumbnail", "status", "metadata"], filters: { id: String((req.query as any)?.product_id || "") } as any })
  const p = (data as any[])[0]
  if (!p?.metadata?.maquina || p.status !== "published") return res.status(404).json({ message: "No encontramos esa máquina." })
  res.json({ product_id: p.id, titulo: p.title, thumbnail: p.thumbnail })
}
