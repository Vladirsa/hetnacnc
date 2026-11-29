import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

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
  res.status(200).json({ received: true }) // Stripe sólo necesita un 200 rápido
  try {
    if (tipo.startsWith("checkout.session.") && typeof o.id === "string") {
      // Pagos únicos (licitaciones): tarjeta al momento; OXXO/SPEI cuando el cliente paga
      if (o.mode === "payment") {
        const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
        await avisoStripeLicitacion(knex, o.id, logger)
      } else if (tipo === "checkout.session.completed") await sincronizarSesionStripe(o.id, logger)
    }
    else if (tipo.startsWith("charge.dispute.") && typeof o.id === "string") await contracargoStripe(req.scope as any, o.id)
    else if (tipo.startsWith("customer.subscription.") && typeof o.id === "string") await sincronizarSuscripcionStripe(o.id, logger)
    else if (tipo.startsWith("invoice.")) {
      const sub = o.subscription || o.parent?.subscription_details?.subscription
      if (typeof sub === "string") await sincronizarSuscripcionStripe(sub, logger)
      // Cada factura pagada de Stripe lleva su CFDI de HETNA
      if (tipo === "invoice.paid" && typeof o.id === "string") await registrarCobroStripe(o.id, logger)
    }
  } catch (e) {
    logger.error(`[stripe] error con el aviso ${tipo}: ${(e as Error).message}`)
  }
}

export const GET = async (_req: MedusaRequest, res: MedusaResponse) => res.status(200).json({ ok: true })
