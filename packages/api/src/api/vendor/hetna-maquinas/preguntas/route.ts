// GET /vendor/hetna-maquinas/preguntas -> preguntas de los clientes sobre las máquinas que vende.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { preguntasDelVendedor } from "../../../../lib/maquinas/comunidad"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  res.json({ preguntas: await preguntasDelVendedor(req.scope, req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), sellerId) })
}
