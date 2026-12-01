// «Arma tu paquete» en el carrito (lib/paquetes-carrito.ts):
//   - Siempre: se borra metadata.paquete si la manda el cliente (sólo el servidor la pone).
//   - Después de agregar, cambiar o quitar un renglón: se recalcula el paquete
//     antes de contestar, así la tienda ya lee los precios con su descuento.
//   - Al iniciar el pago (sesión de pago): se recalcula SIEMPRE, también con el
//     interruptor apagado (así se quitan descuentos que ya no van). Si algún
//     precio cambió, se detiene para que el cliente vea el total antes de pagar.
//     Aquí todavía no se mueve dinero: con Mercado Pago el cobro pasa después,
//     en su página, y /complete llega ya pagado.
//   - Al completar: sólo se revisa y se deja registro. No se detiene, porque el
//     cliente ya pagó.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { modoPaquetes } from "../../../lib/paquetes"
import { reconciliarPaquete } from "../../../lib/paquetes-carrito"

const limpiarMarca = (b: any) => {
  if (b?.metadata && typeof b.metadata === "object") delete b.metadata.paquete
}
const log = (req: MedusaRequest) => {
  try {
    return req.scope.resolve("logger") as any
  } catch {
    return null
  }
}

function despuesDeCambiar(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  limpiarMarca(req.body)
  limpiarMarca((req as any).validatedBody)
  if (modoPaquetes() === "off") return next()
  const cartId = (req.params as any)?.id
  const original = res.json.bind(res)
  res.json = ((cuerpo: unknown) => {
    if (res.statusCode >= 400 || !cartId) return original(cuerpo)
    reconciliarPaquete(req.scope as any, cartId)
      .catch((e) => log(req)?.warn?.(`[paquetes] ${(e as Error).message}`))
      .finally(() => original(cuerpo))
    return res
  }) as typeof res.json
  next()
}

async function antesDePagar(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "payment_collection", fields: ["id", "cart.id"], filters: { id: (req.params as any).id } })
    const cartId = (data?.[0] as any)?.cart?.id
    if (cartId) {
      const r = await reconciliarPaquete(req.scope as any, cartId)
      if (r?.cambios) {
        return res.status(409).json({
          type: "paquete_actualizado",
          message: "Se actualizaron los precios de tu paquete. Revisa el total y vuelve a pagar.",
        })
      }
    }
  } catch (e) {
    log(req)?.warn?.(`[paquetes] al iniciar el pago: ${(e as Error).message}`)
  }
  next()
}

async function alCompletar(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  if (modoPaquetes() !== "off") {
    try {
      const r = await reconciliarPaquete(req.scope as any, (req.params as any).id, { aplicar: false })
      // Sólo registro: si algún precio no cuadra aquí, se revisa el pedido a mano
      if (r?.cambios) log(req)?.warn?.(`[paquetes] compra ${(req.params as any).id}: ${r.cambios} precios de paquete no cuadran al completar; revisar el pedido`)
    } catch (e) {
      log(req)?.warn?.(`[paquetes] al completar: ${(e as Error).message}`)
    }
  }
  next()
}

export const storePaquetesMiddlewares: MiddlewareRoute[] = [
  { matcher: "/store/carts/:id/line-items", method: ["POST"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/carts/:id/line-items/:line_id", method: ["POST", "DELETE"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/carts/:id", method: ["POST"], middlewares: [despuesDeCambiar] },
  { matcher: "/store/payment-collections/:id/payment-sessions", method: ["POST"], middlewares: [antesDePagar] },
  { matcher: "/store/carts/:id/complete", method: ["POST"], middlewares: [alCompletar] },
]
