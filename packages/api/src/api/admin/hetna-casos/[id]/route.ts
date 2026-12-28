// POST   /admin/hetna-casos/:id   actualiza un trabajo real
// DELETE /admin/hetna-casos/:id   lo borra (con sus fotos, si las mandó el cliente)
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { actualizarCaso, borrarCaso } from "../../../../lib/casos-cliente"
import { leerCaso } from "../../../../lib/casos-reales"

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const r = leerCaso(req.body)
  if ("error" in r) return res.status(400).json({ message: r.error })
  const caso = await actualizarCaso(knex, String(req.params.id), r.datos, (req.body as any)?.portada)
  if (!caso) return res.status(404).json({ message: "No existe ese trabajo." })
  res.json({ caso })
}

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await borrarCaso(knex, String(req.params.id))
  res.json({ ok: true })
}
