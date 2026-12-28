// POST /hooks/bandeja { origen, clave, titulo, detalle?, contacto_nombre?, contacto_email?, contacto_tel?, url?, borrador? }
// (con x-hetna-token). n8n manda aquí lo que un agente no pudo contestar solo:
// abre un caso o lo suma al que ya está abierto con la misma clave.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { DatosCaso, esOrigen, folioCaso, registrarCaso } from "../../../lib/bandeja"
import { tokenValido } from "../../../lib/social-hub-token"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenValido(req)) return res.status(401).json({ message: "No autorizado." })
  const b = (req.body || {}) as Record<string, unknown>
  if (!esOrigen(b.origen) || !String(b.clave || "").trim() || !String(b.titulo || "").trim()) {
    return res.status(400).json({ message: "Faltan origen, clave o titulo." })
  }
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { caso, nuevo } = await registrarCaso(knex, { ...b, vence_en: null } as unknown as DatosCaso)
  res.json({ ok: true, nuevo, folio: folioCaso(caso.folio) })
}
