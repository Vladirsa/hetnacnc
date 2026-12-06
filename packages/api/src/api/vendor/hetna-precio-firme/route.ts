// Inscripción del taller al Precio firme HETNA (lib/precio-firme.ts).
//   GET  /vendor/hetna-precio-firme   su inscripción y los tipos de trabajo de su app
//   POST /vendor/hetna-precio-firme   { activo, ofertas: [{ servicio, tipo_id, dias }], estado_mx }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { guardarPrecioFirme, panelPrecioFirme } from "../../../lib/precio-firme"

async function tallerDe(req: AuthenticatedMedusaRequest) {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return null
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const t = await knex("seller").where({ id: sellerId }).whereNull("deleted_at").first("id", "email", "metadata")
  if (!t) return null
  return { knex, seller: { ...t, metadata: typeof t.metadata === "string" ? JSON.parse(t.metadata) : t.metadata } }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const t = await tallerDe(req)
  if (!t) return res.status(401).json({ message: "Sin taller." })
  try {
    res.json(await panelPrecioFirme(t.knex, t.seller))
  } catch (e) {
    res.status(503).json({ message: "No pudimos leer tu app del Cotizador. Intenta en un momento." })
  }
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const t = await tallerDe(req)
  if (!t) return res.status(401).json({ message: "Sin taller." })
  try {
    res.json(await guardarPrecioFirme(t.knex, t.seller, req.body || {}))
  } catch (e) {
    const err = e as Error & { status?: number }
    res.status(err.status || 503).json({ message: err.status ? err.message : "No se pudo guardar. Intenta en un momento." })
  }
}
