import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { cobrarVentaMp } from "../../../lib/venta-mostrador-mp"
import { responder, tokenDe } from "../cotizador-suscripcion/respuesta"

// POST https://hetnacnc.com/api/cotizador-venta-mp  (sesión de Supabase)
// { venta_id } -> { url, total, comision_hetna, comision_pct }: liga de Mercado
// Pago (para el QR) de una venta de mostrador "por cobrar" del punto de venta.
export const POST = (req: MedusaRequest, res: MedusaResponse) =>
  responder(req, res, () => cobrarVentaMp(tokenDe(req), (req.body || {}) as Record<string, any>))
