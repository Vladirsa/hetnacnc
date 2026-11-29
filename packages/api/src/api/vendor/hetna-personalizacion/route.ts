// Personalización de la oferta del taller (lib/personalizacion.ts).
//   GET  /vendor/hetna-personalizacion?product_id=prod_…  sus ofertas de ese producto con lo que pide
//   POST /vendor/hetna-personalizacion  { offer_id, personalizacion: { campos, dias } | null }
// Sólo sus propias ofertas. La configuración se limpia antes de guardarla
// (topes, imágenes sólo de la tienda) y se marca en el producto
// (metadata.con_personalizacion) para que la tienda no deje agregarlo al
// carrito desde una tarjeta sin pasar por "Personalizar".
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { hostsImagenes, leerConfig } from "../../../lib/personalizacion"
import { guardarPersonalizacion } from "../../../lib/personalizacion-oferta"

const vendedor = (req: AuthenticatedMedusaRequest) => (req as any).seller_context?.seller_id as string | undefined

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const productId = String((req.query as any)?.product_id || "")
  if (!/^prod_[A-Za-z0-9]+$/.test(productId)) return res.status(400).json({ message: "Producto no válido." })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id", "variant_id", "metadata"], filters: { seller_id: sellerId, product_id: productId } as any })
  res.setHeader("Cache-Control", "private, no-store")
  res.json({
    ofertas: (data as any[]).map((o) => ({ id: o.id, variant_id: o.variant_id, personalizacion: leerConfig(o.metadata?.personalizacion, hostsImagenes()) })),
  })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const sellerId = vendedor(req)
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const body = (req.body || {}) as { offer_id?: unknown; personalizacion?: unknown }
  const offerId = typeof body.offer_id === "string" ? body.offer_id : ""
  if (!offerId) return res.status(400).json({ message: "Falta la oferta." })
  const r = await guardarPersonalizacion(req.scope, sellerId, offerId, body.personalizacion ?? null)
  if ("error" in r) return res.status(400).json({ message: r.error })
  res.json(r)
}
