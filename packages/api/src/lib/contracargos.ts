// Contracargos de la tienda (29 nov 2026). Un contracargo es cuando el cliente
// le pide a su banco (o a Mercado Pago / PayPal) que le regrese el dinero sin
// pasar por HETNA. No se puede impedir: quien decide es el banco. Lo que sí hace
// HETNA:
//   1. Enterarse de inmediato: Stripe avisa por su aviso (api/stripe-webhook,
//      charge.dispute.*); Mercado Pago y PayPal se revisan cada hora
//      (jobs/contracargos.ts).
//   2. Congelar lo que se le debe al taller de esos pedidos (saldo "retenido",
//      lib/saldos-talleres.ts), para no pagarle un dinero que se puede perder.
//   3. Avisar al dueño por correo y Telegram, con la fecha límite para responder
//      y qué pruebas juntar (guía con su entrega, fotos, mensajes, el pedido).
// Si el contracargo se gana, el dueño libera el saldo desde Saldos. Si se pierde
// por culpa del taller, se queda retenido (términos para vendedores).
// Nunca reembolsa ni responde solo.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { carritoDeReferencia } from "./conciliar-mercadopago"
import { correosDeLaCasa } from "./cuentas-casa"
import { esc, fila, marco } from "./licitacion"
import { pedidosDelCobro } from "./pago-pedido"
import { paypal, paypalListo } from "./paypal-api"
import { sendEmail } from "./resend"
import { retener } from "./saldos-talleres"
import { mandarPrivado } from "./social-telegram"
import { stripe, stripeListo } from "./stripe-api"

export const T_CONTRACARGO = "hetna_contracargo"

export type Contracargo = {
  proveedor: "stripe" | "mercadopago" | "paypal"
  id: string // id del contracargo/disputa en el proveedor
  campo: "payment_intent" | "payment_id" | "capture_id" // dato de la sesión de pago que lo une al pedido
  valor: string
  monto: number
  moneda: string
  motivo: string
  estado: string // abierto | ganado | perdido | otro estado del proveedor
  vence?: string | null // fecha límite para mandar pruebas
}

const PREFIJO: Record<Contracargo["proveedor"], string> = { stripe: "pp_tarjeta", mercadopago: "pp_mercadopago", paypal: "pp_paypal" }
const NOMBRE: Record<Contracargo["proveedor"], string> = { stripe: "Stripe (tarjeta)", mercadopago: "Mercado Pago", paypal: "PayPal" }

// Motivos de Stripe en palabras
const MOTIVO_STRIPE: Record<string, string> = {
  fraudulent: "El tarjetahabiente dice que él no hizo la compra",
  product_not_received: "El cliente dice que no recibió el producto",
  product_unacceptable: "El cliente dice que el producto no es como se describió o llegó mal",
  duplicate: "El cliente dice que se le cobró dos veces",
  credit_not_processed: "El cliente dice que se le prometió un reembolso que no llegó",
  subscription_canceled: "El cliente dice que canceló y se le siguió cobrando",
  unrecognized: "El cliente no reconoce el cargo",
  general: "Reclamo general del cliente",
}

export const estadoStripe = (s: string) => (s === "won" ? "ganado" : s === "lost" ? "perdido" : s.startsWith("warning_") || s === "needs_response" || s === "under_review" ? "abierto" : s)

export async function asegurarTablaContracargos(knex: any) {
  if (await knex.schema.hasTable(T_CONTRACARGO)) return
  await knex.schema.createTable(T_CONTRACARGO, (t: any) => {
    t.text("proveedor").notNullable()
    t.text("id").notNullable()
    t.text("valor").notNullable().index()
    t.decimal("monto", 14, 2)
    t.text("moneda")
    t.text("motivo")
    t.text("estado").notNullable()
    t.timestamp("vence", { useTz: true })
    t.jsonb("order_ids").notNullable().defaultTo("[]")
    t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    t.timestamp("updated_at", { useTz: true }).notNullable().defaultTo(knex.fn.now())
    t.primary(["proveedor", "id"])
  })
}

