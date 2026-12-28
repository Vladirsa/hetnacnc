// GET /store/hetna-social/comunidad -> { grupo, canal } (ligas públicas de WhatsApp; "" si no hay)
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { leerComunidad } from "../../../../lib/whatsapp-comunidad"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const { grupo, canal } = await leerComunidad(req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION))
  res.json({ grupo, canal })
}
