// POST /hooks/social-hub/youtube { aviso, ok, id?, error? }  (con x-hetna-token)
// n8n avisa cómo terminó de subir un video completo a YouTube. Hace falta porque
// Cloudflare corta la espera cerca de los 100 s y un video largo tarda más.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { avisoLargo } from "../../../../lib/fabrica/cortos-video"
import { tokenValido } from "../../../../lib/social-hub-token"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenValido(req)) return res.status(401).json({ message: "No autorizado." })
  const b: any = req.body || {}
  const aviso = String(b.aviso || "")
  if (!/^[A-Za-z0-9_-]{1,80}\.\d{1,16}$/.test(aviso)) return res.status(400).json({ message: "Aviso no válido." })
  const aplicado = await avisoLargo(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), aviso, { ok: b.ok === true, id: b.id ? String(b.id).slice(0, 50) : null, error: b.error ? String(b.error).slice(0, 300) : null })
  res.json({ ok: true, aplicado })
}
