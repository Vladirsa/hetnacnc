// «Compra el juego completo» en la ficha (pedido de Vlado, 30 nov 2026): el
// producto y hasta 2 que le van (primero del mismo taller, luego similares), con
// el total y un botón que agrega todo al carrito. Sin descuento inventado: el
// total es la suma de los precios reales (si el taller tiene un pack, el carrito
// lo aplica solo). Sólo productos que se pueden comprar ya (oferta con precio y
// existencias); si no hay al menos uno que acompañe, no se dibuja.
import { TS } from "@/i18n/TS"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { convertToLocale } from "@/lib/helpers/money"

import { listOffers } from "@/lib/data/offers"
import { umbralesDeEnvioGratis } from "@/lib/envios/envio-gratis"
import { getBuyboxWinner, getOfferAmount, getOfferStock, rankOffers, type StoreOffer } from "@/lib/helpers/buybox"
import { BotonCompraJunto } from "./BotonCompraJunto"

type Pieza = { id: string; titulo: string; handle: string; foto: string | null; ofertaId: string; precio: number }

export default async function CompraJunto({
  product,
  ofertaId,
  precio,
  candidatos,
  locale,
  vendedorId,
}: {
  product: HttpTypes.StoreProduct
  ofertaId?: string | null
  precio?: number | null
  vendedorId?: string | null
  candidatos: HttpTypes.StoreProduct[]
  locale: string
}) {
  if (!ofertaId || !(typeof precio === "number" && precio > 0)) return null
  // Las ofertas de cada candidato se piden directo (la lista general sólo trae 100)
  const vistos = new Set<string>([product.id])
  const posibles = candidatos.filter((c) => {
    const meta = (c.metadata || {}) as Record<string, unknown>
    if (vistos.has(c.id) || meta.personalizable) return false
    vistos.add(c.id)
    return true
  }).slice(0, 6)
  const conOferta = await Promise.all(
    posibles.map(async (c) => {
      try {
        const { offers } = await listOffers({ productId: c.id, countryCode: locale })
        const o = getBuyboxWinner(rankOffers(offers as StoreOffer[]))
        if (!o) return null
        // Se puede comprar si hay existencias, o si se fabrica sobre pedido (sin inventario o con pedido pendiente)
        const sinInventario = (o as { manage_inventory?: boolean | null; allow_backorder?: boolean | null }).manage_inventory === false || !!(o as { allow_backorder?: boolean | null }).allow_backorder
        if (!o || (!sinInventario && getOfferStock(o) <= 0)) return null
        const precio = getOfferAmount(o)
        const vendedor = (o as { seller?: { id?: string } }).seller?.id || null
        return typeof precio === "number" && precio > 0 ? { c, ofertaId: o.id, precio, vendedor } : null
      } catch {
        return null
      }
    })
  )
  const validos = conOferta.filter((x): x is NonNullable<typeof x> => !!x)
  // Primero los del mismo taller: llegan juntos en un solo envío
  validos.sort((a, b) => Number(b.vendedor === vendedorId) - Number(a.vendedor === vendedorId))
  const elegidos = validos.slice(0, 2)
  const mismoTaller = !!vendedorId && elegidos.length > 0 && elegidos.every((x) => x.vendedor === vendedorId)
  const extras: Pieza[] = elegidos
    .map(({ c, ofertaId: oid, precio: p }) => ({ id: c.id, titulo: c.title || "", handle: c.handle || "", foto: c.thumbnail || null, ofertaId: oid, precio: p }))
  if (!extras.length) return null
  const piezas: Pieza[] = [{ id: product.id, titulo: product.title || "", handle: product.handle || "", foto: product.thumbnail || null, ofertaId, precio }, ...extras]
  const total = piezas.reduce((s, p) => s + p.precio, 0)
  // ¿Con el juego completo llega al envío gratis del taller? (sólo si todo es del mismo taller)
  const umbral = mismoTaller && vendedorId ? (await umbralesDeEnvioGratis([vendedorId]).catch(() => ({}) as Record<string, { gratis_desde: number }>))[vendedorId]?.gratis_desde ?? null : null
  const llegaGratis = typeof umbral === "number" && umbral > 0 && total >= umbral && precio < umbral
  const dinero = (n: number) => convertToLocale({ amount: n, currency_code: "mxn", maximumFractionDigits: 0 })
  return (
    <section className="mt-5 overflow-hidden rounded-[16px] border border-[#F0D9C4] bg-white" aria-label="Compra el juego completo">
      <div className="bg-gradient-to-r from-[#C2560A] to-[#E07A2C] px-4 py-3 text-white">
        <h2 className="m-0 text-[17px] font-bold">🧰 <TS>Compra el juego completo</TS></h2>
        <p className="m-0 mt-0.5 text-[13px] text-white/90">
          {llegaGratis ? (
            <TS>Con el juego completo llegas al envío gratis de este taller.</TS>
          ) : mismoTaller ? (
            <TS>Son del mismo taller: llegan juntos en un solo envío.</TS>
          ) : (
            <TS>Lo que suele ir con este producto. Agrégalos todos de una vez.</TS>
          )}
        </p>
      </div>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          {piezas.map((p, i) => (
            <div key={p.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-[20px] font-bold text-[#B34D07]">+</span>}
              <LocalizedClientLink href={`/products/${p.handle}`} className="flex w-[132px] flex-col overflow-hidden rounded-[12px] border border-[#E7E4DC] no-underline hover:border-[#C2560A]">
                <div className="h-[92px] bg-[#F4F1EA]">
                  {p.foto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.foto} alt="" width={132} height={92} loading="lazy" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="p-2">
                  <span className="line-clamp-2 text-[12px] font-semibold leading-snug text-[#142033]">{i === 0 ? <TS>Este producto</TS> : p.titulo}</span>
                  <span className="text-[13px] font-bold text-[#142033]">{dinero(p.precio)}</span>
                </div>
              </LocalizedClientLink>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#FFF6EE] px-3 py-2.5">
          <span className="text-[14.5px] text-[#40403A]">
            <TS>Total de los</TS> {piezas.length}: <b className="text-[19px] text-[#142033]">{dinero(total)}</b>
          </span>
          <BotonCompraJunto ofertas={piezas.map((p) => p.ofertaId)} total={piezas.length} locale={locale} />
        </div>
      </div>
    </section>
  )
}