/** Los pedidos que pagó ese cobro (por el dato guardado en la sesión de pago). */
export async function pedidosDelPago(knex: any, c: Pick<Contracargo, "proveedor" | "campo" | "valor">): Promise<string[]> {
  const { rows } = await knex.raw(
    `select distinct payment_collection_id from payment_session
     where provider_id like ? and deleted_at is null and data->>? = ?`,
    [`${PREFIJO[c.proveedor]}%`, c.campo, c.valor]
  )
  const ids = new Set<string>()
  for (const r of rows as { payment_collection_id: string }[]) for (const o of await pedidosDelCobro(knex, r.payment_collection_id)) ids.add(o)
  return [...ids]
}

const fecha = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" }) : "—"

async function avisar(knex: any, c: Contracargo, ordenes: string[], nuevo: boolean) {
  const titulo = nuevo
    ? `⚠️ Contracargo en ${NOMBRE[c.proveedor]}: $${c.monto.toFixed(2)} ${c.moneda}`
    : `Contracargo en ${NOMBRE[c.proveedor]}: ${c.estado === "ganado" ? "✅ lo ganaste" : c.estado === "perdido" ? "❌ se perdió" : c.estado}`
  const pasos = nuevo
    ? [
        `Responde antes del ${fecha(c.vence)} desde tu cuenta de ${NOMBRE[c.proveedor]}.`,
        "Junta las pruebas: guía de paquetería con su entrega, fotos del producto, los mensajes dentro de HETNA y el pedido con la fecha.",
        "Ya congelé lo que se le debe al taller de esos pedidos: no se le paga hasta que se resuelva.",
        "Si lo ganas, libera el saldo en Saldos de talleres. Si se pierde por culpa del taller, se queda retenido.",
      ]
    : c.estado === "ganado"
      ? ["El banco te dio la razón: ya puedes liberar el saldo del taller en Saldos de talleres."]
      : c.estado === "perdido"
        ? ["El banco le dio la razón al cliente. El saldo del taller sigue retenido; decide si fue culpa del taller."]
        : []
  const texto = [
    titulo,
    `Motivo: ${c.motivo}`,
    `Pedidos: ${ordenes.length ? ordenes.join(", ") : "no encontré el pedido (revisa el cobro en el proveedor)"}`,
    ...pasos.map((p) => `• ${p}`),
  ].join("\n")
  await mandarPrivado(knex, { texto }).catch(() => undefined)
  const html = marco(
    titulo,
    `<table style="border-collapse:collapse;font-size:14px">` +
      fila("Proveedor", NOMBRE[c.proveedor]) +
      fila("Monto", `$${c.monto.toFixed(2)} ${c.moneda}`) +
      fila("Motivo", c.motivo) +
      fila("Responder antes de", fecha(c.vence)) +
      fila("Pedidos", ordenes.join(", ") || "—") +
      `</table><ul style="color:#40403A;line-height:1.5">${pasos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`
  )
  for (const to of String(process.env.CONTROL_AVISOS_PARA || correosDeLaCasa()[0] || "").split(",").map((s) => s.trim()).filter(Boolean)) {
    await sendEmail({ to, subject: titulo, html }).catch(() => undefined)
  }
}

/** Registra (o actualiza) un contracargo, congela el saldo de sus pedidos y avisa una vez por cambio de estado. */
export async function registrarContracargo(container: MedusaContainer, c: Contracargo): Promise<{ nuevo: boolean; pedidos: string[] }> {
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarTablaContracargos(knex)
  const antes = await knex(T_CONTRACARGO).where({ proveedor: c.proveedor, id: c.id }).first()
  if (antes && antes.estado === c.estado) return { nuevo: false, pedidos: antes.order_ids || [] }
  const pedidos = antes?.order_ids?.length ? antes.order_ids : await pedidosDelPago(knex, c)
  if (!antes) {
    for (const o of pedidos) await retener(container, o, `Contracargo en ${NOMBRE[c.proveedor]}: ${c.motivo}`.slice(0, 300))
    await knex(T_CONTRACARGO).insert({
      proveedor: c.proveedor, id: c.id, valor: c.valor, monto: c.monto, moneda: c.moneda, motivo: c.motivo,
      estado: c.estado, vence: c.vence || null, order_ids: JSON.stringify(pedidos),
    })
  } else {
    await knex(T_CONTRACARGO).where({ proveedor: c.proveedor, id: c.id }).update({ estado: c.estado, vence: c.vence || antes.vence, updated_at: knex.fn.now() })
  }
  await avisar(knex, c, pedidos, !antes)
  return { nuevo: !antes, pedidos }
}

