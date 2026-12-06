// La oferta de un renglón del carrito no la cambia el cliente (revisión dic 2026).
//
// POST /store/carts/:id/line-items/:line_id acepta metadata libre. Con eso el cliente
// reescribía metadata.offer_id y una promoción ligada a la oferta de un taller se
// aplicaba a otro producto. La tienda sólo manda `quantity`; si llega metadata, el
// offer_id se fija al que ya tenía el renglón guardado.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type Fila = Record<string, unknown>
const objeto = (v: unknown): Fila | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Fila) : null)

/** Deja metadata.offer_id igual al guardado (o lo quita si el renglón no tenía). */
export function fijarOferta(cuerpo: unknown, guardada: unknown) {
  const b = objeto(cuerpo)
  if (!b || !("metadata" in b)) return
  // metadata: null (o no-objeto) borraría el offer_id guardado: se trata como {}
  if (!objeto(b.metadata)) b.metadata = {}
  const meta = b.metadata as Fila
  if (typeof guardada === "string" && guardada) meta.offer_id = guardada
  else delete meta.offer_id
}

async function ofertaFija(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const r = req as unknown as { body?: unknown; validatedBody?: unknown; params?: { id?: string; line_id?: string } }
  const traeMeta = (c: unknown) => !!objeto(c) && "metadata" in (c as Fila)
  if (!traeMeta(r.body) && !traeMeta(r.validatedBody)) return next()
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "cart", fields: ["items.id", "items.metadata"], filters: { id: r.params?.id } })
    const renglon = ((data?.[0] as { items?: { id?: string; metadata?: Fila | null }[] } | undefined)?.items || []).find((i) => i?.id === r.params?.line_id)
    const guardada = renglon?.metadata?.offer_id
    fijarOferta(r.body, guardada)
    fijarOferta(r.validatedBody, guardada)
  } catch {
    return res.status(503).json({ message: "No se pudo actualizar tu carrito en este momento. Intenta de nuevo." })
  }
  next()
}

export const storeOfertaFijaMiddlewares: MiddlewareRoute[] = [
  { matcher: "/store/carts/:id/line-items/:line_id", method: ["POST"], middlewares: [ofertaFija] },
]
