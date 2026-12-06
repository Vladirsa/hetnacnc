// GET /store/paquetes?cart_id=…  «Arma tu paquete» (lib/paquetes.ts)
// Reglas para enseñarlas con sus condiciones y, si viene el carrito, cómo va:
// cuántos productos cuentan, qué % lleva y cuántos le faltan para el siguiente.
// Sólo lee: no cambia precios (eso pasa al agregar o quitar, api/store/carts/paquetes.ts).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { ESCALONES, PRECIO_MINIMO, modoPaquetes } from "../../../lib/paquetes"
import { reconciliarPaquete } from "../../../lib/paquetes-carrito"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const modo = modoPaquetes()
  const cartId = typeof req.query.cart_id === "string" ? req.query.cart_id : ""
  // Con PAQUETES=casa sólo se enseña a las cuentas de la casa (según el carrito)
  let activo = modo === "on"
  let estado: { contados: number; pct: number; siguiente: { faltan: number; pct: number } | null; productos: string[] } | null = null
  if (modo !== "off" && /^cart_[A-Za-z0-9]+$/.test(cartId)) {
    const r = await reconciliarPaquete(req.scope as any, cartId, { aplicar: false }).catch(() => null)
    if (r) {
      activo = r.activo
      if (r.activo) estado = { contados: r.contados, pct: r.pct, siguiente: r.siguiente, productos: r.productos }
    }
  }
  res.setHeader("Cache-Control", "no-store")
  const talleres = ["on", "1", "true", "si"].includes(String(process.env.PAQUETES_TALLERES || "").toLowerCase())
  res.json({ activo, talleres, escalones: ESCALONES, precio_minimo: PRECIO_MINIMO, estado })
}
