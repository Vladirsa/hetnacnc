// POST /vendor/hetna-requisitos/terminos { version, nombre? } — el taller acepta el
// contrato vigente (Términos para vendedores). Se guarda la evidencia completa.
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ipCliente } from "../../../../lib/ip-cliente"
import { anexoTarifas } from "../../../../lib/contratos/anexo"
import { aceptarTerminos } from "../../../../lib/requisitos-vendedor"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const sellerId = (req as any).seller_context?.seller_id as string | undefined
  if (!sellerId) return res.status(401).json({ message: "Sin taller." })
  const version = String((req.body as any)?.version || "")
  let quien = ""
  let nombre = String((req.body as any)?.nombre || "").trim()
  try {
    const actor = req.auth_context?.actor_id
    const m = actor ? await knex("member").where({ id: actor }).first("email", "first_name", "last_name") : null
    quien = m?.email || actor || ""
    nombre = nombre || [m?.first_name, m?.last_name].filter(Boolean).join(" ")
  } catch {
    quien = req.auth_context?.actor_id || ""
  }
  try {
    await aceptarTerminos(knex, sellerId, { version, ip: ipCliente(req as any), agente: String(req.headers["user-agent"] || ""), quien, nombre, origen: "panel", anexo: await anexoTarifas(req.scope) })
  } catch (e) {
    return res.status((e as any).status || 400).json({ message: (e as Error).message })
  }
  return res.json({ ok: true })
}
