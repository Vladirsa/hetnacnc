import { TS } from "@/i18n/TS"
import { OfferCard } from "@/components/organisms/OfferCard/OfferCard"
import { ProductsPagination } from "@/components/organisms/ProductsPagination/ProductsPagination"
import ProductListingNoResultsView from "@/components/molecules/ProductListingNoResultsView/ProductListingNoResultsView"
import { PRODUCT_LIMIT } from "@/const"
import { listOffers } from "@/lib/data/offers"
import type { StoreOffer } from "@/lib/helpers/buybox"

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
                oferta (programas CAM 3, 4 y 5 ejes repetidos). Una tarjeta por producto. */}
            {(offers as StoreOffer[]).filter((o, i, todas) => {
              const id = (o as any).product?.id ?? (o as any).product_id
              return !id || todas.findIndex((x) => ((x as any).product?.id ?? (x as any).product_id) === id) === i
            }).map((offer) => (
              <OfferCard key={offer.id} offer={offer} locale={locale} />
            ))}
          </div>
          <ProductsPagination pages={pages} />
        </>
      )}
    </div>
  )
}
