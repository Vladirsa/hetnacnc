import { authenticate, MiddlewareRoute } from "@medusajs/framework/http"

// La sesión es opcional: se compra sin cuenta y el contrato vigente es público.
// Las rutas revisan la sesión donde hace falta.
const sesion = authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })

export const storeContratoMiddlewares: MiddlewareRoute[] = [
  { method: ["GET", "POST"], matcher: "/store/hetna-contrato", middlewares: [sesion] },
  { method: ["GET"], matcher: "/store/hetna-contrato/documento", middlewares: [sesion] },
]
