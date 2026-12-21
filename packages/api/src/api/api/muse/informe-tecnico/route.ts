// GET /api/muse/informe-tecnico → estado del sitio y de sus herramientas para
// que Muse arme sus informes (con su token). Sólo cantidades y estados: ver lib/muse-informe.ts.
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { calcularCentroControl } from "../../../../lib/centro-control"
import { resumenUso } from "../../../../lib/herramienta-uso"
import { tableroEstrategia } from "../../../../lib/tablero-estrategia"
import { vigilarServicios } from "../../../../lib/vigilancia"
import { armarInforme, informeConCache } from "../../../../lib/muse-informe"
import { tokenMuseValido } from "../../../../lib/muse"

const DIA = 86_400_000

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!tokenMuseValido(req)) return res.status(401).json({ message: "No autorizado." })
  res.setHeader("Cache-Control", "private, no-store")
  try {
    const informe = await informeConCache(async () => {
      const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
      const logger = req.scope.resolve("logger")
      const ahora = Date.now()
      // Cada parte falla sola: el informe sale con lo que sí se pudo leer
      const [control, servicios, estrategia, uso7, uso30] = await Promise.all([
        calcularCentroControl(req.scope, { dias: 7 }).catch(() => null),
        vigilarServicios(req.scope).catch(() => []),
        tableroEstrategia(knex).catch(() => null),
        resumenUso(knex, new Date(ahora - 7 * DIA), logger).catch(() => []),
        resumenUso(knex, new Date(ahora - 30 * DIA), logger).catch(() => []),
      ])
      return armarInforme({ ventas: control?.ventas, avisos: control?.avisos, servicios, estrategia, uso7, uso30 })
    })
    res.json(informe)
  } catch (e) {
    req.scope.resolve("logger").warn(`[muse] informe: ${(e as Error).message}`)
    res.status(502).json({ message: "No se pudo armar el informe." })
  }
}
