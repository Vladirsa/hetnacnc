// Pedidos 100% digitales: al entregar el archivo, el pedido se marca como
// cumplido y entregado. Antes nadie creaba el cumplimiento (sólo lib/guias.ts, que
// es para envíos físicos), así que todo pedido digital se quedaba en "No cumplido"
// / "Por surtir" aunque el cliente ya tuviera su archivo.
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows"

import { esPedidoDigital } from "./whatsapp-pedidos"

type Metodo = { name?: string | null; shipping_option_id?: string | null }
type Renglon = { id: string; quantity?: number | string | null; detail?: { fulfilled_quantity?: number | string | null } | null }

/** Renglones con piezas todavía sin cumplir. */
export const renglonesSinCumplir = (items: Renglon[]) =>
  items
    .map((i) => ({ id: i.id, quantity: Number(i.quantity || 0) - Number(i.detail?.fulfilled_quantity || 0) }))
    .filter((i) => i.quantity > 0)

/** Sólo si TODOS los métodos de envío son "Entrega digital" y hay uno al cual ligar el cumplimiento. */
export const puedeCerrarseDigital = (metodos: Metodo[]) => metodos.length > 0 && esPedidoDigital(metodos) && !!metodos[0]?.shipping_option_id

/**
 * Crea el cumplimiento del pedido digital y lo marca enviado y entregado.
 * Idempotente: si ya no queda nada por cumplir, no hace nada. Devuelve true si cerró algo.
 * Nunca lanza: la entrega del archivo ya salió y esto sólo ordena el estado del pedido.
 */
export async function cerrarCumplimientoDigital(c: MedusaContainer, orderId: string): Promise<boolean> {
  const logger = c.resolve("logger")
  try {
    const query = c.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "status", "items.id", "items.quantity", "items.detail.fulfilled_quantity", "shipping_methods.name", "shipping_methods.shipping_option_id"],
      filters: { id: orderId },
    })
    const o = data?.[0] as any
    if (!o || o.status === "canceled") return false
    const metodos = (o.shipping_methods || []) as Metodo[]
    if (!puedeCerrarseDigital(metodos)) return false
    const items = renglonesSinCumplir(o.items || [])
    if (!items.length) return false

    const { result: cumplimiento } = await createOrderFulfillmentWorkflow(c).run({
      input: { order_id: orderId, items, shipping_option_id: metodos[0].shipping_option_id as string, created_by: "hetna-digital" },
    })
    await createOrderShipmentWorkflow(c).run({
      input: { order_id: orderId, fulfillment_id: cumplimiento.id, items, labels: [], created_by: "hetna-digital" },
    })
    await markOrderFulfillmentAsDeliveredWorkflow(c).run({ input: { orderId, fulfillmentId: cumplimiento.id } })
    logger.info(`[cumplimiento-digital] pedido ${orderId} marcado como cumplido y entregado`)
    return true
  } catch (e) {
    logger.warn(`[cumplimiento-digital] pedido ${orderId}: no se pudo marcar como cumplido: ${(e as Error).message}`)
    return false
  }
}
