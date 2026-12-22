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
type Cantidad = number | string | { value?: unknown; numeric_?: unknown } | null | undefined
type Renglon = { id: string; quantity?: Cantidad; detail?: { quantity?: Cantidad; fulfilled_quantity?: Cantidad } | null }

/** Medusa a veces entrega las cantidades como número, texto o {value}: todo a número (lo ilegible vale 0). */
export const aNumero = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0
  if (typeof v === "string") {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }
  if (v && typeof v === "object") return aNumero((v as { value?: unknown; numeric_?: unknown }).value ?? (v as { numeric_?: unknown }).numeric_)
  return 0
}

/** Renglones con piezas todavía sin cumplir. */
export const renglonesSinCumplir = (items: Renglon[]) =>
  items
    .map((i) => ({ id: i.id, quantity: (aNumero(i.detail?.quantity) || aNumero(i.quantity)) - aNumero(i.detail?.fulfilled_quantity) }))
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
      fields: ["id", "display_id", "status", "items.id", "items.quantity", "items.detail.quantity", "items.detail.fulfilled_quantity", "shipping_methods.name", "shipping_methods.shipping_option_id"],
      filters: { id: orderId },
    })
    const o = data?.[0] as any
    if (!o || o.status === "canceled") return false
    const metodos = (o.shipping_methods || []) as Metodo[]
    if (!puedeCerrarseDigital(metodos)) {
      logger.info(`[cumplimiento-digital] pedido #${o.display_id}: no es 100% digital o no tiene opción de envío, no se cierra`)
      return false
    }
    const items = renglonesSinCumplir(o.items || [])
    if (!items.length) {
      logger.info(`[cumplimiento-digital] pedido #${o.display_id}: sin piezas por cumplir (${JSON.stringify(o.items || [])})`)
      return false
    }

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