// ── Stripe: llega por el aviso (charge.dispute.*); se vuelve a consultar a Stripe ──
export async function contracargoStripe(container: MedusaContainer, disputaId: string) {
  if (!stripeListo() || !/^du_[A-Za-z0-9]+$/.test(disputaId)) return null
  const d = await stripe<{
    id: string; amount: number; currency: string; reason: string; status: string
    payment_intent?: string | { id: string } | null; evidence_details?: { due_by?: number | null } | null
  }>(`/disputes/${disputaId}`)
  const pi = typeof d.payment_intent === "string" ? d.payment_intent : d.payment_intent?.id
  if (!pi) return null
  return registrarContracargo(container, {
    proveedor: "stripe", id: d.id, campo: "payment_intent", valor: pi,
    monto: d.amount / 100, moneda: d.currency.toUpperCase(),
    motivo: MOTIVO_STRIPE[d.reason] || d.reason, estado: estadoStripe(d.status),
    vence: d.evidence_details?.due_by ? new Date(d.evidence_details.due_by * 1000).toISOString() : null,
  })
}

// ── Mercado Pago: pagos de la tienda con estado charged_back (cada hora) ──
export async function revisarContracargosMercadoPago(container: MedusaContainer): Promise<number> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN || ""
  if (!token) return 0
  const q = new URLSearchParams({ status: "charged_back", sort: "date_last_updated", criteria: "desc", range: "date_last_updated", begin_date: "NOW-30DAYS", end_date: "NOW", limit: "100" })
  const r = await fetch(`https://api.mercadopago.com/v1/payments/search?${q}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`)
  const pagos = ((await r.json()) as { results?: any[] }).results || []
  let nuevos = 0
  for (const p of pagos) {
    if (!carritoDeReferencia(p.external_reference)) continue // sólo pagos de la tienda
    const res = await registrarContracargo(container, {
      proveedor: "mercadopago", id: String(p.id), campo: "payment_id", valor: String(p.id),
      monto: Number(p.transaction_amount || 0), moneda: String(p.currency_id || "MXN"),
      motivo: "El cliente pidió el contracargo a Mercado Pago o a su banco", estado: "abierto", vence: null,
    })
    if (res.nuevo) nuevos++
  }
  return nuevos
}

// ── PayPal: disputas de los últimos 30 días (cada hora) ──
export async function revisarDisputasPayPal(container: MedusaContainer): Promise<number> {
  if (!paypalListo()) return 0
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const lista = await paypal<{ items?: { dispute_id: string; status: string; reason?: string }[] }>(
    `/v1/customer/disputes?start_time=${encodeURIComponent(desde)}&page_size=50`
  )
  let nuevos = 0
  for (const it of lista.items || []) {
    const d = await paypal<{
      dispute_id: string; status: string; reason?: string; seller_response_due_date?: string
      dispute_amount?: { value?: string; currency_code?: string }
      disputed_transactions?: { seller_transaction_id?: string }[]
    }>(`/v1/customer/disputes/${encodeURIComponent(it.dispute_id)}`)
    const captura = d.disputed_transactions?.[0]?.seller_transaction_id
    if (!captura) continue
    const estado = d.status === "RESOLVED" ? "resuelto" : "abierto"
    const res = await registrarContracargo(container, {
      proveedor: "paypal", id: d.dispute_id, campo: "capture_id", valor: captura,
      monto: Number(d.dispute_amount?.value || 0), moneda: String(d.dispute_amount?.currency_code || "MXN"),
      motivo: (d.reason || "Disputa en PayPal").replace(/_/g, " ").toLowerCase(), estado, vence: d.seller_response_due_date || null,
    })
    if (res.nuevo) nuevos++
  }
  return nuevos
}
