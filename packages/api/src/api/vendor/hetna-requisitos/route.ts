// GET /vendor/hetna-requisitos — qué le falta al taller para publicar y
// cotizar (términos vigentes y tarjeta verificada). lib/requisitos-vendedor.ts
// Con ?mp_pago=<id> (regreso de Mercado Pago) revisa ese pago antes de responder.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { primeraPropuestaLibre, puedeCotizar } from "../../../lib/primera-propuesta"
import { MONTO_VERIFICACION, confirmarPagoMP, confirmarStripe, estadoRequisitos } from "../../../lib/requisitos-vendedor"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })

  let aviso: string | null = null
  const pago = String((req.query as any)?.mp_pago || "")
  if (/^\d{5,24}$/.test(pago)) {
    const r = await confirmarPagoMP(knex, pago, logger).catch((e: Error) => {
      logger.warn(`[requisitos] no se pudo revisar el pago ${pago}: ${e.message}`)
      return null
    })
    // Sólo cuenta si el pago es de este taller
    if (r && r.sellerId === sellerId && !r.ok && r.motivo) aviso = r.motivo
  }
  // Regreso de Stripe (verificación sin cargo): ?stripe_sesion=cs_...
  const sesion = String((req.query as any)?.stripe_sesion || "")
  if (sesion.startsWith("cs_")) {
    const r = await confirmarStripe(knex, sesion, logger).catch((e: Error) => {
      logger.warn(`[requisitos] no se pudo revisar la sesión de Stripe: ${e.message}`)
      return null
    })
    if (r && r.sellerId === sellerId && !r.ok && r.motivo) aviso = r.motivo
  }
  const seller = await knex("seller").where({ id: sellerId }).first("id", "email", "name", "metadata")
  res.setHeader("Cache-Control", "no-store")
  // La primera propuesta no pide tarjeta: el panel lo dice y no lo manda a verificarla antes
  const primera = await primeraPropuestaLibre(knex, sellerId)
  return res.json({ ...estadoRequisitos(seller), primera_propuesta: primera, puede_cotizar: puedeCotizar(seller, primera), monto_verificacion: MONTO_VERIFICACION, aviso })
}
