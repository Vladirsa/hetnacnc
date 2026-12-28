// GET /store/hetna-casos/fotos/:id?mini=1 — foto de un trabajo PUBLICADO.
// La tienda la sirve en /api/resena-foto/trabajo/:id. Caché de una hora: si el cliente
// retira su permiso, deja de verse pronto.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { leerFotoPublica } from "../../../../../lib/casos-cliente"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const f = await leerFotoPublica(knex, String(req.params.id || ""), (req.query as any)?.mini === "1").catch(() => null)
  if (!f) return res.status(404).json({ message: "No encontrada." })
  res.setHeader("Content-Type", "image/webp")
  res.setHeader("Cache-Control", "public, max-age=3600")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.end(f)
}
