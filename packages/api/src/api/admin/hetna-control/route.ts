// Dashboard > Centro de control (lib/centro-control.ts)
//   GET /admin/hetna-control?dias=7|30|90 -> { ventas, avisos, conteo, bandeja }
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { resumenBandeja } from "../../../lib/bandeja"
import { calcularCentroControl } from "../../../lib/centro-control"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const n = Number((req.query as Record<string, string>)?.dias)
  const dias = [1, 7, 30, 90].includes(n) ? n : 30
  try {
    const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const [d, bandeja] = await Promise.all([calcularCentroControl(req.scope, { dias }), resumenBandeja(knex).catch(() => null)])
    res.json({ ...d, bandeja })
  } catch (e) {
    req.scope.resolve("logger").error(`[centro-control] ${(e as Error).message}`)
    res.status(500).json({ message: "No se pudo armar el centro de control." })
  }
}
