'use server';

import { HttpTypes } from '@medusajs/types';

import { sdk } from '../client';
import { getAuthHeaders, getCacheOptions } from './cookies';

export const listCartPaymentMethods = async (regionId: string) => {
  // Cada 5 minutos se vuelve a preguntar: si una forma de pago deja de estar
  // lista (p. ej. PayPal restringido), desaparece del checkout sin redesplegar
  const next = {
    ...(await getCacheOptions('payment_providers')),
    revalidate: 300
  };

  return (sdk.store.paymentProviders
    .query({
      region_id: regionId,
      fetchOptions: {
        headers: { ...(await getAuthHeaders()) },
        next
      }
    } as never) as unknown as Promise<HttpTypes.StorePaymentProviderListResponse>)
    .then(({ payment_providers }) =>
      payment_providers.sort((a, b) => {
        return a.id > b.id ? 1 : -1;
      })
    )
    .catch(() => {
      return null;
    });
};
