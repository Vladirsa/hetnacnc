'use server';

import { OfferDTO } from '@mercurjs/types';

import { sdk } from '../client';
import { getAuthHeaders } from './cookies';
import { CACHE_TAGS, getGlobalCacheOptions, getScopedCacheOptions } from './cache-tags';
import { getRegion } from './regions';
import { productoEn } from '@/i18n/datos';
import { idiomaServidor } from '@/i18n/servidor';

// All fields are `+`-prefixed so they MERGE with the route defaults instead of
// replacing them. The defaults carry `product_variant.price_set.id` and the
// `inventory_item_link.*.location_levels` fields that the computed
// `calculated_price` / `inventory_quantity` depend on — dropping them (via an
// unprefixed field) silently yields null prices and zero stock.
const OFFER_FIELDS =
  '+seller.logo,+seller.banner,+seller.is_premium,+seller.metadata,' +
  '+metadata,+calculated_price,+inventory_quantity,' +
  '+product.id,+product.title,+product.handle,+product.thumbnail,+product.metadata';

// Nombre del producto en inglés (product.metadata.en_title) si la página está en inglés.
const enIngles = async () => {
  try {
    return (await idiomaServidor()) === 'en';
  } catch {
    return false;
  }
};
const ofertaEn = (o: OfferDTO): OfferDTO => {
  const p = (o as { product?: unknown }).product;
  return p ? ({ ...o, product: productoEn(p as never) } as OfferDTO) : o;
};

export const listOffers = async ({
  productId,
  sellerId,
  countryCode,
  regionId,
  limit,
  offset,
}: {
  productId?: string;
  sellerId?: string;
  countryCode?: string;
  regionId?: string;
  limit?: number;
  offset?: number;
}): Promise<{ offers: OfferDTO[]; count: number }> => {
  const region = regionId
    ? { id: regionId }
    : countryCode
      ? await getRegion(countryCode)
      : null;

  const next = productId
    ? getScopedCacheOptions(CACHE_TAGS.productOffers(productId))
    : getGlobalCacheOptions(CACHE_TAGS.offers);

  return (
    sdk.store.offers.query({
      product_id: productId,
      seller_id: sellerId,
      region_id: region?.id,
      country_code: countryCode,
      limit,
      offset,
      fields: OFFER_FIELDS,
      fetchOptions: {
        headers: { ...(await getAuthHeaders()) },
        cache: 'force-cache',
        next,
      },
    } as never) as unknown as Promise<{ offers: OfferDTO[]; count: number }>
  )
    .then(async ({ offers, count }) => ({ offers: (await enIngles()) ? offers.map(ofertaEn) : offers, count }))
    .catch(() => ({ offers: [], count: 0 }));
};

export const retrieveOffer = async (
  id: string,
  { countryCode, regionId }: { countryCode?: string; regionId?: string } = {}
): Promise<OfferDTO | null> => {
  const region = regionId
    ? { id: regionId }
    : countryCode
      ? await getRegion(countryCode)
      : null;

  return (
    sdk.store.offers.$id.query({
      $id: id,
      region_id: region?.id,
      country_code: countryCode,
      fields: OFFER_FIELDS,
      fetchOptions: {
        headers: { ...(await getAuthHeaders()) },
        cache: 'force-cache',
        next: getScopedCacheOptions(CACHE_TAGS.offer(id)),
      },
    } as never) as unknown as Promise<{ offer: OfferDTO }>
  )
    .then(async ({ offer }) => (offer && (await enIngles()) ? ofertaEn(offer) : offer))
    .catch(() => null);
};
