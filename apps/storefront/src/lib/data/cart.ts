'use server';

import { HttpTypes } from '@medusajs/types';
import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import medusaError from '@/lib/helpers/medusa-error';
import { parseVariantIdsFromError } from '@/lib/helpers/parse-variant-error';

import { conCalma, sdk } from '../client';
import { avisarIdiomaCorreo } from './idioma-correo';
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId
} from './cookies';
import { getRegion } from './regions';
import { COOKIE_NO_CONTAR } from '@/lib/hetna/no-contar';
import { fichaViva } from '@/lib/hetna/pago-diferido';
import { eventoSocial } from '@/lib/hetna/social-evento';

// Lo que el carrito necesita siempre. Si algo de aquí falta, la página no se
// puede dibujar.
const CAMPOS_CARRITO =
  '*items,*region, *items.product, *items.variant, *items.variant.options,' +
  '*items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, *items.offer, *items.offer.seller';

// Campos calculados: el backend sólo los manda si se los pides por nombre.
//
//   - inventory_quantity: para avisar "quedan 2" en el renglón.
//   - subtotal / discount_total / tax_total por renglón: con esos tres el
//     resumen puede sumar SÓLO los productos marcados. Sin ellos el resumen
//     sigue armándose, nomás sin la línea de impuestos ni la de cupón.
//   - product.categories.id: para medir el avance de los packs por categoría
//     ("llevas 2 de Bujes, te falta 1"). Sin esto el aviso del pack no sale, y
//     el carrito funciona igual.
//
// Van aparte porque son extras: si este backend no los expone, el carrito tiene
// que seguir funcionando igual, así que la consulta reintenta sin ellos.
const CAMPOS_CON_EXISTENCIAS =
  CAMPOS_CARRITO +
  ',+items.variant.inventory_quantity,+items.subtotal,+items.discount_total,+items.tax_total' +
  ',+items.product.categories.id';

// Se apaga sola la primera vez que el backend rechaza los extras.
let extrasDisponibles = true;

export async function retrieveCart(cartId?: string) {
  const cart = await leerCarrito(cartId);
  // Carrito del navegador que ya es pedido (el cliente cerró la pestaña al pagar
  // y el pedido lo creó la revisión de cobros): seguía apareciendo lleno y no se
  // podía pagar ni volver a usar. Se trata como si no hubiera carrito.
  if (cartId || !cart) return cart;
  // Con ficha de OXXO o SPEI sin pagar el carrito queda apartado: lo que se agregue va
  // a uno nuevo, porque cambiar el total cancelaría la ficha. El id se conserva para
  // que /cart y /checkout lleven a la página de espera (fichaDelNavegador).
  if (!cart.completed_at) return fichaViva(cart.metadata) ? null : cart;
  try {
    // Se olvida, para no volver a pedirlo en cada página. Al dibujar una página
    // Next no deja escribir cookies: lo hará la siguiente lectura del navegador.
    await removeCartId();
  } catch {}
  return null;
}

/** Referencia de la ficha sin pagar del carrito de este navegador, si tiene. */
export async function fichaDelNavegador(): Promise<string | null> {
  const cart = await leerCarrito();
  return cart && !cart.completed_at ? fichaViva(cart.metadata) : null;
}

