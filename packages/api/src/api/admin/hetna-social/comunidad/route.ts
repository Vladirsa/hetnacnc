// GET  /admin/hetna-social/comunidad -> { activo, grupo, canal, telegram }
// POST /admin/hetna-social/comunidad { activo?, grupo?, canal? } | { accion: "mandar" } (los pendientes, por Telegram)
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { leerTg, mandarPrivado } from "../../../../lib/social-telegram"
import { type Comunidad, guardarComunidad, leerComunidad, mandarMensajes } from "../../../../lib/whatsapp-comunidad"

const ver = async (knex: any, c: Comunidad) => ({ activo: c.activo, grupo: c.grupo, canal: c.canal, telegram: !!(await leerTg(knex)).chat_id })

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  res.json(await ver(knex, await leerComunidad(knex)))
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const b: any = req.body || {}
  try {
    if (b.accion === "mandar") return res.json(await mandarMensajes(knex, (texto) => mandarPrivado(knex, { texto }), { dia: 0, todo: true }))
    res.json(await ver(knex, await guardarComunidad(knex, b)))
  } catch (e) {
    if ((e as any)?.status === 400) return res.status(400).json({ message: (e as Error).message })
    throw e
  }
}
