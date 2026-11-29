// @ts-nocheck
// ¿Cuánto deja el Agente de WhatsApp? (pedido de Vlado, 29 nov 2026). Se cuenta
// con la base de datos, no con lo que opina la IA revisora:
//   - compras: pedidos de las últimas `horas` de clientes cuyo número VERIFICADO
//     platicó con el Agente en los 7 días anteriores al pedido;
//   - solicitudes: solicitudes de fabricación o suministro que salieron del chat;
//   - talleres: talleres que verificaron su WhatsApp después de platicar.
// Es «ventas de gente que platicó», no prueba de que la plática las causó.
import { T_SOLICITUD } from "./licitacion"
import { T_WA } from "./whatsapp"

export const VENTANA_DIAS = 7

const dinero = (n: number) => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })

export type VentasAgente = { compras: number; monto: number | null; solicitudes: number; talleres: number; numeros: number }

export async function ventasDelAgente(knex: any, horas = 24): Promise<VentasAgente> {
  const r: VentasAgente = { compras: 0, monto: null, solicitudes: 0, talleres: 0, numeros: 0 }
  const { T_MSG } = require("./whatsapp-bot")
  const numeros = ((await knex(T_MSG)
    .where("rol", "cliente")
    .where("created_at", ">=", knex.raw(`now() - interval '${VENTANA_DIAS * 24 + horas} hours'`))
    .distinct("numero")
    .catch(() => [])) as any[]).map((x) => String(x.numero))
  r.numeros = numeros.length
  if (!numeros.length) return r

  const wa = (await knex(T_WA).whereIn("numero", numeros).whereNotNull("verificado_en").select("numero", "customer_id", "seller_id", "verificado_en").catch(() => [])) as any[]
  const clientes = [...new Set(wa.map((w) => w.customer_id).filter(Boolean))]
  if (clientes.length) {
    const pedidos = (await knex("order")
      .whereIn("customer_id", clientes)
      .whereNull("deleted_at")
      .whereNull("canceled_at")
      .where("created_at", ">=", knex.raw(`now() - interval '${horas} hours'`))
      .select("id")
      .catch(() => [])) as any[]
    r.compras = pedidos.length
    if (pedidos.length) {
      // Monto: precio × cantidad de los artículos (sin envío). Si el esquema no cuadra, sólo se cuenta.
      // order_item guarda una fila por versión del pedido: sólo la versión vigente
      const fila = await knex("order_item as oi")
        .join("order as o", function () {
          this.on("o.id", "=", "oi.order_id").andOn("o.version", "=", "oi.version")
        })
        .join("order_line_item as li", "li.id", "oi.item_id")
        .whereIn("oi.order_id", pedidos.map((p) => p.id))
        .whereNull("oi.deleted_at")
        .select(knex.raw("coalesce(sum(li.unit_price * oi.quantity), 0) as monto"))
        .first()
        .catch(() => null)
      if (fila) r.monto = Number(fila.monto) || 0
    }
  }
  r.solicitudes = Number(
    (await knex(T_SOLICITUD)
      .where("created_at", ">=", knex.raw(`now() - interval '${horas} hours'`))
      .where((w: any) => {
        w.whereRaw("trabajo->'origen'->>'medio' = 'whatsapp'")
        w.orWhereRaw(`contacto->>'whatsapp' in (${numeros.map(() => "?").join(",")})`, numeros)
      })
      .count({ n: "*" })
      .first()
      .catch(() => null))?.n || 0
  )
  r.talleres = wa.filter((w) => w.seller_id && Date.now() - new Date(w.verificado_en).getTime() < horas * 3_600_000).length
  return r
}

/** La línea para el resumen de Telegram. */
export function textoVentas(v: VentasAgente) {
  return (
    `💰 De quien platicó con el Agente (${VENTANA_DIAS} días antes): ` +
    `${v.compras} ${v.compras === 1 ? "compra" : "compras"}${v.compras && v.monto !== null ? ` por ${dinero(v.monto)}` : ""} · ` +
    `${v.solicitudes} ${v.solicitudes === 1 ? "solicitud" : "solicitudes"} · ` +
    `${v.talleres} ${v.talleres === 1 ? "taller verificado" : "talleres verificados"}`
  )
}