async function leerCarrito(cartId?: string) {
  const id = cartId || (await getCartId());

  if (!id) {
    return null;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const consultar = (fields: string) =>
    sdk.store.carts.$id
      .query({
        $id: id,
        fields,
        fetchOptions: { headers, cache: 'no-cache' }
      })
      .then(({ cart }) => cart);

  // Si los extras ya fallaron una vez, no se vuelven a pedir: de otro modo cada
  // lectura del carrito costaría dos viajes al backend en vez de uno, en todas
  // las páginas, para siempre.
  if (!extrasDisponibles) {
    try {
      return await consultar(CAMPOS_CARRITO);
    } catch (error) {
      console.error('Failed to retrieve cart', error);
      return null;
    }
  }

  try {
    return await consultar(CAMPOS_CON_EXISTENCIAS);
  } catch {
    // Los extras no se pudieron pedir. Se vuelve a intentar con lo
    // indispensable antes de darse por vencido: perder el aviso de existencias
    // es un detalle, perder el carrito completo no.
    extrasDisponibles = false;
    console.warn(
      'El backend no aceptó los campos calculados del carrito; se sigue sin ellos.'
    );
    try {
      return await consultar(CAMPOS_CARRITO);
    } catch (error) {
      console.error('Failed to retrieve cart', error);
      return null;
    }
  }
}

/** Carrito hecho en un aparato del equipo (/no-contar): el embudo de «Resultados» lo deja fuera. */
async function marcaDeCasa(): Promise<{ metadata?: { sin_contar: true } }> {
  return (await cookies()).get(COOKIE_NO_CONTAR)?.value === '1' ? { metadata: { sin_contar: true } } : {};
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let cart = await retrieveCart();

  const headers = {
    ...(await getAuthHeaders())
  };

  if (!cart) {
    const cartResp = await sdk.store.carts.mutate({
      region_id: region.id,
      ...(await marcaDeCasa()),
      fetchOptions: { headers }
    });
    cart = cartResp.cart;

    await setCartId(cart.id);

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.carts.$id.mutate({
      $id: cart.id,
      region_id: region.id,
      fetchOptions: { headers }
    });
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  return cart;
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found, please create one before updating');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return await sdk.store.carts.$id
    .mutate({ $id: cartId, ...data, fetchOptions: { headers, ...conCalma() } })
    .then(async ({ cart }) => {
      const cartCacheTag = await getCacheTag('carts');
      await revalidateTag(cartCacheTag);
      // Al poner su correo en el pago: sus correos del pedido en su idioma
      if (data.email) await avisarIdiomaCorreo({ conCarrito: true });
      return cart;
    })
    .catch(medusaError);
}

/**
 * Guarda el correo y el teléfono del pago en cuanto el cliente los escribe (al
 * salir de cada campo), sin esperar a que complete la dirección. Antes sólo se
 * guardaban al enviar el formulario completo, y quien se iba a la mitad se
 * perdía: el recordatorio de carrito abandonado no tenía a quién escribir.
 *
 * El teléfono sólo se guarda si el carrito todavía no tiene dirección (así no
 * se reemplaza una dirección ya capturada por una que sólo trae el teléfono).
 * Nunca truena: si algo falla, el formulario completo lo vuelve a mandar.
 */
export async function guardarContactoCarrito(datos: { email?: string; telefono?: string }): Promise<boolean> {
  try {
    const cartId = await getCartId();
    if (!cartId) return false;
    const email = String(datos.email || '').trim().toLowerCase();
    const telefono = String(datos.telefono || '').trim();
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 200;
    const digitos = telefono.replace(/\D/g, '');
    const telefonoValido = digitos.length >= 10 && digitos.length <= 13 && telefono.length <= 30;
    if (!emailValido && !telefonoValido) return false;

    const cart = await retrieveCart(cartId);
    if (!cart || cart.completed_at) return false;

    const cambios: HttpTypes.StoreUpdateCart = {};
    if (emailValido && cart.email !== email) cambios.email = email;
    // Medusa crea la dirección con sólo el país, así que «si no hay dirección»
    // nunca pasaba y el teléfono no se guardaba. Con calle ya escrita no se toca:
    // la dirección completa la guarda el formulario.
    const dir = cart.shipping_address;
    if (telefonoValido && !dir?.address_1 && dir?.phone !== telefono) {
      cambios.shipping_address = {
        phone: telefono,
        ...(dir?.country_code ? { country_code: dir.country_code } : {})
      } as HttpTypes.StoreAddAddress;
    }
    if (Object.keys(cambios).length) await updateCart(cambios);
    return true;
  } catch {
    // Sin consecuencias: se vuelve a mandar con el formulario completo
    return false;
  }
}

export async function addToCart({
  offerId,
  quantity,
  countryCode,
  metadata
}: {
  offerId: string;
  quantity: number;
  countryCode: string;
  /** Datos extra del renglón (p. ej. el color de una pieza impresa); Mercur les agrega offer_id */
  metadata?: Record<string, unknown>;
}) {
  if (!offerId) {
    throw new Error('Missing offer ID when adding to cart');
  }

  const headers = {
    ...(await getAuthHeaders())
  };
  const revalidar = async () => {
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  };

  // Agrega a un carrito dado. Lanza el error crudo del API (sin medusaError)
  // para poder decidir si vale la pena reintentar con un carrito nuevo.
  const agregarA = async (cart: HttpTypes.StoreCart) => {
    // Line items are offer-scoped: the same variant sold by two sellers are two
    // distinct offers and two distinct lines. Dedup by the offer stamped on
    // `metadata.offer_id` (requested by `retrieveCart`).
    // Con datos extra (el color), sólo se suma al renglón que tenga los mismos.
    const currentItem = cart.items?.find(
      item =>
        item.metadata?.offer_id === offerId &&
        // Una pieza personalizada es siempre su propio renglón (lib/personalizacion.ts)
        metadata?.personalizacion === undefined &&
        item.metadata?.personalizacion === undefined &&
        Object.entries(metadata || {}).every(([k, v]) => item.metadata?.[k] === v)
    );
    if (currentItem) {
      await sdk.store.carts.$id.lineItems.$lineId.mutate({
        $id: cart.id,
        $lineId: currentItem.id,
        quantity: currentItem.quantity + quantity,
        fetchOptions: { headers }
      });
    } else {
      await (sdk.store.carts.$id.lineItems.mutate({
        $id: cart.id,
        offer_id: offerId,
        quantity,
        ...(metadata && Object.keys(metadata).length ? { metadata } : {}),
        fetchOptions: { headers }
      } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>);
    }
  };

  const cart = await getOrSetCart(countryCode);
  if (!cart) {
    throw new Error('Error retrieving or creating cart');
  }

  try {
    await agregarA(cart);
  } catch (error) {
    // Ronda 14: "Agregar al carrito" daba 500 con carritos viejos (ya pagados,
    // de otra región o borrados): el renglón no entra a ese carrito pero sí a
    // uno nuevo. Si el error no es de inventario, se reintenta UNA vez con un
    // carrito recién creado. Si vuelve a fallar, el error sí sube al cliente.
    const texto = String((error as { message?: unknown })?.message ?? '');
    if (/inventory|stock|insufficient|not enough/i.test(texto)) {
      await revalidar();
      medusaError(error);
    }
    try {
      const region = await getRegion(countryCode);
      if (!region) throw error;
      const { cart: nuevo } = await sdk.store.carts.mutate({
        region_id: region.id,
        ...(await marcaDeCasa()),
        fetchOptions: { headers }
      });
      // Sólo se cambia al carrito nuevo si el producto sí entró: si la falla es
      // de la oferta, el cliente conserva su carrito de antes.
      await agregarA(nuevo);
      await setCartId(nuevo.id);
    } catch (segundo) {
      await revalidar();
      medusaError(segundo);
    }
  }
  await revalidar();
}

export async function updateLineItem({ lineId, quantity }: { lineId: string; quantity: number }) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when updating line item');
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('Missing cart ID when updating line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.lineItems.$lineId.mutate({
    $id: cartId,
    $lineId: lineId,
    quantity,
    fetchOptions: { headers }
  });

  const cartCacheTag = await getCacheTag('carts');
  await revalidateTag(cartCacheTag);

  return res;
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when deleting line item');
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('Missing cart ID when deleting line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  await sdk.store.carts.$id.lineItems.$lineId
    .delete({ $id: cartId, $lineId: lineId, fetchOptions: { headers } })
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      await revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function setShippingMethod({
  cartId,
  shippingMethodId
}: {
  cartId: string;
  shippingMethodId: string;
}) {
  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.shippingMethods
    .mutate({ $id: cartId, option_id: shippingMethodId, fetchOptions: { headers, ...conCalma() } })
    .then(data => ({ ok: true, error: null, data }))
    .catch(error => ({ ok: false, error, data: null }));

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);

  return res;
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: {
    provider_id: string;
    context?: Record<string, unknown>;
  }
) {
  const headers = {
    ...(await getAuthHeaders())
  };

  try {
    let paymentCollection = cart.payment_collection;

    if (!paymentCollection) {
      const { payment_collection } = await sdk.store.paymentCollections.mutate({
        cart_id: cart.id,
        fetchOptions: { headers, ...conCalma() }
      });
      paymentCollection = payment_collection;
    }

    const resp = await sdk.store.paymentCollections.$id.paymentSessions.mutate({
      $id: paymentCollection.id,
      provider_id: data.provider_id,
      ...(data.context ? { context: data.context } : {}),
      fetchOptions: { headers, ...conCalma() }
    });

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);

    return resp;
  } catch (error) {
    return medusaError(error);
  }
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId();

  if (!cartId) {
    return { success: false, error: "No existing cart found" }
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  try {
    const { cart } = await sdk.store.carts.$id.mutate({
      $id: cartId,
      promo_codes: codes,
      fetchOptions: { headers }
    })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
    // @ts-ignore
    const applied = cart.promotions?.some((promotion: any) =>
      codes.includes(promotion.code)
    )
    return { success: true, applied }
  } catch (error: any) {
    const errorMessage =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to apply promotion code"
    return { success: false, error: errorMessage }
  }
}

export async function removeShippingMethod(shippingMethodId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.shippingMethods as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      shipping_method_ids: [shippingMethodId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function deletePromotionCode(promoId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.promotions as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      promo_codes: [promoId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag);
    })
    .catch(medusaError);
}

export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error('No form data found when setting addresses');
    }
    const cartId = await getCartId();
    if (!cartId) {
      throw new Error('No existing cart found when setting addresses');
    }

    const data = {
      shipping_address: {
        first_name: formData.get('shipping_address.first_name'),
        last_name: formData.get('shipping_address.last_name'),
        address_1: formData.get('shipping_address.address_1'),
        // Colonia (la llena el código postal en el checkout)
        address_2: formData.get('shipping_address.address_2') || '',
        company: formData.get('shipping_address.company') || '',
        postal_code: formData.get('shipping_address.postal_code'),
        city: formData.get('shipping_address.city'),
        country_code: formData.get('shipping_address.country_code'),
        province: formData.get('shipping_address.province'),
        phone: formData.get('shipping_address.phone')
      },
      email: formData.get('email')
    } as any;

    data.billing_address = data.shipping_address;

    await updateCart(data);
    await revalidatePath('/cart');
    // Único por envío para que el checkout avance cada vez que se guarda
    return `success:${Date.now()}`;
  } catch (e: any) {
    return e.message;
  }
}

