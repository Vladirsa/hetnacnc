// Precios firmes al instante para el cliente (lib/precio-firme.ts).
// POST /store/precio-firme { servicio: laser|router|plasma|impresion3d, medidas, cantidad, estado_mx }
// Las medidas son las que ya lee el navegador del archivo (lib/cotizador/archivo-cad).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { esServicioPF, leerMedidasPF, preciosFirmes, HORAS_CONFIRMAR } from "../../../lib/precio-firme"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const b = (req.body || {}) as Record<string, any>
  if (!esServicioPF(b.servicio)) return res.status(400).json({ message: "Elige corte láser, router, plasma o impresión 3D." })
  const medidas = leerMedidasPF(b.medidas)
  if (!medidas.largo || !medidas.ancho) return res.json({ ofertas: [], motivo: "Sube tu archivo para calcular las medidas." })
  const knex = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const logger = req.scope.resolve("logger") as any
  const ofertas = await preciosFirmes(
    knex,
    { servicio: b.servicio, medidas, cantidad: Number(b.cantidad) || 1, estado_mx: String(b.estado_mx || "").slice(0, 40) || null },
    logger
  ).catch((e) => {
    logger.warn(`[precio-firme] ${(e as Error).message}`)
    return []
  })
  res.json({ ofertas, horas_confirmar: HORAS_CONFIRMAR })
}
