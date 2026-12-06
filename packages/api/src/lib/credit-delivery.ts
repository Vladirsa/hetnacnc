import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { IOrderModuleService, MedusaContainer } from "@medusajs/framework/types"

import { grantCreditsWorkflow } from "../workflows/grant-credits"
import { CAMPOS_PAGO, pedidoPagado } from "./pago-pedido"
import { idTiendaHetna, lineaDeVendedor } from "./vendedor-legitimo"

// Mismo patron que digital-delivery.ts: dos disparadores posibles
// (order.placed / payment.captured), metadata.creditos_otorgados_en en la
// orden evita acreditar dos veces. Un producto es "paquete de creditos" si
// tiene metadata.producto_creditos_3d === true y metadata.creditos_otorgados
// (numero) -- se crean como productos normales del catalogo, sin modulo
// nuevo para eso.
export async function grantCreditsForOrder(container: MedusaContainer, orderId: string): Promise<void> {
  const logger = container.resolve("logger")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [order],
  } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "metadata",
      "items.id",
      "items.title",
      "items.product_id",
      "items.quantity",
      "items.offer.seller_id",
      ...CAMPOS_PAGO,
    ],
    filters: { id: orderId },
  })

  if (!order || !order.customer_id) {
    return
  }

  const isPaid = pedidoPagado(order as any)
  if (!isPaid) {
    return
  }

  const orderMetadata = (order.metadata || {}) as Record<string, unknown>
  if (orderMetadata.creditos_otorgados_en) {
    return
  }

  const productIds = [
    ...new Set((order.items || []).map((item: any) => item.product_id).filter(Boolean)),
  ]
  if (productIds.length === 0) {
    return
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "metadata"],
    filters: { id: productIds },
  })

  // Sólo el taller asignado al paquete (o la tienda HETNA si no tiene) vende créditos:
  // una oferta de otro taller sobre el mismo producto no acredita nada.
  const { data: asignaciones } = await query.graph({
    entity: "product_seller",
    fields: ["product_id", "seller_id"],
    filters: { product_id: productIds },
  })
  let tiendaId: string | null | undefined
  const vendedoresDe = async (productId: string): Promise<(string | null)[]> => {
    const propios = (asignaciones as { product_id?: string; seller_id?: string }[])
      .filter((a) => a.product_id === productId && a.seller_id)
      .map((a) => a.seller_id as string)
    if (propios.length) return propios
    if (tiendaId === undefined) tiendaId = await idTiendaHetna(container)
    return [tiendaId]
  }
  let grantedAny = false

  for (const item of order.items || []) {
    if (!item) {
      continue
    }

    const product = products.find((p: any) => p.id === item.product_id)
    const metadata = (product?.metadata || {}) as Record<string, unknown>
    const creditosPorUnidad = Number(metadata.creditos_otorgados)

    if (metadata.producto_creditos_3d !== true || !creditosPorUnidad) {
      continue
    }

    const vendedores = await vendedoresDe(item.product_id as string)
    if (!vendedores.some((v) => lineaDeVendedor(item as any, v))) {
      logger.warn(`[credit-delivery] orden ${order.id}: la línea ${item.id} no es del taller dueño del paquete; no se acreditan créditos`)
      continue
    }

    const cantidadTotal = creditosPorUnidad * (Number(item.quantity) || 1)

    await grantCreditsWorkflow(container).run({
      input: {
        customer_id: order.customer_id,
        amount: cantidadTotal,
        type: "compra",
        reference_id: order.id,
        description: `Compra: ${product?.title || item.title || "paquete de créditos"}`,
      },
    })

    grantedAny = true
    logger.info(
      `[credit-delivery] ${cantidadTotal} créditos acreditados a customer ${order.customer_id}, orden ${order.id}`
    )
  }

  if (grantedAny) {
    const orderModuleService = container.resolve<IOrderModuleService>(Modules.ORDER)
    await orderModuleService.updateOrders(order.id, {
      metadata: {
        ...orderMetadata,
        creditos_otorgados_en: new Date().toISOString(),
      },
    })
  }
}
