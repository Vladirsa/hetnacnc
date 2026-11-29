// Revisión de cobros con tarjeta (Stripe Checkout) sin pedido (cada 10 minutos,
// jobs/conciliar-tarjeta.ts). Igual que lib/conciliar-mercadopago.ts:
//
// Stripe cobra ANTES de que exista el pedido: el pedido se crea cuando el
// navegador del cliente regresa a /checkout/tarjeta. Si cierra la pestaña o algo
// falla al completar, el cliente queda cobrado y sin pedido. Esta revisión busca
// las sesiones pagadas de los últimos días cuya referencia es de un carrito
// (hetna_<cart_id>_<hora>, modules/tarjeta/service.ts) y:
//   - si el carrito ya tiene pedido, no hace nada (y avisa si parece cobro doble);
//   - si no, completa el carrito con el mismo flujo de Mercur que usa la tienda;
//   - si no se puede, avisa por correo a la casa UNA vez. No reembolsa sola.
// Las sesiones de menos de 10 minutos se dejan: el regreso del navegador gana.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { completeCartWithSplitOrdersWorkflow } from "@mercurjs/core/workflows"

import { carritoDeReferencia } from "./conciliar-mercadopago"
import { correosDeLaCasa } from "./cuentas-casa"
import { marcarDigitalesSinEnvio } from "./envio-digital"
import { STORE_URL, esc, fila, marco } from "./licitacion"
import { sendEmail } from "./resend"
import { stripe, stripeListo } from "./stripe-api"

const DIAS = 3
const ESPERA_MIN = 10
const MAX_PAGINAS = 5

export type SesionPagada = {
  id: string
  created: number
  status?: string
  payment_status?: string
  client_reference_id?: string | null
  amount_total?: number | null
  currency?: string | null
  customer_details?: { email?: string | null } | null
}

/** ¿Ya toca revisarla? Pagada, completa y con más de ESPERA_MIN minutos. */
export function sesionLista(s: SesionPagada, ahora = Date.now()): boolean {
  return s.status === "complete" && s.payment_status === "paid" && s.created * 1000 <= ahora - ESPERA_MIN * 60_000
}

async function sesionesPagadas(): Promise<SesionPagada[]> {
  const desde = Math.floor(Date.now() / 1000) - DIAS * 86_400
  const out: SesionPagada[] = []
  let despues: string | undefined
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const r = await stripe<{ data: SesionPagada[]; has_more: boolean }>("/checkout/sessions", {
      metodo: "GET",
      datos: { status: "complete", limit: 100, created: { gte: desde }, starting_after: despues },
    })
    out.push(...r.data)
    if (!r.has_more || !r.data.length) break
    despues = r.data[r.data.length - 1].id
  }
  return out
}