export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId());

  if (!id) {
    throw new Error('No existing cart found when placing an order');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.complete
    .mutate({ $id: id, fetchOptions: { headers, ...conCalma() } })
    .then(data => ({ ok: true, error: null, data: data as any }))
    .catch(error => ({ ok: false, error, data: null as any }));

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag);

  if (res.data?.order_group) {
    revalidatePath('/user/reviews');
    revalidatePath('/user/orders');
    // Un pago de OXXO o SPEI puede confirmarse cuando el cliente ya tiene otro carrito
    if (id === (await getCartId())) await removeCartId();
    // Social Hub: venta atribuida a una publicación de redes (si llegó por una liga /r/)
    const og: any = res.data.order_group;
    await eventoSocial('venta', String(og.id), Number(og.total ?? og.summary?.current_order_total ?? 0) || undefined);
    // The completed cart splits into one order group (many per-seller orders).
    // Send the shopper to the order-group detail page, which renders every
    // child order + aggregated totals. `order_group.id` is always present;
    // `orders[0].id` is not (the complete route omits `orders` from its fields).
    redirect(`/user/orders/${res.data.order_group.id}`);
  }

  return res;
}

export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  if (cartId) {
    await updateCart({ region_id: region.id });
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag);

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag);

  redirect(`/${countryCode}${currentPath}`);
}

