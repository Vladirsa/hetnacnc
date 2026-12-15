// "Cotización en 1 minuto" desde el panel del taller (lib/cotizacion-panel.ts).
//   GET  /vendor/hetna-cotizaciones   { app, taller, moneda, ultimas }
//   POST /vendor/hetna-cotizaciones   { cliente, partidas, iva, iva_pct, anticipo_pct, vigencia_dias, notas }
//                                     -> { folio, liga, total, anticipo, whatsapp, mensaje }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { crearCotizacionPanel, panelCotizaciones } from "../../../lib/cotizacion-panel"

async function tallerDe(req: AuthenticatedMedusaRequest) {
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return null
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  return knex("seller").where({ id: sellerId }).whereNull("deleted_at").first("id", "email")
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const seller = await tallerDe(req)
  if (!seller) return res.status(401).json({ message: "Sin taller." })
  try {
    res.json(await panelCotizaciones(seller))
  } catch {
    res.status(503).json({ message: "No pudimos leer tu app del Cotizador. Intenta en un momento." })
  }
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const seller = await tallerDe(req)
  if (!seller) return res.status(401).json({ message: "Sin taller." })
  try {
    res.json(await crearCotizacionPanel(seller, req.body || {}))
  } catch (e) {
    const err = e as Error & { status?: number }
    res.status(err.status || 503).json({ message: err.status ? err.message : "No se pudo guardar la cotización. Intenta en un momento." })
  }
}
