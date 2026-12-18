// Ficha de herraje de las ofertas del taller (lib/ficha-herraje.ts).
//   GET  /vendor/hetna-ficha-herraje?product_id=prod_…  sus ofertas de ese producto con su ficha y los tipos
//   POST /vendor/hetna-ficha-herraje  { offer_id, ficha: { tipo, medida?, piezas } | null }
// Sólo sus propias ofertas.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { TIPOS_HERRAJE } from "../../../lib/ficha-herraje"
import { fichasDelTaller, guardarFicha, olvidarFichasPublicas } from "../../../lib/ficha-herraje-oferta"

const vendedor = (req: AuthenticatedMedusaRequest) => (req as any).seller_context?.seller_id as string | undefined

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const productId = String((req.query as any)?.product_id || "")
  if (!/^prod_[A-Za-z0-9]+$/.test(productId)) return res.status(400).json({ message: "Producto no válido." })
  const ofertas = await fichasDelTaller(req.scope, sellerId, productId)
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ tipos: TIPOS_HERRAJE, ofertas })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const body = (req.body || {}) as { offer_id?: unknown; ficha?: unknown }
  const offerId = typeof body.offer_id === "string" && /^offer_[A-Za-z0-9]+$/.test(body.offer_id) ? body.offer_id : ""
  if (!offerId) return res.status(400).json({ message: "Falta la oferta." })
  const r = await guardarFicha(req.scope, sellerId, offerId, body.ficha ?? null)
  if ("error" in r) return res.status(400).json({ message: r.error })
  olvidarFichasPublicas()
  res.json(r)
}
