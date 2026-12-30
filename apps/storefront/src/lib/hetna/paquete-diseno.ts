// El paquete que trae un diseño, o los diseños sueltos de un paquete (API:
// /store/hetna-paquete-diseno). Nunca falla: sin datos, la ficha sale como siempre.
import { listOffers } from "@/lib/data/offers"
import { listProducts } from "@/lib/data/products"
import { getBuyboxWinner, getOfferAmount, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

export type Paquete = { handle: string; titulo: string; imagen: string | null; piezas: number; precio: number; moneda: string }
export type PaqueteDiseno = { paquete: Paquete | null; sueltos: { id: string }[] }

export async function paqueteDiseno(productId: string, locale: string): Promise<PaqueteDiseno> {
  const vacio: PaqueteDiseno = { paquete: null, sueltos: [] }
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-paquete-diseno?product_id=${encodeURIComponent(productId)}`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    })
    if (!r.ok) return vacio
    const d = await r.json()
    if (d?.paquete?.handle) {
      const { offers } = await listOffers({ productId: d.paquete.id, countryCode: locale })
      const o = getBuyboxWinner(rankOffers(offers as StoreOffer[]))
      const precio = o ? getOfferAmount(o) : null
      // Sin precio no se puede comprar: no se anuncia
      if (!o || !precio) return vacio
      return { ...vacio, paquete: { ...d.paquete, precio, moneda: o.calculated_price?.currency_code || "mxn" } }
    }
    if (!d?.sueltos?.length) return vacio
    const { response } = await listProducts({ countryCode: locale, queryParams: { handle: d.sueltos, limit: 24 } as never })
    return { ...vacio, sueltos: response.products }
  } catch {
    return vacio
  }
}
