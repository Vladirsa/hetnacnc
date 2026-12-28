// GET /vendor/hetna-requisitos/contrato                contratos que ha aceptado el taller
// GET /vendor/hetna-requisitos/contrato?folio=CT-…     su PDF (con &formato=txt, el texto de la huella)
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { listarAceptaciones, pasarDeMetadata, resumenAceptacion } from "../../../../lib/contratos/aceptaciones"
import { responderAceptacion } from "../../../../lib/contratos/avisos"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const q = req.query as { folio?: string; formato?: string }
  if (q.folio) {
    const [a] = await listarAceptaciones(knex, { sujeto: sellerId, tipo: "taller", folio: String(q.folio), limite: 1 })
    return responderAceptacion(knex, res, a, q.formato)
  }
  const s = await knex("seller").where({ id: sellerId }).first("id", "name", "email", "metadata")
  if (s) await pasarDeMetadata(knex, s).catch((e: Error) => req.scope.resolve("logger").warn(`[contratos] ${sellerId}: ${e.message}`))
  res.setHeader("Cache-Control", "no-store")
  return res.json({ contratos: (await listarAceptaciones(knex, { sujeto: sellerId, tipo: "taller", limite: 20 })).map(resumenAceptacion) })
}
