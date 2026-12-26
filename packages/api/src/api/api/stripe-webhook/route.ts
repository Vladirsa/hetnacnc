import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { contestarAviso } from "../../../lib/aviso-unico"
import { sincronizarSesionStripe, sincronizarSuscripcionStripe } from "../../../lib/cotizador-stripe"
import { avisoStripeLicitacion } from "../../../lib/licitacion-cobro"
import { registrarCobroStripe } from "../../../lib/cotizador-facturacion"
import { contracargoStripe } from "../../../lib/contracargos"

// Aviso de Stripe: https://hetnacnc.com/api/stripe-webhook
// (Stripe > Desarrolladores > Webhooks > Agregar destino; eventos checkout.session.completed,
// checkout.session.async_payment_succeeded/failed, checkout.session.expired,
// customer.subscription.created/updated/deleted e invoice.paid; y charge.dispute.created/
// updated/closed para los contracargos de la tienda, lib/contracargos.ts).
//
// No se confía en el cuerpo: sólo se toma el id del objeto y se vuelve a consultar a
// Stripe con nuestra llave; sólo cuenta lo que trae la referencia "cotizador:<taller>:<plan>".
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const b = (req.body || {}) as { type?: string; data?: { object?: any } }
  const tipo = String(b.type || "")
  const o = b.data?.object || {}
  const id = typeof o.id === "string" ? o.id : ""

  // Suscripciones del Cotizador: se contesta después de actualizar el plan; si algo
  // falla, 500 y Stripe lo reintenta (falla 23 de la auditoría del 25 dic 2026)
  const factura = tipo.startsWith("invoice.") ? o.subscription || o.parent?.subscription_details?.subscription : null
  const plan =
    id && tipo === "checkout.session.completed" && o.mode !== "payment"
      ? () => sincronizarSesionStripe(id, logger)
      : id && tipo.startsWith("customer.subscription.")
        ? () => sincronizarSuscripcionStripe(id, logger)
        : typeof factura === "string"
          ? () => sincronizarSuscripcionStripe(factura, logger)
          : null
  if (plan) await contestarAviso(res, logger, `[stripe] aviso ${tipo} ${id}`, plan)
  else res.status(200).json({ received: true }) // lo demás: Stripe sólo necesita un 200 rápido

  try {
    // Pagos únicos (licitaciones): tarjeta al momento; OXXO/SPEI cuando el cliente paga
    if (id && tipo.startsWith("checkout.session.") && o.mode === "payment") {
      const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
      await avisoStripeLicitacion(knex, id, logger)
    } else if (id && tipo.startsWith("charge.dispute.")) await contracargoStripe(req.scope as any, id)
    // Cada factura pagada de Stripe lleva su CFDI de HETNA
    else if (id && tipo === "invoice.paid") await registrarCobroStripe(id, logger)
  } catch (e) {
    logger.error(`[stripe] error con el aviso ${tipo}: ${(e as Error).message}`)
  }
}

export const GET = async (_req: MedusaRequest, res: MedusaResponse) => res.status(200).json({ ok: true })
