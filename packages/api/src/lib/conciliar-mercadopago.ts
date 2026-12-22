// Revisión de cobros de Mercado Pago sin pedido (cada 10 minutos, jobs/conciliar-mercadopago.ts).
//
// Con Checkout Pro, Mercado Pago cobra ANTES de que exista el pedido: el pedido
// se crea cuando el navegador del cliente regresa a la tienda. Si cierra la
// pestaña, la app de MP lo regresa a otro navegador o algo falla al completar,
// el cliente queda cobrado y sin pedido.
//
// Esta revisión busca los pagos aprobados de los últimos días cuya referencia es
// de un carrito (hetna_<cart_id>_<hora>, modules/mercadopago/service.ts) y:
//   - si el carrito ya tiene pedido, no hace nada;
//   - si no, completa el carrito con el mismo flujo de Mercur que usa la tienda
//     (completeCartWithSplitOrdersWorkflow: un pedido por taller);
//   - si no se puede, avisa por correo a la casa UNA vez. No reembolsa sola:
//     un reembolso no se deshace, lo decide el dueño.
// Los pagos de menos de 10 minutos se dejan: el regreso del navegador gana.
//
// OXXO y SPEI: el pago se crea al generar la ficha y se aprueba días después, así
// que se buscan los creados en DIAS_CREADO y se atienden los aprobados hace menos
// de DIAS_APROBADO. Los que siguen pendientes sólo marcan su carrito
// (lib/pago-pendiente.ts) para que no le llegue el recordatorio de carrito abandonado.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { completeCartWithSplitOrdersWorkflow } from "@mercurjs/core/workflows"

import { correosDeLaCasa } from "./cuentas-casa"
import { esCuponHetna, motivoCupon } from "./cupones"
import { marcarDigitalesSinEnvio } from "./envio-digital"
import { STORE_URL, esc, fila, marco } from "./licitacion"
import { buscarPagosMP, carritoDeReferencia, marcarPendiente, tipoDePago, type PagoMP } from "./pago-pendiente"
import { sendEmail } from "./resend"

export { carritoDeReferencia }

const DIAS_CREADO = 35
const DIAS_APROBADO = 3
const ESPERA_MIN = 10
const MAX_PAGINAS = 5

/** ¿Ya toca revisarlo? Aprobado hace más de ESPERA_MIN minutos y menos de DIAS_APROBADO días. */
export function listoParaRevisar(pago: PagoMP, ahora = Date.now()): boolean {
  if (pago.status !== "approved" || !pago.date_approved) return false
  const t = new Date(pago.date_approved).getTime()
  return Number.isFinite(t) && t <= ahora - ESPERA_MIN * 60_000 && t >= ahora - DIAS_APROBADO * 86_400_000
}

async function buscarPagos(token: string, status: string, dias: number): Promise<PagoMP[]> {
  const pagos: PagoMP[] = []
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const lote = await buscarPagosMP(token, {
      status,
      range: "date_created",
      begin_date: `NOW-${dias}DAYS`,
      end_date: "NOW",
      limit: "100",
      offset: String(pagina * 100),
    })
    pagos.push(...lote)
    if (lote.length < 100) break
  }
  return pagos
}

/** Carritos con ficha sin pagar o tarjeta en revisión. Si falla, no detiene la revisión de cobros. */
async function marcarPendientes(token: string, knex: any): Promise<void> {
  for (const status of ["pending", "in_process"]) {
    for (const pago of await buscarPagos(token, status, 4)) {
      const cartId = carritoDeReferencia(pago.external_reference)
      if (cartId) await marcarPendiente(knex, cartId, pago)
    }
  }
}

