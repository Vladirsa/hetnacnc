// Ficha de accesorio de las ofertas del proveedor (lib/ficha-accesorio.ts).
//   GET  /vendor/hetna-ficha-accesorio?product_id=prod_…  sus ofertas de ese producto con su ficha y las formas
//   POST /vendor/hetna-ficha-accesorio  { offer_id, ficha: { dibujo, ancho, alto, fondo, color?, marca? } | null }
// Sólo sus propias ofertas.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { DIBUJOS_ACCESORIO, LIMITES_ACCESORIO } from "../../../lib/ficha-accesorio"
import { fichasDelProveedor, guardarFichaAccesorio, olvidarFichasAccesorio } from "../../../lib/ficha-accesorio-oferta"

const vendedor = (req: AuthenticatedMedusaRequest) => (req as any).seller_context?.seller_id as string | undefined

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const productId = String((req.query as any)?.product_id || "")
  if (!/^prod_[A-Za-z0-9]+$/.test(productId)) return res.status(400).json({ message: "Producto no válido." })
  const ofertas = await fichasDelProveedor(req.scope, sellerId, productId)
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ dibujos: DIBUJOS_ACCESORIO, limites: LIMITES_ACCESORIO, ofertas })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const body = (req.body || {}) as { offer_id?: unknown; ficha?: unknown }
  const offerId = typeof body.offer_id === "string" && /^offer_[A-Za-z0-9]+$/.test(body.offer_id) ? body.offer_id : ""
  if (!offerId) return res.status(400).json({ message: "Falta la oferta." })
  const r = await guardarFichaAccesorio(req.scope, sellerId, offerId, body.ficha ?? null)
  if ("error" in r) return res.status(400).json({ message: r.error })
  olvidarFichasAccesorio()
  res.json(r)
}
