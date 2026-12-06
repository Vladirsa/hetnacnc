// Parte 2 de «Arma tu paquete» (lib/paquetes.ts): cada taller dice qué % de
// descuento acepta en cada producto que vende cuando entra en un paquete.
// Se guarda en el TALLER (seller.metadata.paquete_topes = { [product_id]: pct }),
// no en el producto: muchos productos los venden varios talleres con su propia
// oferta (impresión 3D bajo pedido), y el tope de uno no debe tocar al otro.
// 0 o sin tope: su producto cuenta para llegar al escalón pero no recibe descuento.
import { ESCALONES } from "./paquetes"

export const TOPE_MAXIMO = ESCALONES[ESCALONES.length - 1].pct
export const MAX_PRODUCTOS_TOPE = 500

export class ErrorTopes extends Error {}

/** Limpia lo que manda el panel: ids de producto válidos y % entero de 0 al máximo. Pura. */
export function normalizarTopes(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ErrorTopes("Formato inválido.")
  const out: Record<string, number> = {}
  for (const [id, pct] of Object.entries(v as Record<string, unknown>)) {
    if (!/^prod_[A-Za-z0-9]+$/.test(id)) continue
    const n = Math.round(Number(pct))
    if (!Number.isFinite(n) || n <= 0) continue
    out[id] = Math.min(TOPE_MAXIMO, n)
    if (Object.keys(out).length >= MAX_PRODUCTOS_TOPE) break
  }
  return out
}

/** Tope del taller para un producto (0 si no lo puso). Pura. */
export function topeDelTaller(metaTaller: Record<string, any> | null | undefined, productId: string | null | undefined): number {
  const t = metaTaller?.paquete_topes
  if (!productId || !t || typeof t !== "object") return 0
  const n = Math.round(Number(t[productId]))
  return Number.isFinite(n) && n > 0 ? Math.min(TOPE_MAXIMO, n) : 0
}
