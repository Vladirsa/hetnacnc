// POST   /store/solicitudes-taller/:token/compartir  { fotos: [ids], permiso: true, ciudad: boolean }
//        El cliente manda las fotos de su pieza para «Trabajos reales» (HETNA las revisa antes de publicar).
// DELETE /store/solicitudes-taller/:token/compartir  retira su permiso y borra las fotos
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorCaso, compartirTrabajo, retirarTrabajo } from "../../../../../lib/casos-cliente"

const fallo = (req: MedusaRequest, res: MedusaResponse, e: unknown) => {
  if (e instanceof ErrorCaso) return res.status(e.status).json({ message: e.message })
  ;(req.scope.resolve("logger") as any).error(`[trabajos-reales] ${(e as Error).message}`)
  return res.status(500).json({ message: "No se pudo guardar. Intenta de nuevo." })
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    return res.json(await compartirTrabajo(knex, String(req.params.token || ""), (req.body || {}) as Record<string, unknown>))
  } catch (e) {
    return fallo(req, res, e)
  }
}

export const DELETE = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    await retirarTrabajo(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any, String(req.params.token || ""))
    return res.json({ ok: true })
  } catch (e) {
    return fallo(req, res, e)
  }
}
