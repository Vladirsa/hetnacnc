// GET /store/herrajes-diseno  Fase C1: las ofertas que su taller marcó con una
// ficha de herraje (lib/ficha-herraje.ts), para que «Compra los herrajes en
// HETNA» del diseñador de muebles las prefiera sobre lo que diga el título.
// Sólo ids, tipo, medida y piezas: el precio y la existencia la tienda los lee
// de la oferta como siempre. Se guarda 5 minutos en memoria.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { fichasPublicasGuardadas } from "../../../lib/ficha-herraje-oferta"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const fichas = await fichasPublicasGuardadas(req.scope)
    res.setHeader("Cache-Control", "public, max-age=60")
    res.json({ fichas })
  } catch {
    res.status(503).json({ message: "No se pudieron leer las fichas." })
  }
}
