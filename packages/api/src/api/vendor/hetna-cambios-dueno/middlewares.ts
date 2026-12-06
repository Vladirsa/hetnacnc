// Artículos nuevos en cambios, reclamos y ediciones de pedido: siempre con oferta del taller.
//
// Mercur (resolveOfferItems) revisa el dueño sólo cuando viene offer_id. Con sólo
// variant_id el artículo pasaba con el metadata y el precio del taller, y el subscriber
// link-order-line-items-to-offers ligaba la línea al metadata.offer_id que el taller
// puso: la oferta de otro taller o de HETNA. Así un taller inscribía una cuenta suya en
// un curso ajeno o se daba créditos 3D sin pagarle al dueño. El panel de talleres
// siempre manda offer_id, así que exigirlo no le quita nada.
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"

type Fila = Record<string, unknown>

const precioMalo = (v: unknown) => v !== undefined && v !== null && (typeof v !== "number" || !Number.isFinite(v) || v < 0)

/** Motivo para rechazar los artículos, o null si están bien. */
export function motivoArticulos(cuerpos: unknown[], exigirOferta: boolean): string | null {
  for (const c of cuerpos) {
    if (!c || typeof c !== "object") continue
    const b = c as Fila
    if (precioMalo(b.unit_price) || precioMalo(b.compare_at_unit_price)) return "El precio no puede ser negativo."
    const items = Array.isArray(b.items) ? (b.items as unknown[]) : []
    for (const it of items) {
      if (!it || typeof it !== "object") return "Artículo inválido."
      const a = it as Fila
      if (exigirOferta && (typeof a.offer_id !== "string" || !a.offer_id)) return "Cada artículo debe traer la oferta (offer_id) de tu taller."
      const meta = a.metadata
      if (meta && typeof meta === "object" && "offer_id" in (meta as Fila)) return "La oferta va en offer_id, no en metadata."
      if (precioMalo(a.unit_price) || precioMalo(a.compare_at_unit_price)) return "El precio no puede ser negativo."
    }
  }
  return null
}

const revisar = (exigirOferta: boolean) => (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const r = req as unknown as { body?: unknown; validatedBody?: unknown }
  const motivo = motivoArticulos([r.body, r.validatedBody], exigirOferta)
  if (motivo) return res.status(400).json({ type: "invalid_data", message: motivo })
  next()
}

const nuevos = revisar(true)
const cambios = revisar(false)

export const vendorCambiosDuenoMiddlewares: MiddlewareRoute[] = [
  { method: ["POST"], matcher: "/vendor/exchanges/:id/outbound/items", middlewares: [nuevos] },
  { method: ["POST"], matcher: "/vendor/claims/:id/outbound/items", middlewares: [nuevos] },
  { method: ["POST"], matcher: "/vendor/order-edits/:id/items", middlewares: [nuevos] },
  // Ajustes de precio en artículos ya agregados: sin precios negativos
  { method: ["POST"], matcher: "/vendor/exchanges/:id/outbound/items/:action_id", middlewares: [cambios] },
  { method: ["POST"], matcher: "/vendor/claims/:id/outbound/items/:action_id", middlewares: [cambios] },
  { method: ["POST"], matcher: "/vendor/order-edits/:id/items/*", middlewares: [cambios] },
]
