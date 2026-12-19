"use server"

// Accesorios de proveedores para la biblioteca del diseñador (refri, mesa, silla…):
// los productos que su proveedor marcó con ficha de accesorio (GET /store/accesorios-diseno)
// y que se pueden comprar hoy, con el precio de su oferta.
import { listOffers } from "@/lib/data/offers"
import { getOfferAmount, getOfferStock, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"
import { leerAccesorioProveedor, type AccesorioProveedor } from "@/lib/generador/accesorios"

const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const MAX_PRODUCTOS = 30

/** Una oferta se muestra si tiene precio y existencia (o se vende sobre pedido). */
const sePuedeComprar = (o: StoreOffer) => {
  const precio = getOfferAmount(o)
  if (!(typeof precio === "number" && precio > 0)) return false
  const x = o as { manage_inventory?: boolean | null; allow_backorder?: boolean | null }
  return x.manage_inventory === false || !!x.allow_backorder || getOfferStock(o) > 0
}

export async function accesoriosDeProveedores(countryCode: string): Promise<AccesorioProveedor[]> {
  const pais = typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode) ? countryCode.toLowerCase() : "mx"
  let crudas: unknown[] = []
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/accesorios-diseno`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 120 },
    })
    if (!r.ok) return []
    const j = (await r.json()) as { fichas?: unknown[] }
    crudas = Array.isArray(j.fichas) ? j.fichas : []
  } catch {
    return []
  }
  const fichas = crudas.map((c) => leerAccesorioProveedor(c)).filter((f): f is Omit<AccesorioProveedor, "precio"> => !!f)
  const productos = [...new Set(fichas.map((f) => f.productoId))].slice(0, MAX_PRODUCTOS)
  const ofertas = new Map<string, StoreOffer>()
  await Promise.all(
    productos.map(async (productId) => {
      try {
        const { offers } = await listOffers({ productId, countryCode: pais })
        for (const o of rankOffers(offers as StoreOffer[]).filter(sePuedeComprar)) ofertas.set(o.id, o)
      } catch {
        /* ese producto no se muestra */
      }
    }),
  )
  return fichas.flatMap((f) => {
    const o = ofertas.get(f.ofertaId)
    return o ? [{ ...f, precio: getOfferAmount(o) as number }] : []
  })
}
