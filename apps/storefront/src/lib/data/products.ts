'use server';

import { HttpTypes } from '@medusajs/types';

import { filtrarYOrdenar, type FiltroLicencia } from '@/lib/helpers/filtrar-listado';
import { SortOptions } from '@/types/product';

import { sdk } from '../client';
import { getAuthHeaders } from './cookies';
import { CACHE_TAGS, getGlobalCacheOptions, getScopedCacheOptions } from './cache-tags';
import { getRegion, retrieveRegion } from './regions';
import { localizarProducto, localizarProductos } from '@/i18n/datos';

const PRODUCT_LIST_FIELDS =
  '*variants.calculated_price,+variants.inventory_quantity,*variants.options,*attribute_values,*attribute_values.attribute';

export type SearchFacetBucket = { value: string; count: number };

/**
 * Storefront filter facets. `attributes` is keyed by the global product
 * attribute handle (e.g. `size`, `color`, `condition`); each entry is the list
 * of selectable values. Backed by `GET /store/product-attributes`.
 */
export type SearchFacets = {
  attributes: Record<string, SearchFacetBucket[]>;
  /** Nombre visible de cada atributo (handle -> name), p. ej. tipo-de-control -> "Tipo de control". */
  nombres?: Record<string, string>;
};

type StoreProductAttribute = {
  handle: string;
  name: string;
  is_variant_axis: boolean;
  values?: { name: string; rank?: number }[];
};

export const getSearchFacets = async (): Promise<SearchFacets> => {
  const { product_attributes } = await (
    sdk.store.productAttributes.query({
      is_filterable: true,
      limit: 100,
      fields: 'handle,name,is_variant_axis,values.name,values.rank',
      fetchOptions: { next: { revalidate: 300 } },
    } as never) as unknown as Promise<{
      product_attributes: StoreProductAttribute[];
    }>
  ).catch(() => ({ product_attributes: [] as StoreProductAttribute[] }));

  const attributes: Record<string, SearchFacetBucket[]> = {};
  const nombres: Record<string, string> = {};
  for (const attribute of product_attributes) {
    if (attribute.name) nombres[attribute.handle] = attribute.name;
    attributes[attribute.handle] = (attribute.values ?? [])
      .slice()
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      .map((value) => ({
        value: value.name,
        count: 1,
      }));
  }

  return { attributes, nombres };
};

// Última respuesta buena de cada ficha de producto (consultas por handle). Si
// el API no contesta (un despliegue lo reinicia ~10 s) se sirve esta copia en
// vez de una lista vacía, que la ficha convertía en 404. Se acota para que no
// crezca sin límite con handles inventados.
const ULTIMAS_FICHAS_MAX = 500;
const ultimasFichas = new Map<
  string,
  { products: HttpTypes.StoreProduct[]; count: number }
>();

/**
 * Products in Mercur are master products from a single shared catalog — they are
 * not owned by a seller. Seller-scoped listings and per-seller price/inventory
 * come from offers, not from a product→seller relation; use `lib/data/offers.ts`.
 */