export async function updateRegionWithValidation(
  countryCode: string,
  currentPath: string
): Promise<{ removedItems: string[]; newPath: string }> {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let removedItems: string[] = [];

  if (cartId) {
    const headers = {
      ...(await getAuthHeaders())
    };

    try {
      await updateCart({ region_id: region.id });
    } catch (error: any) {
      if (!error?.message?.includes('do not have a price')) {
        throw error;
      }

      const problematicVariantIds = parseVariantIdsFromError(error.message);

      if (!problematicVariantIds.length) {
        throw new Error('Failed to parse variant IDs from error');
      }

      try {
        const { cart } = await sdk.store.carts.$id.query({
          $id: cartId,
          fields: '*items',
          fetchOptions: { headers, cache: 'no-cache' }
        });

        for (const variantId of problematicVariantIds) {
          const item = cart?.items?.find(item => item.variant_id === variantId);
          if (item) {
            try {
              await sdk.store.carts.$id.lineItems.$lineId.delete({
                $id: cart.id,
                $lineId: item.id,
                fetchOptions: { headers }
              });
              removedItems.push(item.product_title || 'Unknown product');
            } catch (deleteError) {
              // ignore individual delete failures and continue removing the rest
            }
          }
        }

        if (removedItems.length > 0) {
          await updateCart({ region_id: region.id });
        }
      } catch (fetchError) {
        throw new Error('Failed to handle incompatible cart items');
      }
    }

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag);
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag);

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag);

  return {
    removedItems,
    newPath: `/${countryCode}${currentPath}`
  };
}

