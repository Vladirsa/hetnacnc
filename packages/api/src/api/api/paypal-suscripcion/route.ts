import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { contestarAviso } from "../../../lib/aviso-unico"
import { sincronizarSuscripcionPaypal } from "../../../lib/cotizador-paypal"
import { registrarCobroPaypal } from "../../../lib/cotizador-facturacion"

// Aviso de PayPal para las suscripciones del Cotizador:
// https://hetnacnc.com/api/paypal-suscripcion
// (developer.paypal.com > Apps & Credentials > tu app > Webhooks, eventos
// BILLING.SUBSCRIPTION.* y PAYMENT.SALE.COMPLETED).
//
// No se confía en el cuerpo: se consulta la suscripción a PayPal con nuestras
// credenciales y sólo se acepta custom_id "cotizador:<taller>:<plan>".
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const b = (req.body || {}) as { event_type?: string; resource?: { id?: string; billing_agreement_id?: string } }
  const tipo = String(b.event_type || "")
  const id = tipo.startsWith("BILLING.SUBSCRIPTION.")
    ? String(b.resource?.id || "")
    : tipo.startsWith("PAYMENT.SALE.")
      ? String(b.resource?.billing_agreement_id || "")
      : ""

  if (!id) return res.status(200).json({ ok: true })

  // Se contesta después de actualizar el plan: si algo falla, 500 y PayPal lo reintenta
  await contestarAviso(res, logger, `[cotizador] aviso de PayPal ${tipo} ${id}`, () => sincronizarSuscripcionPaypal(id, logger))
  // Cada cobro (sale) lleva su CFDI de HETNA
  if (tipo === "PAYMENT.SALE.COMPLETED" && b.resource?.id)
    await registrarCobroPaypal(String(b.resource.id), logger).catch((e: Error) => logger.error(`[cfdi-suscripcion] PayPal ${b.resource?.id}: ${e.message}`))
}

export const GET = async (_req: MedusaRequest, res: MedusaResponse) => res.status(200).json({ ok: true })
