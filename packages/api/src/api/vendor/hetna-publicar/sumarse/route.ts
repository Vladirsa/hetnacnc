// El taller vende una broca que ya existe: agrega su oferta (lib/broca-existente.ts)
//   POST /vendor/hetna-publicar/sumarse { lista: [{ variant_id, precio, existencias, sku? }] }
//     -> { ofertas, ya_tenias }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { sumarseABrocas } from "../../../../lib/broca-existente"
import { ErrorPublicar } from "../../../../lib/publicar-rapido"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const ctx = (req as any).seller_context as { seller_id?: string; seller_member?: { member_id?: string } } | undefined
  const sellerId = ctx?.seller_id
  if (!sellerId) return res.status(401).json({ message: "Vuelve a iniciar sesión." })
  const lista = (((req.body || {}) as { lista?: unknown[] }).lista || []).map((x) => {
    const o = (x || {}) as Record<string, unknown>
    return { variant_id: String(o.variant_id || ""), precio: Number(o.precio), existencias: Math.floor(Number(o.existencias)), sku: o.sku ? String(o.sku) : undefined }
  })
  try {
    res.json(await sumarseABrocas(req.scope, sellerId, ctx?.seller_member?.member_id || req.auth_context?.actor_id, lista))
  } catch (e) {
    if (e instanceof ErrorPublicar) return res.status(400).json({ message: e.message })
    req.scope.resolve("logger").error(`[sumarse] ${sellerId}: ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo agregar tu oferta. Intenta de nuevo; si sigue, avísanos por WhatsApp." })
  }
}