export async function listCartOptions() {
  const cartId = await getCartId();
  const headers = {
    ...(await getAuthHeaders())
  };
  const next = {
    ...(await getCacheOptions('shippingOptions'))
  };

  return await (sdk.store.shippingOptions.query({
    cart_id: cartId,
    fetchOptions: { headers, next, cache: 'force-cache' }
  } as never) as unknown as Promise<{
    shipping_options: HttpTypes.StoreCartShippingOption[];
  }>);
}

// ---------------------------------------------------------------------------
// Compra digital en un paso (auditoría de mejoras del 14 nov 2026, tarea 4).
//
// Si el carrito sólo trae archivos digitales o servicios en línea, no se pide
// dirección ni se elige envío: con el correo y el nombre basta. El país se
// pone solo (lo necesita el backend para ofrecer la "Entrega digital" de $0)
// y esa entrega se elige sola para cada vendedor. Si algún vendedor no tiene
// una sola opción de $0, regresa "manual" y el cliente sigue con el paso de
// envío de siempre: nunca se le cobra un envío que no eligió.
// Mercado Pago y PayPal sólo usan el correo (PayPal va con NO_SHIPPING).
export async function datosCompraDigital(_prev: unknown, formData: FormData): Promise<string> {
  try {
    const email = String(formData.get('email') || '').trim().slice(0, 200);
    const nombre = String(formData.get('nombre') || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Escribe un correo válido: ahí te llega tu descarga.';
    if (!nombre) return 'Escribe tu nombre.';

    const cart = await retrieveCart();
    if (!cart) return 'No encontramos tu carrito. Recarga la página.';

    const [first_name, ...resto] = nombre.split(' ');
    const country_code =
      cart.shipping_address?.country_code || cart.region?.countries?.[0]?.iso_2 || 'mx';
    const direccion = { first_name, last_name: resto.join(' '), country_code, address_1: 'Entrega digital' };
    await updateCart({ email, shipping_address: direccion, billing_address: direccion } as any);

    const { listCartShippingMethods } = await import('./fulfillment');
    const opciones = ((await listCartShippingMethods(cart.id, false)) || []).filter(
      (o: any) => o.rules?.find((r: any) => r.attribute === 'is_return')?.value !== 'true'
    ) as any[];
    const porVendedor = new Map<string, any[]>();
    for (const o of opciones) {
      const k = String(o.seller_id || '_');
      porVendedor.set(k, [...(porVendedor.get(k) || []), o]);
    }
    if (!porVendedor.size) return 'manual';

    const elegir = (lista: any[]) => {
      const gratis = lista.filter((o) => Number(o.amount ?? o.calculated_price?.calculated_amount ?? 0) === 0);
      if (lista.length === 1 && gratis.length === 1) return lista[0];
      const digitales = gratis.filter((o) => /digital|descarga|en l[ií]nea/i.test(String(o.name || '')));
      return digitales.length === 1 ? digitales[0] : null;
    };
    const elegidas = [...porVendedor.values()].map(elegir);
    if (elegidas.some((o) => !o)) return 'manual';

    const yaElegidas = new Set((cart.shipping_methods || []).map((m: any) => m.shipping_option_id));
    for (const o of elegidas) {
      if (yaElegidas.has(o.id)) continue;
      const r = await setShippingMethod({ cartId: cart.id, shippingMethodId: o.id });
      if (!r.ok) return 'manual';
    }
    revalidatePath('/cart');
    return 'success';
  } catch (e: any) {
    return e?.message || 'No se pudo guardar. Intenta de nuevo.';
  }
}
