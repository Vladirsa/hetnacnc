// GET /store/orders/:id es público en Medusa/Mercur (la página de confirmación lo usa
// también para compras de invitado) y acepta ?fields libres (revisión dic 2026).
//   - Pedido de una cuenta registrada pedido por alguien que no es su dueño: sin correo,
//     direcciones, cliente, pagos ni envíos.
//   - Siempre: del taller (seller) sólo lo público; ?fields=seller.* no trae sus datos de
//     cobro ni de contacto.
// Los pedidos de invitado se quedan como están: su id no se adivina y la confirmación lo necesita.
import { authenticate, type MedusaNextFunction, type MedusaRequest, type MedusaResponse, type MiddlewareRoute } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type Fila = Record<string, unknown>

export const PRIVADOS_PEDIDO = ["email", "customer", "customer_id", "shipping_address", "billing_address", "payment_collections", "fulfillments", "transactions", "credit_lines"]
const PUBLICOS_TALLER = ["id", "name", "handle", "logo", "photo", "description"]

export function tallerPublico(v: unknown): unknown {
  if (!v || typeof v !== "object" || Array.isArray(v)) return v
  return Object.fromEntries(Object.entries(v as Fila).filter(([k]) => PUBLICOS_TALLER.includes(k)))
}

/** Limpia el pedido de la respuesta. `ajeno`: quien pregunta no es el dueño de una cuenta registrada. */
export function limpiarPedido(pedido: unknown, ajeno: boolean): void {
  if (!pedido || typeof pedido !== "object") return
  const o = pedido as Fila
  if ("seller" in o) o.seller = tallerPublico(o.seller)
  if (Array.isArray(o.items)) for (const it of o.items as Fila[]) if (it && typeof it === "object" && "seller" in it) it.seller = tallerPublico(it.seller)
  if (ajeno) for (const k of PRIVADOS_PEDIDO) delete o[k]
}

const conSesionOpcional = authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true })

function vigilar(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const actor = (req as unknown as { auth_context?: { actor_id?: string } }).auth_context?.actor_id || null
  const id = (req.params as { id?: string })?.id
  const original = res.json.bind(res)
  res.json = ((cuerpo: unknown) => {
    const pedido = (cuerpo as { order?: unknown } | null)?.order
    if (res.statusCode >= 400 || !pedido || !id) return original(cuerpo)
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    query
      .graph({ entity: "order", fields: ["id", "customer_id", "customer.has_account"], filters: { id } })
      .then(({ data }) => {
        const o = (data as { customer_id?: string | null; customer?: { has_account?: boolean } | null }[])[0]
        const registrado = !!o?.customer_id && !!o?.customer?.has_account
        return registrado && o!.customer_id !== actor
      })
      .catch(() => true) // si no se puede revisar, se responde sin datos personales
      .then((ajeno) => {
        limpiarPedido(pedido, ajeno)
        original(cuerpo)
      })
    return res
  }) as typeof res.json
  next()
}

export const storePedidoDuenoMiddlewares: MiddlewareRoute[] = [
  { method: ["GET"], matcher: "/store/orders/:id", middlewares: [conSesionOpcional, vigilar] },
]
