import { SellerDTO } from '@mercurjs/types';

import { sdk } from '../client';
import { handleDeRuta } from '../hetna/handle-ruta';

const SELLER_FIELDS =
  'id,name,handle,description,logo,banner,is_premium,metadata,created_at';
// Los talleres de prueba (metadata.prueba) no tienen página pública.
// Sin correo ni teléfono: la API pública ya no los da (api/store/proteger-vendedores.ts)

export const getSellerByHandle = async (
  ruta: string
): Promise<SellerDTO | null> => {
  const handle = handleDeRuta(ruta);
  return (
    sdk.store.sellers.query({
      handle,
      fields: SELLER_FIELDS,
      fetchOptions: { cache: 'no-cache' },
    } as never) as unknown as Promise<{ sellers: SellerDTO[] }>
  )
    .then(({ sellers }) => sellers.find((s) => s.handle === handle && s.metadata?.prueba !== true) ?? null)
    .catch(() => null);
};
