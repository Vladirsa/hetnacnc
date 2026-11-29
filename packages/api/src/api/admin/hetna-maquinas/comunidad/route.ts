// GET  /admin/hetna-maquinas/comunidad -> últimas preguntas y opiniones del catálogo
// POST /admin/hetna-maquinas/comunidad { tipo: "pregunta" | "opinion", id, ocultar }
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ErrorComunidad, listaModeracion, moderar } from "../../../../lib/maquinas/comunidad"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json(await listaModeracion(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)))
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as any
  try {
    res.json(await moderar(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION), b.tipo === "opinion" ? "opinion" : "pregunta", String(b.id || ""), b.ocultar !== false))
  } catch (e) {
    if (e instanceof ErrorComunidad) return res.status(e.status).json({ message: e.message })
    throw e
  }
}