async function avisar(asunto: string, filas: [string, string][], texto: string) {
  const para = String(process.env.CONTROL_AVISOS_PARA || correosDeLaCasa()[0] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const html = marco(
    asunto,
    `<p style="margin:0 0 12px;color:#40403A;line-height:1.5">${esc(texto)}</p>` +
      `<table style="border-collapse:collapse;font-size:14px">${filas.map(([a, b]) => fila(a, b)).join("")}</table>`
  )
  for (const to of para) await sendEmail({ to, subject: asunto, html }).catch(() => undefined)
}

export async function conciliarTarjeta(container: MedusaContainer): Promise<{ revisados: number; completados: number; avisos: number }> {
  const salida = { revisados: 0, completados: 0, avisos: 0 }
  if (!stripeListo()) return salida
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

  for (const s of await sesionesPagadas()) {
    const cartId = carritoDeReferencia(s.client_reference_id)
    if (!cartId || !sesionLista(s)) continue
    salida.revisados++
    const {
      rows: [cart],
    } = await knex.raw(`select id, email, metadata from cart where id = ?`, [cartId])
    if (!cart) continue
    const meta = (cart.metadata || {}) as Record<string, unknown>
    if (meta.tarjeta_conciliacion_aviso === s.id) continue
    const filas: [string, string][] = [
      ["Pago con tarjeta (Stripe)", s.id],
      ["Monto", `$${((s.amount_total || 0) / 100).toFixed(2)} ${String(s.currency || "").toUpperCase()}`],
      ["Carrito", cartId],
      ["Cliente", cart.email || s.customer_details?.email || "—"],
    ]
    const marcarAvisado = () =>
      knex.raw(`update cart set metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb where id = ?`, [
        JSON.stringify({ tarjeta_conciliacion_aviso: s.id }),
        cartId,
      ])

    const { rows: grupo } = await knex.raw(`select 1 from order_group where cart_id = ? and deleted_at is null limit 1`, [cartId])
    if (grupo.length) {
      // Ya hay pedido. Si la sesión del carrito es OTRA sesión pagada, este es un cobro doble.
      const { rows: sesiones } = await knex.raw(
        `select ps.data->>'stripe_session_id' as sid from payment_session ps
         join cart_payment_collection cpc on cpc.payment_collection_id = ps.payment_collection_id and cpc.deleted_at is null
         where cpc.cart_id = ? and ps.provider_id like 'pp_tarjeta%' and ps.deleted_at is null`,
        [cartId]
      )
      const usadas = new Set((sesiones as { sid: string | null }[]).map((x) => String(x.sid || "")).filter(Boolean))
      if (usadas.size && !usadas.has(s.id)) {
        salida.avisos++
        await marcarAvisado()
        await avisar(
          "Posible cobro DOBLE con tarjeta (Stripe)",
          filas,
          "Este carrito ya tiene pedido con otro pago, y Stripe tiene este segundo pago. Revísalo en tu cuenta de Stripe y, si es doble, reembólsalo desde ahí."
        )
      }
      continue
    }

    // La sesión de pago del carrito apunta a ESTA sesión de Stripe (si el cliente pagó una
    // sesión anterior, la referencia cambia): authorizePayment revisa que cubra el total.
    await knex.raw(
      `update payment_session ps set data = coalesce(ps.data, '{}'::jsonb) || ?::jsonb
       from cart_payment_collection cpc
       where cpc.cart_id = ? and cpc.deleted_at is null and ps.payment_collection_id = cpc.payment_collection_id
         and ps.provider_id like 'pp_tarjeta%' and ps.deleted_at is null`,
      [JSON.stringify({ stripe_session_id: s.id, referencia: s.client_reference_id }), cartId]
    )
    await marcarDigitalesSinEnvio(container, cartId).catch((e) => logger.warn(`[conciliar-tarjeta] ${cartId}: no se marcaron los digitales: ${(e as Error).message}`))
    const { errors, result } = await completeCartWithSplitOrdersWorkflow(container).run({ input: { cart_id: cartId }, throwOnError: false })
    if (!errors?.length) {
      salida.completados++
      logger.info(`[conciliar-tarjeta] pedido creado para ${cartId} (sesión ${s.id})`)
      await avisar(
        "Pedido creado por la revisión de pagos con tarjeta",
        [...filas, ["Grupo de pedidos", String((result as { order_group_id?: string } | undefined)?.order_group_id || "")]],
        "El cliente pagó con tarjeta pero no regresó a la tienda. La revisión automática creó su pedido; ya aparece en el panel y les llega a los talleres."
      )
      continue
    }
    const motivo = (errors[0] as { error?: { message?: string } })?.error?.message || "error desconocido"
    salida.avisos++
    logger.warn(`[conciliar-tarjeta] ${cartId} (sesión ${s.id}) no se pudo completar: ${motivo}`)
    await marcarAvisado()
    await avisar(
      "Cobro con tarjeta SIN pedido: revisa y decide el reembolso",
      [...filas, ["Motivo", motivo]],
      `Stripe cobró y el pedido no se pudo crear solo. Revisa el pago en tu cuenta de Stripe y escríbele al cliente; si no se puede surtir, reembólsalo desde Stripe. Tienda: ${STORE_URL}`
    )
  }
  return salida
}
