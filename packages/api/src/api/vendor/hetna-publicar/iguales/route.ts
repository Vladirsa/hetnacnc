// ¿Ya existe en la tienda una broca con estas medidas? (lib/broca-existente.ts)
//   POST /vendor/hetna-publicar/iguales { medidas: [{ tipo, zanco, diametro, radio, corte, total, filos, angulo }] }
//     -> { iguales: Coincidencia[] }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { brocasIguales } from "../../../../lib/broca-existente"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  const medidas = ((req.body || {}) as { medidas?: unknown[] }).medidas
  try {
    res.json({ iguales: await brocasIguales(req.scope, sellerId, Array.isArray(medidas) ? medidas : []) })
  } catch (e) {
    req.scope.resolve("logger").warn(`[iguales] ${(e as Error).message}`)
    res.json({ iguales: [] }) // si falla, el taller publica normal
  }
}
