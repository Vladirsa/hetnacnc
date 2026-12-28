// POST /store/solicitudes-taller/:token/compartir/foto  { imagen: "data:image/jpeg;base64,…" }
// Sube una foto suelta de la pieza terminada (lib/casos-cliente.ts).
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorCaso, subirFoto } from "../../../../../../lib/casos-cliente"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  try {
    return res.status(201).json({ id: await subirFoto(knex, String(req.params.token || ""), (req.body as any)?.imagen) })
  } catch (e) {
    if (e instanceof ErrorCaso) return res.status(e.status).json({ message: e.message })
    ;(req.scope.resolve("logger") as any).error(`[trabajos-reales] ${(e as Error).message}`)
    return res.status(500).json({ message: "No se pudo subir la foto. Intenta de nuevo." })
  }
}
