"use server"

// «Arma tu paquete» (packages/api/src/lib/paquetes.ts): reglas y avance del
// carrito desde /store/paquetes, y agregar varios productos de una vez.
// El precio con descuento lo calcula y lo pone el servidor; aquí sólo se lee.
import { addToCart } from "@/lib/data/cart"
import { getCartId } from "@/lib/data/cookies"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type ReglasPaquete = {
  activo: boolean
  /** Parte 2: los productos de talleres con tope también entran */
  talleres?: boolean
  escalones: { min: number; pct: number }[]
  precio_minimo: number
  estado: { contados: number; pct: number; siguiente: { faltan: number; pct: number } | null; productos?: string[] } | null
}

export async function reglasPaquete(conCarrito = false): Promise<ReglasPaquete | null> {
  try {
    const cartId = conCarrito ? await getCartId() : undefined
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/paquetes${cartId ? `?cart_id=${encodeURIComponent(cartId)}` : ""}`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      cache: "no-store",
    })
    if (!res.ok) return null
    return (await res.json()) as ReglasPaquete
  } catch {
    return null
  }
}

/** Agrega al carrito los productos escogidos (uno de cada uno). */
export async function agregarPaquete(ofertas: string[], countryCode: string): Promise<{ ok: boolean; agregados: number }> {
  const unicas = [...new Set((ofertas || []).filter((o) => typeof o === "string" && o.startsWith("offer_")))].slice(0, 24)
  let agregados = 0
  for (const offerId of unicas) {
    try {
      await addToCart({ offerId, quantity: 1, countryCode })
      agregados++
    } catch {
      // Uno sin existencia no frena a los demás
    }
  }
  return { ok: agregados > 0, agregados }
}