export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
  category_id,
  collection_id,
}: {
  pageParam?: number;
  queryParams?: HttpTypes.FindParams &
    HttpTypes.StoreProductParams & { handle?: string[] };
  category_id?: string | string[];
  collection_id?: string;
  countryCode?: string;
  regionId?: string;
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number };
  nextPage: number | null;
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams;
  /** true si el API no contestó (no es lo mismo que "no hay productos"). */
  fallo?: boolean;
}> => {
  if (!countryCode && !regionId) {
    throw new Error('Country code or region ID is required');
  }

  const limit = queryParams?.limit || 12;
  const _pageParam = Math.max(pageParam, 1);
  const offset = (_pageParam - 1) * limit;

  const region = countryCode
    ? await getRegion(countryCode)
    : await retrieveRegion(regionId!);

  if (!region) {
    return { response: { products: [], count: 0 }, nextPage: null, fallo: true };
  }

  const auth = await getAuthHeaders();
  // Sólo visitantes sin sesión: la respuesta de un cliente con sesión puede
  // traer precios suyos y no debe servírsele a nadie más.
  const llaveFicha =
    queryParams?.handle?.length && !('authorization' in auth)
      ? JSON.stringify([region.id, queryParams, category_id, collection_id, offset])
      : null;

  const resultado = await (
    sdk.store.products.query({
      category_id,
      collection_id,
      limit,
      offset,
      region_id: region.id,
      fields: PRODUCT_LIST_FIELDS,
      ...queryParams,
      fetchOptions: {
        headers: { ...auth },
        cache: 'force-cache',
        // Una sola ficha (por handle): caché propio; listados: el global
        next:
          queryParams?.handle?.length === 1 && !category_id && !collection_id
            ? getScopedCacheOptions(CACHE_TAGS.product(String(queryParams.handle[0])))
            : getGlobalCacheOptions(CACHE_TAGS.products),
      },
    } as never) as unknown as Promise<{ products: HttpTypes.StoreProduct[]; count: number }>
  )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null;

      // El API contestó que ya no existe (borrado o suspendido): se olvida la copia.
      if (llaveFicha && !products?.length) ultimasFichas.delete(llaveFicha);
      if (llaveFicha && products?.length) {
        if (ultimasFichas.size >= ULTIMAS_FICHAS_MAX && !ultimasFichas.has(llaveFicha)) {
          ultimasFichas.delete(ultimasFichas.keys().next().value as string);
        }
        ultimasFichas.set(llaveFicha, { products, count });
      }

      return {
        response: { products, count },
        nextPage,
        queryParams,
      };
    })
    .catch(() => {
      const copia = llaveFicha ? ultimasFichas.get(llaveFicha) : undefined;
      if (copia) return { response: copia, nextPage: null, queryParams };
      return {
        response: { products: [], count: 0 },
        nextPage: null,
        queryParams,
        fallo: true,
      };
    });
  // Texto en inglés (product.metadata.en_*) sólo si la página está en inglés.
  return {
    ...resultado,
    response: { ...resultado.response, products: await localizarProductos(resultado.response.products) },
  };
};

// Lo que necesita una tarjeta del catálogo y los filtros de precio, existencia y
// licencia: precio, existencias y los campos por omisión (título, foto, handle,
// metadata, etiquetas, tipo). Sin atributos ni opciones de variante, que eran
// la mayor parte de la respuesta y la tarjeta no usa.
const CAMPOS_TARJETA = '*variants.calculated_price,+variants.inventory_quantity';
// Tope del listado del servidor (igual que searchProducts): de 100 en 100.
const TOPE_LISTADO = 300;

/**
 * Todos los productos con precio de una categoría o colección (hasta 300, los
 * más nuevos primero), con los campos de tarjeta. ProductListing los filtra,
 * ordena y pagina (la API no filtra por precio ni existencia).
 */
export const listarProductosDeListado = async ({
  countryCode,
  category_id,
  collection_id,
}: {
  countryCode: string;
  category_id?: string | string[];
  collection_id?: string;
}): Promise<HttpTypes.StoreProduct[]> => {
  const todos: HttpTypes.StoreProduct[] = [];
  for (let pagina = 1; todos.length < TOPE_LISTADO; pagina++) {
    const { response } = await listProducts({
      pageParam: pagina,
      queryParams: { limit: 100, order: '-created_at', fields: CAMPOS_TARJETA } as never,
      category_id,
      collection_id,
      countryCode,
    });
    todos.push(...response.products);
    if (response.products.length < 100 || todos.length >= response.count) break;
  }
  return todos.filter(prod =>
    prod.variants?.some(variant => variant.calculated_price !== null)
  );
};

