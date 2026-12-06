// Rastreo de pedido sin cuenta (página /rastrear de la tienda).
//   POST /store/hetna-rastreo-publico  { pedido: "1024", correo: "ana@x.mx" }
// Responde el estado del pedido sólo si el correo es el de la compra. Pedido
// inexistente o correo distinto: la misma respuesta 404 (ver lib/rastreo-publico).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { asegurarTablaGuias, T_GUIAS } from "../../../lib/guias"
import { ipDeFirma } from "../../../lib/ip-firmada"
import { CAMPOS_PAGO } from "../../../lib/pago-pedido"
import { mismoCorreo, NO_ENCONTRADO, numeroPedido, permitirIntento, resumenRastreo, type PedidoRastreo } from "../../../lib/rastreo-publico"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const ip = ipDeFirma(req.headers["x-hetna-ip"]) || String(req.headers["x-real-ip"] || req.ip || "?")
  if (!permitirIntento(ip)) {
    return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos y vuelve a probar." })
  }

  const cuerpo = (req.body || {}) as { pedido?: unknown; correo?: unknown }
  const numero = numeroPedido(cuerpo.pedido)
  const correo = String(cuerpo.correo ?? "").trim()
  if (!numero || !correo || correo.length > 254 || !correo.includes("@")) {
    return res.status(400).json({ message: "Escribe el número de pedido y el correo con el que compraste." })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = (await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "email", "status", "created_at", "canceled_at",
      "items.title", "items.product_title", "items.quantity",
      "fulfillments.created_at", "fulfillments.canceled_at", "fulfillments.shipped_at", "fulfillments.delivered_at",
      "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url",
      ...CAMPOS_PAGO,
    ],
    filters: { display_id: numero } as any,
  })) as unknown as { data: PedidoRastreo[] }

  const pedido = (data || []).find((p) => mismoCorreo(p.email, correo))
  if (!pedido) return res.status(404).json({ message: NO_ENCONTRADO })

  let taller: string | null = null
  let guia: { guia?: string | null; paqueteria?: string | null } | null = null
  try {
    const { data: vinculos } = await query.graph({ entity: "order_seller", fields: ["seller_id"], filters: { order_id: pedido.id } as any })
    const sellerId = (vinculos?.[0] as { seller_id?: string } | undefined)?.seller_id
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    if (sellerId) taller = (await knex("seller").where({ id: sellerId }).first("name"))?.name || null
    await asegurarTablaGuias(knex)
    guia = (await knex(T_GUIAS).where({ order_id: pedido.id }).first("guia", "paqueteria")) || null
  } catch {
    // sin taller ni paquetería no se pierde el estado del pedido
  }

  res.json({ pedido: resumenRastreo(pedido, { taller, guia }) })
}
