import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { contestarAviso } from "../../../lib/aviso-unico"
import { preapprovalDePago, sincronizarSuscripcion } from "../../../lib/cotizador-suscripciones"
import { registrarCobroMercadoPago } from "../../../lib/cotizador-facturacion"

// Aviso de Mercado Pago para las suscripciones del Cotizador:
// https://hetnacnc.com/api/mp-suscripcion
// (Mercado Pago > Tus integraciones > Webhooks, eventos "Planes y suscripciones").
//
// No se confía en el cuerpo: se consulta la suscripción a Mercado Pago con
// nuestra llave y sólo se acepta external_reference "cotizador:<taller>:<plan>".
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const logger = req.scope.resolve("logger") as any
  const b = (req.body || {}) as any
  const q = (req.query || {}) as any
  const tipo = String(b.type || b.topic || q.type || q.topic || "")
  const id = String(b?.data?.id || q["data.id"] || q.id || "")

  const esPlan = tipo === "subscription_preapproval" || tipo === "preapproval"
  const esCobro = tipo === "subscription_authorized_payment" || tipo === "authorized_payment"
  if (!id || (!esPlan && !esCobro)) return res.status(200).json({ ok: true })

  // Se contesta después de actualizar el plan: si algo falla, 500 y Mercado Pago lo
  // reintenta. Antes contestaba 200 primero y quien pagó se quedaba sin su plan.
  await contestarAviso(res, logger, `[cotizador] aviso de Mercado Pago ${tipo} ${id}`, async () => {
    const pre = esPlan ? id : await preapprovalDePago(id)
    if (pre) await sincronizarSuscripcion(pre, logger)
  })
  // Cada cobro mensual lleva su CFDI de HETNA (lib/cotizador-facturacion). Va después de
  // contestar: el timbrado puede tardar y tiene sus propios reintentos.
  if (esCobro) await registrarCobroMercadoPago(id, logger).catch((e: Error) => logger.error(`[cfdi-suscripcion] MP ${id}: ${e.message}`))
}

// Mercado Pago a veces valida la URL con GET.
export const GET = async (_req: MedusaRequest, res: MedusaResponse) => res.status(200).json({ ok: true })
