// Cada día: vuelve a consultar en Mercado Pago, PayPal y Stripe las suscripciones
// del Cotizador: las activas y las que se pidieron en los últimos DIAS_PENDIENTES
// días (si se perdió el aviso de que pagó, aquí recibe su plan) (auditoría del 14 nov 2026). Hasta ahora el plan sólo
// cambiaba cuando llegaba el aviso (webhook) del proveedor; si un aviso de
// cancelación o pausa se perdía, el taller conservaba el plan para siempre.
//
// Usa las mismas funciones que procesan los avisos (sincronizarSuscripcion y
// sincronizarSuscripcionPaypal), así que el resultado es el mismo que si el
// aviso hubiera llegado. Las suscripciones que el proveedor da por activas pero
// llevan más de DIAS_GRACIA sin renovarse se reportan a HETNA (no se bajan
// solas: mejor revisar a mano que quitarle el plan a quien sí pagó).
import { MedusaContainer } from "@medusajs/framework/types"

import { sincronizarSuscripcionPaypal } from "../lib/cotizador-paypal"
import { activasStripe, sincronizarSesionStripe, sincronizarSuscripcionStripe } from "../lib/cotizador-stripe"
import { sincronizarSuscripcion, supa, type Negocio } from "../lib/cotizador-suscripciones"
import { esc } from "../lib/licitacion"
import { sendEmail } from "../lib/resend"

const DIAS_GRACIA = 7
const DIAS_PENDIENTES = 15

/** Por la forma del id se sabe de quién es: I-… PayPal, cs_/sub_ Stripe, lo demás Mercado Pago. */
export function sincronizarPorId(id: string, logger?: any) {
  if (id.startsWith("I-")) return sincronizarSuscripcionPaypal(id, logger)
  if (id.startsWith("cs_")) return sincronizarSesionStripe(id, logger)
  if (id.startsWith("sub_")) return sincronizarSuscripcionStripe(id, logger)
  return sincronizarSuscripcion(id, logger)
}

/**
 * Suscripciones pedidas hace poco que nunca se activaron. Sólo la última de cada
 * taller y sólo si después no activó otra: una liga vieja no debe quitarle la nueva.
 */
export async function pedidasSinActivar(): Promise<string[]> {
  const desde = new Date(Date.now() - DIAS_PENDIENTES * 864e5).toISOString()
  const eventos = await supa<{ negocio_id: string; preapproval_id: string | null; evento: string }[]>(
    `/rest/v1/suscripciones_eventos?evento=in.(creada,activada)&creado=gte.${encodeURIComponent(desde)}&select=negocio_id,preapproval_id,evento,creado&order=creado.desc&limit=1000`
  )
  const ultimo = new Map<string, (typeof eventos)[number]>()
  for (const e of eventos) if (!ultimo.has(e.negocio_id)) ultimo.set(e.negocio_id, e)
  return [...ultimo.values()].filter((e) => e.evento === "creada" && e.preapproval_id).map((e) => e.preapproval_id!)
}

export default async function conciliarSuscripciones(container: MedusaContainer) {
  const logger = container.resolve("logger")
  try {
    const activas = await supa<Negocio[]>(
      `/rest/v1/negocios?plan_estado=eq.activa&plan=in.(taller,pro,industrial)&or=(mp_suscripcion_id.not.is.null,pp_suscripcion_id.not.is.null)` +
        `&select=id,nombre,plan,plan_estado,plan_renueva,plan_vence,pago_proveedor,mp_suscripcion_id,mp_suscripcion_pendiente,pp_suscripcion_id,pp_suscripcion_pendiente&limit=500`
    )
    let revisadas = 0
    let fallidas = 0
    const ids = new Set([
      ...activas.map((n) => (n.mp_suscripcion_id || n.pp_suscripcion_id)!),
      ...(await activasStripe()),
      ...(await pedidasSinActivar()),
    ])
    for (const id of ids) {
      try {
        await sincronizarPorId(id, logger)
        revisadas++
      } catch (e) {
        fallidas++
        logger.error(`[cotizador] no se pudo conciliar la suscripción ${id}: ${(e as Error).message}`)
      }
      await new Promise((r) => setTimeout(r, 300)) // sin saturar a los proveedores
    }

    // Activas según el proveedor, pero sin renovarse desde hace más de DIAS_GRACIA
    const corte = new Date(Date.now() - DIAS_GRACIA * 864e5).toISOString()
    const atrasadas = await supa<Negocio[]>(
      `/rest/v1/negocios?plan_estado=eq.activa&plan=in.(taller,pro,industrial)&plan_renueva=lt.${encodeURIComponent(corte)}&select=id,nombre,plan,plan_renueva,pago_proveedor&limit=100`
    )
    logger.info(`[cotizador] conciliación: ${revisadas} revisadas, ${fallidas} con error, ${atrasadas.length} atrasadas más de ${DIAS_GRACIA} días`)
    if (atrasadas.length && process.env.HETNA_LEADS_EMAIL) {
      await sendEmail({
        to: process.env.HETNA_LEADS_EMAIL,
        subject: `Cotizador: ${atrasadas.length} suscripción(es) sin renovar`,
        html:
          `<p>Estos talleres siguen con plan de pago, pero su última renovación es de hace más de ${DIAS_GRACIA} días. Revísalos en Mercado Pago, PayPal o Stripe:</p><ul>` +
          atrasadas
            .map((a) => `<li>${esc(a.nombre || a.id)} · plan ${esc(a.plan)} · ${esc(a.pago_proveedor || "?")} · renovaba ${esc(String(a.plan_renueva || "").slice(0, 10))}</li>`)
            .join("") +
          `</ul>`,
      }).catch(() => null)
    }
  } catch (e) {
    logger.error(`[cotizador] falló la conciliación de suscripciones: ${(e as Error).message}`)
  }
}

export const config = {
  name: "cotizador-conciliar-suscripciones",
  schedule: "43 10 * * *",
}
