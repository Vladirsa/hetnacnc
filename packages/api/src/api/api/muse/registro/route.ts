// Registro de lo que Muse publicó (con su token).
//   POST /api/muse/registro { id, destino, red, estado?: publicado|omitido|bloqueado, url?, nota? }
//   GET  /api/muse/registro?dias=7 → resumen para el informe del lunes (sin texto de las publicaciones)
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { asegurarMuse, T_MUSE, tokenMuseValido, validarRegistro } from "../../../../lib/muse"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenMuseValido(req)) return res.status(401).json({ message: "No autorizado." })
  const v = validarRegistro(req.body)
  if (!v.ok) return res.status(400).json({ message: v.error })
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  await asegurarMuse(knex)
  await knex(T_MUSE).insert(v.datos)
  res.status(201).json({ ok: true })
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenMuseValido(req)) return res.status(401).json({ message: "No autorizado." })
  res.setHeader("Cache-Control", "private, no-store")
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const dias = Math.max(1, Math.min(90, Number(req.query.dias) || 7))
  await asegurarMuse(knex)
  const desde = knex.raw(`now() - (? || ' days')::interval`, [String(dias)])
  const porRed = await knex(T_MUSE).where("created_at", ">=", desde).groupBy("red", "estado").select("red", "estado").count("* as total")
  const porGrupo = await knex(T_MUSE).where("created_at", ">=", desde).groupBy("destino", "estado").select("destino", "estado").count("* as total").orderBy("total", "desc").limit(50)
  res.json({ dias, por_red: porRed, por_destino: porGrupo })
}
