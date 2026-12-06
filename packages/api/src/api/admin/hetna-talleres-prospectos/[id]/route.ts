// POST /admin/hetna-talleres-prospectos/:id { estado: "contactado" | "registrado" | "descartado" | "nuevo" }
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { T_PROSPECTO } from "../route"

const ESTADOS = ["nuevo", "contactado", "registrado", "descartado"] as const

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const estado = String((req.body as any)?.estado || "")
  if (!(ESTADOS as readonly string[]).includes(estado)) {
    return res.status(400).json({ message: "Estado no válido." })
  }
  const n = await knex(T_PROSPECTO).where({ id: req.params.id }).update({ estado })
  if (!n) return res.status(404).json({ message: "No encontramos ese registro." })
  res.json({ ok: true })
}
