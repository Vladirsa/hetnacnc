import { TS } from "@/i18n/TS"
import { OfferCard } from "@/components/organisms/OfferCard/OfferCard"
import { ProductsPagination } from "@/components/organisms/ProductsPagination/ProductsPagination"
import ProductListingNoResultsView from "@/components/molecules/ProductListingNoResultsView/ProductListingNoResultsView"
import { PRODUCT_LIMIT } from "@/const"
import { listOffers } from "@/lib/data/offers"
import { getOfferAmount, type StoreOffer } from "@/lib/helpers/buybox"

function porProducto(offers: StoreOffer[]) {
  const grupos = new Map<string, StoreOffer[]>()
  const orden: string[] = []
  offers.forEach((o, i) => {
    const id = String((o as any).product?.id ?? (o as any).product_id ?? `_${i}`)
    if (!grupos.has(id)) { grupos.set(id, []); orden.push(id) }
    grupos.get(id)!.push(o)
  })
  return orden.map((id) => {
    const lista = grupos.get(id)!
    const montos = lista.map((o) => getOfferAmount(o)).filter((m): m is number => typeof m === "number")
    const min = montos.length ? Math.min(...montos) : null
    const offer = (min === null ? lista[0] : lista.find((o) => getOfferAmount(o) === min)) || lista[0]
    return { offer, desde: new Set(montos).size > 1 }
  })
}

export const SellerOffersListing = async ({
  seller_id,
  locale,
  page = 1,
}: {
  seller_id: string
  locale: string
  page?: number
}) => {
  const currentPage = Math.max(page, 1)
  const offset = (currentPage - 1) * PRODUCT_LIMIT

  const { offers, count } = await listOffers({
    sellerId: seller_id,
    countryCode: locale,
    limit: PRODUCT_LIMIT,
    offset,
  })

  const pages = Math.ceil(count / PRODUCT_LIMIT) || 1

  return (
    <div className="py-4" data-testid="seller-offers-listing">
      <div className="my-4 label-md"><TS>{`${count} ${count === 1 ? "producto" : "productos"}`}</TS></div>
      {offers.length === 0 ? (
        <ProductListingNoResultsView />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="seller-offers-list">
            {/* Ronda 18 (Sofía): un producto con varias variantes salía una vez por
                oferta. Una tarjeta por producto. Ronda 19 (Sofía): la tarjeta
                enseñaba la primera ($850) y la ficha abría en la más barata
                ($450): ahora va la más barata con «Desde» si hay varios precios. */}
            {porProducto(offers as StoreOffer[]).map(({ offer, desde }) => (
              <OfferCard key={offer.id} offer={offer} locale={locale} desde={desde} />
            ))}
          </div>
          <ProductsPagination pages={pages} />
        </>
      )}
    </div>
  )
}
