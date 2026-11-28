import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

// La identidad de la red social todavía no tiene cliente: se permite sin registrar
export const storeHetnaSocialMiddlewares: MiddlewareRoute[] = [
  {
    method: ["POST"],
    matcher: "/store/hetna-social/completar",
    middlewares: [authenticate("customer", ["bearer"], { allowUnregistered: true })],
  },
  // Panel de taller: la identidad todavía no tiene miembro ligado
  {
    method: ["POST"],
    matcher: "/store/hetna-social/taller",
    middlewares: [authenticate("member", ["bearer"], { allowUnregistered: true })],
  },
]
