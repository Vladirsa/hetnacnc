// Dashboard > Casos (lib/bandeja.ts)
//   GET  /admin/hetna-bandeja?ver=abiertos|resueltos
//   POST /admin/hetna-bandeja { titulo, detalle?, contacto_* }  abre uno a mano
import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"

import { DatosCaso, listarCasos, registrarCaso } from "../../../lib/bandeja"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  res.json({ casos: await listarCasos(knex, (req.query as any)?.ver === "resueltos" ? "resueltos" : "abiertos") })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const b = (req.body || {}) as Record<string, string>
  if (!String(b.titulo || "").trim()) return res.status(400).json({ message: "Escribe de qué se trata." })
  const d: DatosCaso = {
    origen: "otro",
    clave: `manual:${randomUUID()}`,
    titulo: b.titulo,
    detalle: b.detalle,
    contacto_nombre: b.contacto_nombre,
    contacto_email: b.contacto_email,
    contacto_tel: b.contacto_tel,
  }
  res.json(await registrarCaso(knex, d))
}
