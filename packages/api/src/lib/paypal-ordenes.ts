// Órdenes de PayPal de anticipos que se mandaron cobrar (falla 22 de la auditoría
// del 25 dic 2026).
//
// PayPal cobra en cuanto se captura la orden; si después de eso algo fallaba
// (Supabase, la red, un reinicio), el cliente ya había pagado, su liga le decía
// que no y el taller no se enteraba. Ahora la orden se anota aquí (tabla local,
// no hace falta SQL) ANTES de cobrarla y sólo se marca terminada cuando el pago
// quedó anotado. El job cotizador-paypal-ordenes revisa las que se quedaron a
// medias y las anota. Nunca cobra.
import { container } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export const T_ORDEN_PP = "hetna_paypal_orden_cotizacion"

export type OrdenPaypal = {
  orden: string
  cotizacion_id: string
  /** cobrando: falta anotar · anotada · no_cobrada: el cliente no la pagó */
  estado: "cobrando" | "anotada" | "no_cobrada"
  intentos: number
  error: string | null
  avisado_en: Date | null
  created_at: Date
}

let listo = false
export async function tablaOrdenes() {
  const k = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  if (!listo) {
    if (!(await k.schema.hasTable(T_ORDEN_PP))) {
      await k.schema.createTable(T_ORDEN_PP, (t: any) => {
        t.text("orden").primary()
        t.text("cotizacion_id").notNullable().index()
        t.text("estado").notNullable().defaultTo("cobrando")
        t.integer("intentos").notNullable().defaultTo(0)
        t.text("error").nullable()
        t.timestamp("avisado_en", { useTz: true }).nullable()
        t.timestamp("created_at", { useTz: true }).notNullable().defaultTo(k.fn.now())
      })
    }
    listo = true
  }
  return k
}

/** Se llama justo antes de cobrar. Si no se puede anotar, lanza: no se cobra lo que no se puede seguir. */
export async function anotarOrden(orden: string, cotizacionId: string) {
  const k = await tablaOrdenes()
  await k(T_ORDEN_PP)
    .insert({ orden, cotizacion_id: cotizacionId, estado: "cobrando", intentos: 0, error: null, avisado_en: null, created_at: k.fn.now() })
    .onConflict("orden")
    .merge()
}

export async function leerOrden(orden: string): Promise<OrdenPaypal | null> {
  const k = await tablaOrdenes()
  return (await k(T_ORDEN_PP).where({ orden }).first()) || null
}

export async function marcarOrden(orden: string, estado: OrdenPaypal["estado"]) {
  const k = await tablaOrdenes()
  await k(T_ORDEN_PP).where({ orden }).update({ estado, error: null })
}

/** ¿Hay un pago de PayPal en camino? Entonces no se le ofrece pagar otra vez. */
export async function hayPagoEnCamino(cotizacionId: string): Promise<boolean> {
  const k = await tablaOrdenes()
  return Boolean(await k(T_ORDEN_PP).where({ cotizacion_id: cotizacionId, estado: "cobrando" }).first())
}
