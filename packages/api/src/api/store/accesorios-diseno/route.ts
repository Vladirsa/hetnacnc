// GET /store/accesorios-diseno  los productos de proveedores con ficha de accesorio
// (lib/ficha-accesorio.ts) para la biblioteca de accesorios del diseñador de muebles.
// Sólo la ficha y datos públicos del producto: el precio y la existencia la tienda
// los lee de la oferta como siempre. Se guarda 5 minutos en memoria.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { fichasAccesorioGuardadas } from "../../../lib/ficha-accesorio-oferta"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    const fichas = await fichasAccesorioGuardadas(req.scope)
    res.setHeader("Cache-Control", "public, max-age=60")
    res.json({ fichas })
  } catch {
    res.status(503).json({ message: "No se pudieron leer las fichas." })
  }
}
