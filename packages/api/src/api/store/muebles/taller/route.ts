// GET  /store/muebles/taller — reglas del taller, retazos, precios del material y tableros propios («Mis materiales») guardados en la cuenta
// POST /store/muebles/taller — { reglas?, agregar?: retazos, quitar?: ids, precios?: { clave: precio | null }, materiales?: { id: tablero | null } } y regresa cómo quedó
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
  const { cuenta, ...cambios } = d.data
  // entraron con otra cuenta en otra pestaña: lo de una no se guarda en la otra
  if (cuenta && cuenta !== senaCuenta(id)) return res.status(409).json({ ok: false, mensaje: "La sesión es de otra cuenta." })
  res.json({ ok: true, cuenta: senaCuenta(id), ...(await cambiarTaller(req.scope, id, cambios)) })
}
