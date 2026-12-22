// GET /store/pago-pendiente/:cart_id — ¿cómo va el pago de Mercado Pago de este carrito?
// Lo usa la página de espera (/checkout/mercadopago) con OXXO, SPEI y tarjetas
// en revisión. El id del carrito es la llave, igual que en /store/carts/:id.
//   { estado: "pedido", pedido }                       ya hay pedido
//   { estado: "aprobado" }                             pagado, falta crear el pedido
//   { estado: "pendiente", tipo, liga, vence, monto }  falta que pague o se confirme
//   { estado: "ninguno" }                              venció, se canceló o no hubo pago
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { estaPendiente, marcarPendiente, resumirPagos, type PagoMP } from "../../../../lib/pago-pendiente"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const cartId = String(req.params.cart_id || "")
  if (!/^cart_[A-Za-z0-9]{10,40}$/.test(cartId)) return res.status(404).json({ message: "No encontramos ese carrito." })

  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { rows: grupos } = await knex.raw(`select id from order_group where cart_id = ? and deleted_at is null limit 1`, [cartId])
  if (grupos.length) return res.json({ estado: "pedido", pedido: grupos[0].id })

  const { rows: sesiones } = await knex.raw(
    `select ps.data->>'referencia' as referencia from payment_session ps
     join cart_payment_collection cpc on cpc.payment_collection_id = ps.payment_collection_id and cpc.deleted_at is null
     where cpc.cart_id = ? and ps.provider_id like 'pp_mercadopago%' and ps.deleted_at is null
     order by ps.created_at desc limit 1`,
    [cartId]
  )
  const referencia = sesiones[0]?.referencia
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN || ""
  if (!referencia || !token) return res.json({ estado: "ninguno" })

  const q = new URLSearchParams({ external_reference: referencia, sort: "date_created", criteria: "desc" })
  const r = await fetch(`https://api.mercadopago.com/v1/payments/search?${q}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null)
  if (!r?.ok) return res.status(502).json({ message: "Mercado Pago no respondió. Intenta de nuevo en un momento." })
  const pagos = ((await r.json()) as { results?: PagoMP[] }).results || []

  const resumen = resumirPagos(pagos)
  if (resumen.estado === "pendiente") {
    await marcarPendiente(knex, cartId, pagos.find(estaPendiente) as PagoMP).catch(() => undefined)
  }
  res.json(resumen)
}
