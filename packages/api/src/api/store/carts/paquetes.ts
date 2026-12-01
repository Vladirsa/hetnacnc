// «Arma tu paquete» en el carrito (lib/paquetes-carrito.ts):
//   - Antes: se borra metadata.paquete si la manda el cliente (sólo el servidor la pone).
//   - Después de agregar, cambiar o quitar un renglón: se recalcula el paquete
//     antes de contestar, así la tienda ya lee los precios con su descuento.
//   - Antes de completar la compra: se recalcula; si algún precio cambió, se
//     detiene para que el cliente vea el total correcto antes de pagar.
// Todo apagado mientras PAQUETES no sea "on".
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"

import { paquetesActivos } from "../../../lib/paquetes"
import { reconciliarPaquete } from "../../../lib/paquetes-carrito"

const limpiarMarca = (b: any) => {
  if (b?.metadata && typeof b.metadata === "object") delete b.metadata.paquete
}

function despuesDeCambiar(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  limpiarMarca(req.body)
  limpiarMarca((req as any).validatedBody)
  if (!paquetesActivos()) return next()
  const cartId = (req.params as any)?.id
  const original = res.json.bind(res)
  res.json = ((cuerpo: unknown) => {
    if (res.statusCode >= 400 || !cartId) return original(cuerpo)
    reconciliarPaquete(req.scope as any, cartId)
      .catch((e) => (req.scope.resolve("logger") as any)?.warn?.(`[paquetes] ${(e as Error).message}`))
      .finally(() => original(cuerpo))
    return res
  }) as typeof res.json
  next()
}

async function antesDeCompletar(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  if (!paquetesActivos()) return next()
  try {
    const r = await reconciliarPaquete(req.scope as any, (req.params as any).id)
    if (r?.cambios) {
      return res.status(409).json({
        type: "paquete_actualizado",
        message: "Se actualizaron los precios de tu paquete. Revisa el total antes de pagar.",
      })
    }
  } catch (e) {
    ;(req.scope.resolve("logger") as any)?.warn?.(`[paquetes] al completar: ${(e as Error).message}`)
  }
  next()
}

export const storePaquetesMiddlewares: MiddlewareRoute[] = [
  { matcher: "/store/carts/:id/line-items", method: ["POST"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/carts/:id/line-items/:line_id", method: ["POST", "DELETE"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/carts/:id", method: ["POST"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/carts/:id/complete", method: ["POST"], middlewares: [antesDeCompletar] },
]
