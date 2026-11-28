import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { crearPreferenciaCafe, donativoDisponible, montoCafeValido, puedeCrearDonativo } from "../../../lib/donativo-cafe"
import { ipCliente } from "../../../lib/ip-cliente"

/**
 * POST /store/hetna-donativo { monto }
 *
 * "Invítanos un café" (lib/donativo-cafe.ts). monto ∈ 20, 50, 100 o 200 MXN;
 * cualquier otro, 400. Devuelve { url } de Mercado Pago Checkout Pro.
 * Como toda ruta /store, pide la llave publicable de la tienda.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const monto = montoCafeValido(((req.body || {}) as { monto?: unknown }).monto)
  if (!monto) {
    res.status(400).json({ message: "El monto del donativo debe ser 20, 50, 100 o 200 pesos." })
    return
  }
  if (!donativoDisponible()) {
    res.status(503).json({ message: "Los donativos no están disponibles por ahora." })
    return
  }
  if (!puedeCrearDonativo(ipCliente(req as any))) {
    res.status(429).json({ message: "Demasiados intentos. Prueba de nuevo en un rato." })
    return
  }
  try {
    const { url } = await crearPreferenciaCafe(monto)
    res.json({ url })
  } catch (e) {
    req.scope.resolve("logger").error(`[donativo] ${(e as Error).message}`)
    res.status(502).json({ message: "No pudimos abrir Mercado Pago. Intenta de nuevo." })
  }
}
