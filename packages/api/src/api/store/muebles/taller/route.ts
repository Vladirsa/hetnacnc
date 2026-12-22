// GET  /store/muebles/taller — reglas del taller y retazos guardados en la cuenta
// POST /store/muebles/taller — { reglas?, agregar?: retazos, quitar?: ids } y regresa cómo quedó
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { CambiosTaller, cambiarTaller, leerTaller, senaCuenta } from "../../../../lib/taller-muebles"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const id = req.auth_context.actor_id
  res.json({ ok: true, cuenta: senaCuenta(id), ...(await leerTaller(req.scope, id)) })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const d = CambiosTaller.safeParse(req.body)
  if (!d.success) return res.status(400).json({ ok: false, mensaje: "Datos del taller inválidos." })
  const id = req.auth_context.actor_id
  res.json({ ok: true, cuenta: senaCuenta(id), ...(await cambiarTaller(req.scope, id, d.data)) })
}
