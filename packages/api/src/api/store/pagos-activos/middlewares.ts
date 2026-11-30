// GET /store/payment-providers: quita las formas de pago que no están listas
// (lib/pagos-activos.ts), para que el cliente no elija una y le salga un error.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"

import { pagoActivo } from "../../../lib/pagos-activos"

function filtrarProveedores(_req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const json = res.json.bind(res)
  ;(res as any).json = (cuerpo: any) => {
    if (cuerpo && Array.isArray(cuerpo.payment_providers)) {
      const antes = cuerpo.payment_providers.length
      cuerpo.payment_providers = cuerpo.payment_providers.filter((p: { id: string }) => pagoActivo(String(p?.id || "")))
      if (typeof cuerpo.count === "number") cuerpo.count -= antes - cuerpo.payment_providers.length
    }
    return json(cuerpo)
  }
  next()
}

export const storePagosActivosMiddlewares: MiddlewareRoute[] = [
  { method: ["GET"], matcher: "/store/payment-providers", middlewares: [filtrarProveedores] },
]
