// GET  /admin/hetna-gobierno            -> licitaciones guardadas + quién avisó interés
// POST /admin/hetna-gobierno { accion: "sincronizar" } -> jala ComprasMX ahora mismo
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { interesesDeGobierno, listarLicitacionesGobierno, sincronizarLicitacionesGobierno } from "../../../lib/licitaciones-gobierno"
import { sincronizarInternacionales } from "../../../lib/licitaciones-internacionales"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { estado } = req.query as { estado?: string }
  const [licitaciones, intereses] = await Promise.all([
    listarLicitacionesGobierno(knex, { estado: estado || "todas", limit: 300, pais: "todos" }),
    interesesDeGobierno(knex),
  ])
  res.json({ licitaciones, intereses })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  const b = (req.body || {}) as { accion?: string }
  if (b.accion !== "sincronizar") return res.status(400).json({ message: "Acción no válida." })
  const r = await sincronizarLicitacionesGobierno(knex, logger)
  const otros = await sincronizarInternacionales(knex, logger)
  res.status(r.ok ? 200 : 502).json({ ...r, otros_paises: otros })
}
