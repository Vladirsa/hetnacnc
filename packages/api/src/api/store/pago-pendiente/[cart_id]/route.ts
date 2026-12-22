// Pago de Mercado Pago que se confirma después (OXXO, SPEI, tarjeta en revisión).
// Lo usa la página de espera (/checkout/mercadopago) y el checkout.
// El id del carrito es la llave, igual que en /store/carts/:id.
//
// GET  /store/pago-pendiente/:cart_id?ref=…  ¿cómo va?
//   { estado: "pedido", pedido }                       ya hay pedido
//   { estado: "aprobado" }                             pagado, falta crear el pedido
//   { estado: "confirmando" }                          pagó una liga anterior: lo resuelve la revisión de cobros
//   { estado: "pendiente", tipo, liga, vence, monto }  falta que pague o se confirme
//   { estado: "ninguno" }                              venció, se canceló o no hubo pago
// POST /store/pago-pendiente/:cart_id  { ref }  cancela la ficha para pagar de otra
//   forma. Si ya se pagó no cancela nada y contesta el estado de arriba.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import {
  buscarPagosMP,
  cancelarPagoMP,
  carritoDeReferencia,
  estaPendiente,
  marcarPendiente,
  quitarMarca,
  resumirPagos,
  type EstadoPago,
  type PagoMP,
} from "../../../../lib/pago-pendiente"

type Consulta = { resumen: EstadoPago | { estado: "pedido"; pedido: string }; pagos: PagoMP[] }

async function consultar(knex: any, token: string, cartId: string, ref: unknown): Promise<Consulta> {
  const { rows: grupos } = await knex.raw(`select id from order_group where cart_id = ? and deleted_at is null limit 1`, [cartId])
  if (grupos.length) return { resumen: { estado: "pedido", pedido: grupos[0].id }, pagos: [] }

  const { rows } = await knex.raw(
    `select c.metadata->>'mp_pago_ref' as marcada,
       (select ps.data->>'referencia' from payment_session ps
        join cart_payment_collection cpc on cpc.payment_collection_id = ps.payment_collection_id and cpc.deleted_at is null
        where cpc.cart_id = c.id and ps.provider_id like 'pp_mercadopago%' and ps.deleted_at is null
        order by ps.created_at desc limit 1) as actual
     from cart c where c.id = ?`,
    [cartId]
  )
  // Medusa borra la sesión al cambiar el carrito; la ficha vieja se sigue encontrando
  // por la marca del carrito o por la liga con la que regresó el cliente.
  const actual: string | null = rows[0]?.actual || null
  const refs = [...new Set([actual, rows[0]?.marcada, ref])].filter(
    (r): r is string => typeof r === "string" && carritoDeReferencia(r) === cartId
  )
  const pagos = rows.length
    ? (await Promise.all(refs.map((external_reference) => buscarPagosMP(token, { external_reference }, 12_000)))).flat()
    : []
  return { resumen: resumirPagos(pagos, actual), pagos }
}

function preparar(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const cartId = String(req.params.cart_id || "")
  if (!/^cart_[A-Za-z0-9]{10,40}$/.test(cartId)) {
    res.status(404).json({ message: "No encontramos ese carrito." })
    return null
  }
  return { cartId, token: process.env.MERCADOPAGO_ACCESS_TOKEN || "", knex: req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any }
}

const sinRespuesta = (req: MedusaRequest, res: MedusaResponse, e: unknown) => {
  req.scope.resolve("logger").warn(`[pago-pendiente] ${(e as Error).message}`)
  res.status(502).json({ message: "Mercado Pago no respondió. Intenta de nuevo en un momento." })
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const p = preparar(req, res)
  if (!p) return
  try {
    const { resumen, pagos } = await consultar(p.knex, p.token, p.cartId, req.query.ref)
    if (resumen.estado === "pendiente") await marcarPendiente(p.knex, p.cartId, pagos.find(estaPendiente) as PagoMP)
    if (resumen.estado === "ninguno") await quitarMarca(p.knex, p.cartId)
    res.json(resumen)
  } catch (e) {
    sinRespuesta(req, res, e)
  }
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const p = preparar(req, res)
  if (!p) return
  try {
    const { resumen, pagos } = await consultar(p.knex, p.token, p.cartId, (req.body as { ref?: unknown } | undefined)?.ref)
    if (resumen.estado !== "pendiente" && resumen.estado !== "ninguno") return res.json(resumen)
    await Promise.all(pagos.filter(estaPendiente).map((x) => cancelarPagoMP(p.token, x.id)))
    await quitarMarca(p.knex, p.cartId)
    res.json({ estado: "ninguno" })
  } catch (e) {
    sinRespuesta(req, res, e)
  }
}
