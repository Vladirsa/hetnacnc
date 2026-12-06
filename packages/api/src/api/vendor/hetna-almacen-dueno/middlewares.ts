// Un taller sólo usa sus propios almacenes (auditoría run-1, pendiente de PR 636).
//
// Mercur revisa que el artículo, la oferta, la reserva o el pedido sean del taller,
// pero el location_id que viene en el cuerpo (o en la ruta) pasa sin revisar a los
// flujos de Medusa. Así un taller podía poner existencias, reservar, surtir o recibir
// devoluciones en el almacén de otro taller. Cada almacén de un taller está ligado
// en stock_location_seller (createSellerStockLocationsWorkflow).
import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Todos los location_id de un cuerpo, a cualquier profundidad (ofertas → artículos → existencias). */
export function almacenesPedidos(valor: unknown, salida = new Set<string>(), profundidad = 0): Set<string> {
  if (!valor || typeof valor !== "object" || profundidad > 6) return salida
  if (Array.isArray(valor)) {
    for (const v of valor) almacenesPedidos(v, salida, profundidad + 1)
    return salida
  }
  for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
    if (k === "location_id" && typeof v === "string" && v) salida.add(v)
    else almacenesPedidos(v, salida, profundidad + 1)
  }
  return salida
}

async function exigirAlmacenPropio(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const r = req as unknown as { body?: unknown; validatedBody?: unknown; params?: Record<string, string> }
  const pedidos = almacenesPedidos([r.body, r.validatedBody])
  if (r.params?.location_id) pedidos.add(r.params.location_id)
  if (!pedidos.size) return next()

  const sellerId = (req as unknown as { seller_context?: { seller_id?: string } }).seller_context?.seller_id
  if (!sellerId) return res.status(401).json({ type: "unauthorized", message: "Selecciona tu taller" })
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "stock_location_seller",
      fields: ["stock_location_id"],
      filters: { seller_id: sellerId, stock_location_id: [...pedidos] },
    })
    const propios = new Set((data as { stock_location_id?: string }[]).map((d) => d.stock_location_id))
    const ajenos = [...pedidos].filter((id) => !propios.has(id))
    if (ajenos.length) {
      return res.status(404).json({ type: "not_found", message: `Stock location with id: ${ajenos[0]} was not found` })
    }
  } catch {
    return res.status(503).json({ message: "No se pudo revisar el almacén en este momento. Intenta de nuevo." })
  }
  next()
}

const RUTAS = [
  "/vendor/inventory-items/location-levels/batch",
  "/vendor/inventory-items/:id/location-levels",
  "/vendor/inventory-items/:id/location-levels/batch",
  "/vendor/inventory-items/:id/location-levels/:location_id",
  "/vendor/offers",
  "/vendor/offers/batch",
  "/vendor/offers/:id",
  "/vendor/reservations",
  "/vendor/reservations/:id",
  "/vendor/orders/:id/fulfillments",
  "/vendor/returns",
  "/vendor/returns/:id",
  "/vendor/returns/:id/request-items",
  "/vendor/returns/:id/request-items/:action_id",
  "/vendor/returns/:id/receive-items/:action_id",
  "/vendor/returns/:id/dismiss-items/:action_id",
  "/vendor/claims/:id/inbound/items",
  "/vendor/exchanges/:id/inbound/items",
]

export const vendorAlmacenDuenoMiddlewares: MiddlewareRoute[] = RUTAS.map((matcher) => ({
  method: ["POST"],
  matcher,
  middlewares: [exigirAlmacenPropio],
}))
