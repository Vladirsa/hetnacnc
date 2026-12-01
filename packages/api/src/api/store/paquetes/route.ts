// GET /store/paquetes?cart_id=…  «Arma tu paquete» (lib/paquetes.ts)
// Reglas para enseñarlas con sus condiciones y, si viene el carrito, cómo va:
// cuántos productos cuentan, qué % lleva y cuántos le faltan para el siguiente.
// Sólo lee: no cambia precios (eso pasa al agregar o quitar, api/store/carts/paquetes.ts).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ESCALONES, PRECIO_MINIMO, paquetesActivos } from "../../../lib/paquetes"
import { reconciliarPaquete } from "../../../lib/paquetes-carrito"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const activo = paquetesActivos()
  const cartId = typeof req.query.cart_id === "string" ? req.query.cart_id : ""
  let estado: { contados: number; pct: number; siguiente: { faltan: number; pct: number } | null } | null = null
  if (activo && /^cart_[A-Za-z0-9]+$/.test(cartId)) {
    const r = await reconciliarPaquete(req.scope as any, cartId, { aplicar: false }).catch(() => null)
    if (r) estado = { contados: r.contados, pct: r.pct, siguiente: r.siguiente }
  }
  res.setHeader("Cache-Control", "no-store")
  res.json({ activo, escalones: ESCALONES, precio_minimo: PRECIO_MINIMO, estado })
}
