// /store/reviews de Mercur queda cerrada (revisión de áreas pendientes, dic 2026).
//
// No limita ?fields: un cliente con cualquier pedido creaba una reseña "seller" sobre
// cualquier taller y pedía de vuelta seller.payment_details, seller.orders.* (correo y
// dirección de todos sus pedidos) y seller.customers.*. La tienda no la usa: sus
// reseñas van por /store/resenas (rutas propias, con moderación). Se responde 404
// sin llamar a next(), así que no importa el orden respecto a los middlewares de Mercur.
import type { MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"

const cerrada = (_req: MedusaRequest, res: MedusaResponse) => {
  res.status(404).json({ type: "not_found", message: "No encontrado." })
}

export const storeReviewsCerradasMiddlewares: MiddlewareRoute[] = [
  { method: ["GET", "POST", "DELETE"], matcher: "/store/reviews", middlewares: [cerrada] },
  { method: ["GET", "POST", "DELETE"], matcher: "/store/reviews/*", middlewares: [cerrada] },
]