/** Correo a la casa. Regresa si salió al menos uno. */
async function avisar(asunto: string, filas: [string, string][], texto: string): Promise<boolean> {
  const para = String(process.env.CONTROL_AVISOS_PARA || correosDeLaCasa()[0] || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
  const html = marco(
    asunto,
    `<p style="margin:0 0 12px;color:#40403A;line-height:1.5">${esc(texto)}</p>` +
      `<table style="border-collapse:collapse;font-size:14px">${filas.map(([a, b]) => fila(a, b)).join("")}</table>`
  )
  let salio = false
  for (const to of para) {
    const r = await sendEmail({ to, subject: asunto, html }).catch(() => null)
    salio = salio || !!r?.sent
  }
  return salio
}

// Pagó y no se le pudo crear su pedido (se agotó, cambió el envío…). Con OXXO y SPEI
// pasan días y no hay ninguna página abierta que se lo diga.
async function avisarAlCliente(email: string | null, pago: PagoMP) {
  if (!email) return
  const asunto = "Recibimos tu pago; estamos revisando tu pedido"
  await sendEmail({
    to: email,
    subject: asunto,
    html: marco(
      asunto,
      `<p style="margin:0 0 12px;color:#40403A;line-height:1.5">Mercado Pago nos confirmó tu pago de <b>$${Number(pago.transaction_amount || 0).toFixed(2)}</b>, pero tu pedido necesita que lo revisemos a mano antes de confirmarlo.</p>` +
        `<p style="margin:0 0 12px;color:#40403A;line-height:1.5">No vuelvas a pagar. Te escribimos con la solución o el reembolso. Tu número de pago es <b>${esc(String(pago.id))}</b>.</p>`
    ),
  }).catch(() => undefined)
}

export async function conciliarMercadoPago(
  container: MedusaContainer
): Promise<{ revisados: number; completados: number; avisos: number }> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN || ""
  const salida = { revisados: 0, completados: 0, avisos: 0 }
  if (!token) return salida
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

  await marcarPendientes(token, knex).catch((e) => logger.warn(`[conciliar-mp] no se revisaron los pendientes: ${(e as Error).message}`))

  for (const pago of await buscarPagos(token, "approved", DIAS_CREADO)) {
    const cartId = carritoDeReferencia(pago.external_reference)
    if (!cartId || !listoParaRevisar(pago)) continue
    salida.revisados++
    const {
      rows: [cart],
    } = await knex.raw(`select id, email, metadata from cart where id = ?`, [cartId])
    if (!cart) continue
    const meta = (cart.metadata || {}) as Record<string, unknown>
    if (meta.mp_conciliacion_aviso === String(pago.id)) continue
    const filas: [string, string][] = [
      ["Pago de Mercado Pago", String(pago.id)],
      ["Monto", `$${Number(pago.transaction_amount || 0).toFixed(2)}`],
      ["Carrito", cartId],
      ["Cliente", cart.email || "—"],
    ]
    const marcarAvisado = () =>
      knex.raw(`update cart set metadata = coalesce(metadata, '{}'::jsonb) || ?::jsonb where id = ?`, [
        JSON.stringify({ mp_conciliacion_aviso: String(pago.id) }),
        cartId,
      ])
    // Sólo se da por avisado si el correo salió; si no, se intenta en la siguiente vuelta
    const avisarSinPedido = async (motivo: string, texto: string) => {
      salida.avisos++
      if (!(await avisar("Cobro de Mercado Pago SIN pedido: revisa y decide el reembolso", [...filas, ["Motivo", motivo]], texto))) return
      await marcarAvisado()
      await avisarAlCliente(cart.email, pago)
    }

    const { rows: grupo } = await knex.raw(`select 1 from order_group where cart_id = ? and deleted_at is null limit 1`, [cartId])
    if (grupo.length) {
      // Ya hay pedido. Si la sesión quedó con OTRO pago aprobado, o el pedido se pagó
      // con otro proveedor (tarjeta, PayPal) y aparte se pagó la ficha, es un cobro doble.
      const { rows: sesiones } = await knex.raw(
        `select ps.data->>'payment_id' as payment_id from payment_session ps
         join cart_payment_collection cpc on cpc.payment_collection_id = ps.payment_collection_id and cpc.deleted_at is null
         where cpc.cart_id = ? and ps.provider_id like 'pp_mercadopago%' and ps.deleted_at is null`,
        [cartId]
      )
      const usados = new Set((sesiones as { payment_id: string | null }[]).map((s) => String(s.payment_id || "")).filter(Boolean))
      if (!sesiones.length || (usados.size && !usados.has(String(pago.id)))) {
        salida.avisos++
        const salio = await avisar(
          "Posible cobro DOBLE en Mercado Pago",
          filas,
          "Este carrito ya tiene pedido con otro pago, y Mercado Pago tiene este segundo pago aprobado. Revísalo en tu cuenta de Mercado Pago y, si es doble, reembólsalo desde ahí."
        )
        if (salio) await marcarAvisado()
      }
      continue
    }

    // Los cupones de HETNA se revisan igual que al pagar en la tienda (api/store/hetna-cupones)
    const { data: carritos } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "cart",
      fields: ["id", "customer_id", "email", "items.unit_price", "items.quantity", "promotions.code"],
      filters: { id: cartId },
    })
    const carrito = carritos[0] as any
    let cuponMal: string | null = null
    // Vale el cupón que estaba vigente cuando sacó su ficha, aunque pague días después
    const fechaPago = pago.date_created ? new Date(pago.date_created) : new Date()
    for (const codigo of ((carrito?.promotions || []) as { code?: string | null }[]).map((p) => p?.code || "").filter(esCuponHetna)) {
      cuponMal = cuponMal || (await motivoCupon(container as any, carrito, codigo, fechaPago))
    }
    if (cuponMal) {
      await avisarSinPedido(`Cupón: ${cuponMal}`, "Mercado Pago cobró, pero el cupón del carrito ya no aplica, así que el pedido no se creó solo. Decide si lo surtes o lo reembolsas desde Mercado Pago.")
      continue
    }

    // La sesión de pago del carrito apunta a ESTE pago aprobado: si el cliente pagó
    // una preferencia anterior (la referencia cambia cuando cambia el total),
    // authorizePayment la encuentra por payment_id y revisa que cubra el total.
    await knex.raw(
      `update payment_session ps set data = coalesce(ps.data, '{}'::jsonb) || ?::jsonb
       from cart_payment_collection cpc
       where cpc.cart_id = ? and cpc.deleted_at is null and ps.payment_collection_id = cpc.payment_collection_id
         and ps.provider_id like 'pp_mercadopago%' and ps.deleted_at is null`,
      [JSON.stringify({ payment_id: pago.id, referencia_conciliada: pago.external_reference }), cartId]
    )
    // Igual que al completar desde la tienda (api/store/envio-perfil)
    await marcarDigitalesSinEnvio(container, cartId).catch((e) => logger.warn(`[conciliar-mp] ${cartId}: no se marcaron los digitales: ${(e as Error).message}`))
    const { errors, result } = await completeCartWithSplitOrdersWorkflow(container).run({
      input: { cart_id: cartId },
      throwOnError: false,
    })
    if (!errors?.length) {
      salida.completados++
      logger.info(`[conciliar-mp] pedido creado para ${cartId} (pago ${pago.id})`)
      await avisar(
        "Pedido creado por la revisión de Mercado Pago",
        [...filas, ["Grupo de pedidos", String((result as { order_group_id?: string } | undefined)?.order_group_id || "")]],
        (tipoDePago(pago) === "revision"
          ? "El cliente pagó pero no regresó a la tienda."
          : "Se confirmó un pago en OXXO o por transferencia SPEI.") +
          " La revisión automática creó su pedido; ya aparece en el panel y les llega a los talleres."
      )
      continue
    }
    const motivo = (errors[0] as { error?: { message?: string } })?.error?.message || "error desconocido"
    logger.warn(`[conciliar-mp] ${cartId} (pago ${pago.id}) no se pudo completar: ${motivo}`)
    await avisarSinPedido(
      motivo,
      `Mercado Pago cobró y el pedido no se pudo crear solo. Al cliente ya le avisamos que recibimos su pago y lo estamos revisando. Revisa el pago en tu cuenta de Mercado Pago y escríbele; si no se puede surtir, reembólsalo desde Mercado Pago. Tienda: ${STORE_URL}`
    )
  }
  return salida
}