export const getProductByHandle = async (handle: string, regionId: string) => {
  const next = getScopedCacheOptions(CACHE_TAGS.product(handle));

  return (
    sdk.store.products.query({
      handle,
      region_id: regionId,
      fields: PRODUCT_LIST_FIELDS,
      fetchOptions: {
        headers: { ...(await getAuthHeaders()) },
        cache: 'force-cache',
        next,
      },
    } as never) as unknown as Promise<{ products: HttpTypes.StoreProduct[] }>
  ).then(({ products }) => localizarProducto(products[0]));
};

/**
 * Price sorts are applied client-side because `/store/products` can only order
 * by product columns.
 */
export const searchProducts = async ({
  query,
  countryCode,
  regionId,
  category_id,
  collection_id,
  seller_id,
  attributes,
  page = 1,
  limit = 12,
  sortBy,
  minPrice,
  maxPrice,
  onlyAvailable,
  licencia,
}: {
  query?: string;
  countryCode?: string;
  regionId?: string;
  category_id?: string | string[];
  collection_id?: string | string[];
  seller_id?: string | string[];
  attributes?: Record<string, string | string[]>;
  page?: number;
  limit?: number;
  sortBy?: SortOptions;
  /** Precio mínimo / máximo en pesos y sólo con existencia (lib/helpers/filtrar-listado.ts). */
  minPrice?: number;
  maxPrice?: number;
  onlyAvailable?: boolean;
  /** Licencia de diseños (?licencia=). */
  licencia?: FiltroLicencia;
}): Promise<{
  products: HttpTypes.StoreProduct[];
  count: number;
  nextPage: number | null;
}> => {
  const region = countryCode ? await getRegion(countryCode) : { id: regionId };

  if (!region?.id) {
    return { products: [], count: 0, nextPage: null };
  }

  const offset = Math.max(page - 1, 0) * limit;
  const order = !sortBy || sortBy === 'created_at' ? '-created_at' : undefined;

  const hasAttributeFilters =
    attributes && Object.keys(attributes).length > 0;

  const authHeaders = await getAuthHeaders();
  const pedir = (pagOffset: number, pagLimit: number) =>
    (sdk.store.products.query({
      q: query || undefined,
      region_id: region.id,
      category_id,
      collection_id,
      seller_id,
      attributes: hasAttributeFilters ? attributes : undefined,
      order,
      limit: pagLimit,
      offset: pagOffset,
      fields: PRODUCT_LIST_FIELDS,
      fetchOptions: { headers: { ...authHeaders }, cache: 'no-cache' },
    } as never) as unknown as Promise<{
      products: HttpTypes.StoreProduct[];
      count: number;
    }>).catch(() => ({
      products: [] as HttpTypes.StoreProduct[],
      count: 0,
    }));

  // Precio, existencia y orden por precio no los resuelve la API: se traen
  // hasta 300 productos y se filtran, ordenan y paginan aquí.
  const conFiltros =
    typeof minPrice === 'number' ||
    typeof maxPrice === 'number' ||
    Boolean(onlyAvailable) ||
    Boolean(licencia) ||
    sortBy === 'price_asc' ||
    sortBy === 'price_desc';
  if (conFiltros) {
    const todos: HttpTypes.StoreProduct[] = [];
    for (let o = 0; o < 300; o += 100) {
      const r = await pedir(o, 100);
      todos.push(...r.products);
      if (r.products.length < 100 || todos.length >= r.count) break;
    }
    const lista = filtrarYOrdenar(todos, { min: minPrice, max: maxPrice, disponible: onlyAvailable, licencia }, sortBy);
    return {
      products: await localizarProductos(lista.slice(offset, offset + limit)),
      count: lista.length,
      nextPage: lista.length > offset + limit ? page + 1 : null,
    };
  }

  const { products, count } = await pedir(offset, limit);

  const nextPage = count > offset + limit ? page + 1 : null;

  return { products: await localizarProductos(products), count, nextPage };
};
