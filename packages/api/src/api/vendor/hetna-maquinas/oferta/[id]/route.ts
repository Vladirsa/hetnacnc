// POST /vendor/hetna-maquinas/oferta/:id { precio_mxn?, datos? } -> cambia precio,
// entrega, garantía, instalación… de una oferta del vendedor.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ErrorVendedorMaquina, actualizarOferta } from "../../../../../lib/maquinas/vendedor"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = ((req as any).seller_context as { seller_id?: string } | undefined)?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  try {
    res.json(await actualizarOferta(req.scope as any, sellerId, String(req.params.id), (req.body || {}) as any))
  } catch (e) {
    if (e instanceof ErrorVendedorMaquina) return res.status(e.status).json({ message: e.message, problemas: e.problemas })
    throw e
  }
}
