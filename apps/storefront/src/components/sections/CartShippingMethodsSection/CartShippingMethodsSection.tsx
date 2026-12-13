'use client';

import { tipoFicha } from '@/lib/hetna/tipo-ficha';
import { filterValidCartItems } from '@/lib/helpers/filter-valid-cart-items';
import { ListaCompacta } from '@/components/sections/CartReview/ListaCompacta';
import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { Fragment, useEffect, useRef, useState, useTransition, type FC } from 'react';

import { Listbox, Transition } from '@headlessui/react';
import { ChevronUpDown, Loader } from '@medusajs/icons';
import type { HttpTypes } from '@medusajs/types';
import { clx, Heading, Text } from '@medusajs/ui';
import clsx from 'clsx';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/atoms/Button/Button'
import ErrorMessage from '@/components/molecules/ErrorMessage/ErrorMessage';
import { removeShippingMethod, setShippingMethod } from '@/lib/data/cart';
import { mensajeAmable } from '@/lib/hetna/accion-vieja';
import { ligaWhatsApp } from '@/lib/hetna/empresa';
import { recargarSiEsVersionVieja } from '@/lib/hetna/recarga-version';
import { calculatePriceForShippingOption } from '@/lib/data/fulfillment';
import { convertToLocale } from '@/lib/helpers/money';

import { PasoCheckout } from '../CartAddressSection/PasoCheckout';
import { CartShippingMethodRow } from './CartShippingMethodRow';

type ExtendedStoreProduct = HttpTypes.StoreProduct & {
  seller?: {
    id: string;
    name: string;
  };
};

type CartItem = {
  product?: ExtendedStoreProduct;
};

export type StoreCardShippingMethod = HttpTypes.StoreCartShippingOption & {
  seller_id?: string;
  seller_name?: string;
  service_zone?: {
    fulfillment_set: {
      type: string;
    };
  };
};

type ShippingProps = {
  cart: Omit<HttpTypes.StoreCart, 'items'> & {
    items?: CartItem[];
  };
  availableShippingMethods:
    | (StoreCardShippingMethod &
        {
          rules: any;
          seller_id: string;
          price_type: string;
          id: string;
          amount?: number;
        }[])
    | null;
  soloDigital?: boolean;
};

const CartShippingMethodsSection: FC<ShippingProps> = ({ cart, availableShippingMethods, soloDigital = false }) => {
  // Compra digital (tarea 4): la entrega digital se elige sola en "Tus datos".
  // Este paso sólo aparece si algún vendedor pidió elegir a mano (?manual=1).
  const manual = useSearchParams().get('manual') === '1';
  if (soloDigital && !manual) return null;
  return <EnvioFisico cart={cart} availableShippingMethods={availableShippingMethods} />;
};

const EnvioFisico = ({ cart, availableShippingMethods }: ShippingProps) => {
  const [isLoadingPrices, setIsLoadingPrices] = useState(false);
  const [calculatedPricesMap, setCalculatedPricesMap] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPendingDeleteRow, startTransitionDeleteRow] = useTransition();
  // Opciones que ya se eligieron automáticamente (para no repetirlo ni ciclarse)
  const autoSeleccionadas = useRef<Set<string>>(new Set());
  const [, setElegidoPorUsuario] = useState(0);
  const reintentos = useRef<Map<string, number>>(new Map());
  // Para qué lista de opciones ya llegaron los precios de la paquetería. Hasta
  // entonces no se elige nada solo: en el primer render isLoadingPrices aún es
  // false y la única opción "visible" podía ser una de precio fijo.
  const [preciosDe, setPreciosDe] = useState<string>('');

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Estilo AliExpress: el envío se elige en la misma página en cuanto hay
  // dirección (ya no es un paso que se abre y se cierra).
  const hayDireccion = Boolean(cart?.shipping_address?.postal_code && cart?.shipping_address?.address_1);
  const isOpen = hayDireccion;

  // Perfil de envío de las ofertas de cada taller en el carrito (misma regla que
  // perfilValido en api/store/envio-perfil/middlewares.ts). Una opción de
  // otro perfil (por ejemplo "Entrega digital" para un producto físico) no se
  // muestra: Mercur rechazaría el pedido al final, ya con el pago hecho. El
  // servidor también lo frena (api/store/envio-perfil/middlewares.ts).
  const perfilesPorTaller = new Map<string, Set<string>>();
  // Talleres con algún producto físico: a ellos nunca se les ofrece "Entrega
  // digital" $0, aunque la opción esté en el mismo perfil de envío (si no, el
  // cliente se ahorraría el envío de algo que sí hay que mandar).
  const talleresConFisico = new Set<string>();
  for (const item of (cart?.items ?? []) as any[]) {
    const oferta = Array.isArray(item?.offer) ? item.offer[0] : item?.offer;
    const taller = oferta?.seller_id || oferta?.seller?.id;
    if (taller && tipoFicha(item?.product) === 'fisico') talleresConFisico.add(taller);
    if (!taller || !oferta?.shipping_profile_id) continue;
    if (!perfilesPorTaller.has(taller)) perfilesPorTaller.set(taller, new Set());
    perfilesPorTaller.get(taller)!.add(oferta.shipping_profile_id);
  }
  // Perfiles digitales: los de las opciones "Entrega digital". Si el taller trae
  // algún producto físico, sus digitales no necesitan envío (se marcan al pagar,
  // lib/envio-digital.ts) y sólo se le ofrecen envíos físicos.
  const perfilesDigitales = new Set(
    (availableShippingMethods ?? [])
      .filter((sm: any) => /entrega digital/i.test(String(sm?.name || '')) && sm?.shipping_profile_id)
      .map((sm: any) => sm.shipping_profile_id as string)
  );
  // Si en todo el carrito no hay nada digital, "Entrega digital" no aplica a nadie
  // (el carrito no siempre trae la oferta de cada renglón para saber el taller).
  const hayDigital = ((cart?.items ?? []) as any[]).some((i) => tipoFicha(i?.product) !== 'fisico');
  const perfilCorresponde = (sm: any) => {
    const esDigital = /entrega digital/i.test(String(sm?.name || ''));
    if (esDigital && (!hayDigital || talleresConFisico.has(sm.seller_id))) return false;
    const perfiles = perfilesPorTaller.get(sm.seller_id);
    if (!perfiles || !sm.shipping_profile_id) return true;
    const fisicos = [...perfiles].filter(p => !perfilesDigitales.has(p));
    return (fisicos.length ? fisicos : [...perfiles]).includes(sm.shipping_profile_id);
  };

  const _shippingMethods = availableShippingMethods?.filter(
    sm =>
      sm.rules?.find((rule: any) => rule.attribute === 'is_return')?.value !== 'true' &&
      perfilCorresponde(sm)
  );

  // Las opciones cuyo precio hay que preguntarle al backend, como una cadena
  // estable.
  //
  // Esto no es un rodeo: `_shippingMethods` es un arreglo NUEVO en cada render,
  // así que usarlo de dependencia hacía que el efecto corriera siempre. Y
  // adentro se llama setCalculatedPricesMap, que provoca otro render, que
  // vuelve a correr el efecto. Es un ciclo infinito, y React lo corta tirando
  // "Maximum update depth exceeded" -- la pantalla de "¡Algo salió mal!".
  //
  // Antes casi no se notaba porque a este paso sólo se llegaba apretando
  // "Continuar al envío". Ahora se entra directo cuando la dirección ya está
  // guardada, así que el ciclo se dispara al abrir la pasarela.
  const idsConPrecioCalculado = (_shippingMethods ?? [])
    .filter(sm => sm.price_type === 'calculated')
    .map(sm => sm.id)
    .sort()
    .join(',');

  useEffect(() => {
    if (!idsConPrecioCalculado) return;

    let vigente = true;
    setIsLoadingPrices(true);

    Promise.allSettled(
      idsConPrecioCalculado.split(',').map(id => calculatePriceForShippingOption(id, cart.id))
    ).then(res => {
      // Si el carrito cambió mientras se consultaban los precios, los que
      // llegan ya no son de este carrito: se tiran.
      if (!vigente) return;

      const pricesMap: Record<string, number> = {};
      res
        .filter(r => r.status === 'fulfilled')
        .forEach(p => (pricesMap[p.value?.id || ''] = p.value?.amount!));

      setCalculatedPricesMap(pricesMap);
      setPreciosDe(`${cart.id}|${idsConPrecioCalculado}`);
      setIsLoadingPrices(false);
    });

    return () => {
      vigente = false;
    };
  }, [idsConPrecioCalculado, cart.id]);

  const handleSubmit = () => {
    router.push(pathname + '?step=payment', { scroll: false });
  };

  // Devuelve si quedó elegido. Errores en español: nunca el texto técnico, y
  // si la página quedó vieja tras un despliegue, recarga sola (ronda 4).
  const handleSetShippingMethod = async (id: string | null): Promise<boolean> => {
    if (!id) {
      return false;
    }

    try {
      setError(null);
      setIsLoadingPrices(true);
      const res = await setShippingMethod({
        cartId: cart.id,
        shippingMethodId: id
      });
      if (!res.ok) {
        setError(mensajeAmable(res.error?.message, 'No se pudo elegir este envío. Inténtalo de nuevo.'));
        return false;
      }
      // Ronda 21: la barra fija seguía en «Elegir envío» hasta que el servidor
      // refrescaba. Se avisa al momento.
      window.dispatchEvent(new CustomEvent('hetna:envio-elegido', { detail: id }));
      return true;
    } catch (error: any) {
      if (!recargarSiEsVersionVieja(error)) {
        setError(mensajeAmable(error, 'No se pudo elegir este envío. Inténtalo de nuevo.'));
      }
      return false;
    } finally {
      setIsLoadingPrices(false);
      router.refresh();
    }
  };

  const handleRemoveShippingMethod = (methodId: string) => {
    startTransitionDeleteRow(async () => {
      await removeShippingMethod(methodId);
    });
    router.refresh();
  };

  useEffect(() => {
    setError(null);
  }, [isOpen]);

  const groupedBySellerId = _shippingMethods?.reduce((acc: any, method) => {
    const sellerId = method.seller_id!;

    if (!acc[sellerId]) {
      acc[sellerId] = [];
    }

    const amount = Number(
      method.price_type === 'flat' ? method.amount : calculatedPricesMap[method.id]
    );

    if (!isNaN(amount)) {
      acc[sellerId]?.push(method);
    }

    return acc;
  }, {});

  const handleEdit = () => {
    router.replace(pathname + '?step=delivery');
  };
  const isEditEnabled = !isOpen && !!cart?.shipping_methods?.length;

  const filteredGroupedBySellerId = Object.keys(groupedBySellerId || {}).filter(
    key => groupedBySellerId?.[key]?.[0]?.seller_name
  );

  // The shipping method a seller currently has selected in the cart, matched by
  // the option ids that belong to that seller.
  const getSelectedMethodForSeller = (key: string) => {
    const optionIds = new Set<string>(
      (groupedBySellerId?.[key] ?? []).map((o: any) => o.id)
    );
    return cart.shipping_methods?.find(
      method =>
        !!method.shipping_option_id && optionIds.has(method.shipping_option_id)
    );
  };

  // Payment is only reachable once every seller in the cart has a method.
  const allSellersHaveMethod =
    filteredGroupedBySellerId.length > 0 &&
    filteredGroupedBySellerId.every(key => !!getSelectedMethodForSeller(key));

  // Map each selected method back to its seller name for the summary rows.
  const sellerNameByOptionId = new Map<string, string | undefined>(
    (_shippingMethods ?? []).map((option: any) => [option.id, option.seller_name])
  );

  // Si un taller tiene UNA sola opción de envío (por ejemplo "Entrega digital" $0),
  // o varias con un único "Envío estándar", la elegimos sola para ahorrarle un paso al cliente. Una a la vez y sólo una
  // vez por opción.
  //
  // El efecto NO puede quedarse sin lista de dependencias (así estaba): correría
  // en cada render, y adentro llama a handleSetShippingMethod, que termina en
  // router.refresh(). Con el paso de envío abierto desde el principio eso es un
  // ciclo. Las claves de abajo son cadenas, no objetos, para que comparen por
  // valor y no por identidad.
  const clavesDeTalleres = filteredGroupedBySellerId.join(',');
  const enviosYaElegidos = (cart.shipping_methods ?? [])
    .map(m => m.shipping_option_id)
    .join(',');

  useEffect(() => {
    if (!isOpen || isLoadingPrices || isPendingDeleteRow) return;
    if (idsConPrecioCalculado && preciosDe !== `${cart.id}|${idsConPrecioCalculado}`) return;
    for (const key of filteredGroupedBySellerId) {
      const opciones = groupedBySellerId?.[key] ?? [];
      // Con varias opciones se preselecciona el envío estándar (el que anuncian
      // la ficha y el resumen); el cliente lo puede cambiar. Si no hay uno
      // estándar claro, se deja elegir.
      const estandar = opciones.filter((o: any) => /econ[oó]mico|est[aá]ndar/i.test(String(o?.name || '')));
      // A domicilio antes que "Recoger en taller": quien llegó hasta aquí con su
      // dirección espera que se la manden (ronda 3: con las dos opciones no se
      // elegía ninguna y la barra no sumaba el envío). Entre varias a domicilio,
      // la más barata; el cliente la puede cambiar.
      const aDomicilio = opciones
        .filter((o: any) => !/recoger|pick ?up|en tienda|en taller/i.test(String(o?.name || '')))
        .map((o: any) => ({ o, precio: Number(o.price_type === 'flat' ? o.amount : calculatedPricesMap[o.id]) }))
        .filter(({ precio }: { precio: number }) => Number.isFinite(precio))
        .sort((a: { precio: number }, b: { precio: number }) => a.precio - b.precio);
      const unica =
        opciones.length === 1 ? opciones[0]
        : estandar.length === 1 ? estandar[0]
        : aDomicilio.length ? aDomicilio[0].o
        : null;
      if (!unica) continue;
      if (getSelectedMethodForSeller(key) || autoSeleccionadas.current.has(unica.id)) continue;
      autoSeleccionadas.current.add(unica.id);
      // Si falló (p. ej. la paquetería tardó), se permite un segundo intento
      // automático; antes quedaba marcada y ya no se elegía nunca (ronda 4, Ana).
      const id = unica.id;
      handleSetShippingMethod(id).then(ok => {
        if (ok) return;
        const n = (reintentos.current.get(id) || 0) + 1;
        reintentos.current.set(id, n);
        if (n < 2) autoSeleccionadas.current.delete(id);
      });
      break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isLoadingPrices, isPendingDeleteRow, clavesDeTalleres, enviosYaElegidos, preciosDe, idsConPrecioCalculado, cart.id]);

  // Falta elegir envío: mientras eso pase, la compra no puede avanzar, así que
  // se dice aquí mismo y no sólo en el resumen de la derecha.
  const faltaElegir = !allSellersHaveMethod

  const items = filterValidCartItems(cart?.items as any) as HttpTypes.StoreCartLineItem[];
  const sellerDe = (it: any) => {
    const o = Array.isArray(it?.offer) ? it.offer[0] : it?.offer;
    return o?.seller_id || o?.seller?.id || '';
  };
  // Renglones de cada taller; si el carrito no trae la oferta (pasa), con un
  // solo taller van todos ahí
  const itemsDe = (key: string) => {
    const propios = items.filter(it => sellerDe(it) === key);
    return propios.length || filteredGroupedBySellerId.length > 1 ? propios : items;
  };
  const precioOpcion = (option: any) =>
    option.price_type === 'flat' ? option.amount : calculatedPricesMap[option.id];
  const dinero = (n: number) => convertToLocale({ amount: n, currency_code: cart?.currency_code });
  const faltaGratis = Math.max(0, 3000 - (cart?.item_subtotal || 0));
  // "Envío económico" es el nombre guardado en las opciones de cada taller; al
  // cliente se le dice "Envío estándar", como en /servicios/envios-hetna
  const nombreEnvio = (n: string) => (/env[ií]o econ[oó]mico/i.test(n) ? 'Envío estándar' : n);
  const etaEnvio = (n: string) =>
    /econ[oó]mico|est[aá]ndar/i.test(n) ? 'Llega en 5 a 10 días hábiles'
    : /express/i.test(n) ? 'Más rápido, con la paquetería express'
    : /recoger/i.test(n) ? 'Pasas por él al taller'
    : '';
  // "Recoger en taller" dice dónde, con la dirección del almacén del taller
  // (service_zone.fulfillment_set.location.address, ya viene en la consulta).
  // Si el taller no la tiene capturada no se inventa: se avisa al confirmar.
  const detalleOpcion = (option: any): string => {
    const n = String(option?.name || '');
    if (!/recoger|pick ?up/i.test(n)) return etaEnvio(n);
    const dir = option?.service_zone?.fulfillment_set?.location?.address;
    const lugar = [dir?.address_1, dir?.city, dir?.province].filter((x: unknown) => typeof x === 'string' && x.trim()).join(', ');
    return lugar ? `Recoges en: ${lugar}` : 'Te avisamos dónde recoger al confirmar';
  };

  return (
    <section id="envio" className="scroll-mt-4 rounded-[16px] border border-[#E7E4DC] bg-white p-4 sm:p-5" data-testid="checkout-step-delivery">
      <h2 className="mb-3 flex items-center gap-2.5 text-[17px] font-bold text-[#142033]">
        <span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-[#FFF1E4] text-[15px]" aria-hidden="true">🚚</span>
        <T>Lo que compras y su envío</T>
      </h2>

      {!hayDireccion || filteredGroupedBySellerId.length === 0 ? (
        <>
          <ListaCompacta items={items} moneda={cart?.currency_code} />
          <p className="mt-3 rounded-[10px] bg-[#FFFFFF] px-3 py-2.5 text-[13px] text-[#44433D]">
            {!hayDireccion ? (
              <T>Escribe tu dirección arriba y aquí eliges el envío.</T>
            ) : isLoadingPrices ? (
              <span className="inline-flex items-center gap-2"><Loader /> <T>Buscando envíos para tu dirección…</T></span>
            ) : (cart?.shipping_address?.country_code || 'mx').toLowerCase() !== 'mx' ? (
              // Ronda 14 (Diego, /us): sin opciones para una dirección fuera de
              // México el checkout se quedaba sin salida y sin decir por qué.
              // Ronda 16 (Diego): decía «sólo dentro de México» mientras la
              // página de envíos dice que a EE. UU. se cotiza. Mismo mensaje
              // aquí, con la salida directa por WhatsApp.
              <span data-testid="envio-solo-mexico">
                <T>El envío fuera de México no se cobra aquí: se cotiza aparte.</T>{' '}
                <a
                  href={ligaWhatsApp(`Hola, quiero cotizar el envío de mi carrito a ${cart?.shipping_address?.postal_code || ''} ${cart?.shipping_address?.province || ''} (${(cart?.shipping_address?.country_code || '').toUpperCase()}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#C2560A] underline"
                >
                  <T>Pide la cotización por WhatsApp</T>
                </a>{' '}
                <T>o</T>{' '}
                <LocalizedClientLink href="/contacto" className="font-semibold text-[#C2560A] underline">
                  <T>escríbenos</T>
                </LocalizedClientLink>
                <T>; te mandamos el costo.</T>
              </span>
            ) : (
              <span>
                <T>Todavía no hay envíos disponibles para tu dirección.</T>{' '}
                <LocalizedClientLink href="/contacto" className="font-semibold text-[#C2560A] underline">
                  <T>Escríbenos y lo resolvemos.</T>
                </LocalizedClientLink>
              </span>
            )}
          </p>
        </>
      ) : (
        <div className="flex flex-col gap-5" data-testid="delivery-options-container">
          {filteredGroupedBySellerId.map(key => {
            const selected = getSelectedMethodForSeller(key);
            return (
              <div key={key}>
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-[#6B6A63]">
                  <T>Tienda</T>: {groupedBySellerId[key][0].seller_name}
                </p>
                <ListaCompacta items={itemsDe(key)} moneda={cart?.currency_code} />
                <p className="mb-2 mt-4 text-[12px] font-semibold uppercase tracking-wide text-[#6B6A63]"><T>Envío de esta tienda</T></p>
                <div className="flex flex-col gap-2" role="radiogroup" aria-label="Envío" data-testid="shipping-address-options">
                  {groupedBySellerId[key].map((option: any) => {
                    const elegido = selected?.shipping_option_id === option.id;
                    const monto = precioOpcion(option);
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={elegido}
                        key={option.id}
                        disabled={isLoadingPrices || isPendingDeleteRow}
                        onClick={() => {
                          // Ronda 21 (Beto, Marisol): tocar una opción es elegirla; deja de decir
                          // «Elegimos el envío estándar por ti».
                          if (autoSeleccionadas.current.delete(option.id)) setElegidoPorUsuario((n) => n + 1);
                          if (!elegido) handleSetShippingMethod(option.id);
                        }}
                        className={clsx(
                          'flex w-full items-center gap-3 rounded-[12px] border-[1.5px] px-4 py-3 text-left transition-colors disabled:cursor-wait',
                          elegido ? 'border-[#C2560A] bg-[#FFF6EC]' : 'border-[#E7E4DC] bg-white hover:border-[#C2560A]'
                        )}
                      >
                        <span className={clsx('h-[18px] w-[18px] shrink-0 rounded-full', elegido ? 'border-[5px] border-[#C2560A]' : 'border-2 border-[#B9B5AA]')} />
                        <span className="flex-1">
                          <span className="block text-[14.5px] font-semibold text-[#1B1B18]">{nombreEnvio(option.name)}</span>
                          {detalleOpcion(option) && <span className="block text-[12.5px] text-[#6B6A63]"><T>{detalleOpcion(option)}</T></span>}
                        </span>
                        <span className="text-[14.5px] font-bold text-[#111]">
                          {monto === undefined || monto === null || isNaN(Number(monto)) ? (
                            isLoadingPrices ? <Loader /> : '—'
                          ) : Number(monto) === 0 ? (
                            <span className="text-[#17803F]"><T>Gratis</T></span>
                          ) : (
                            dinero(Number(monto))
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {/* Ronda 19 (Ana, Raúl): el envío se elegía solo y «✓ Envío» salía sin
                    que el cliente supiera por qué. Se dice y se puede cambiar. */}
                {selected?.shipping_option_id && autoSeleccionadas.current.has(selected.shipping_option_id) && groupedBySellerId[key].length > 1 && (
                  <p className="mt-2 text-[12.5px] text-[#44433D]" data-testid="envio-elegido-solo">
                    <T>Elegimos el envío estándar por ti; toca otra opción si prefieres cambiarlo.</T>
                  </p>
                )}
              </div>
            );
          })}
          {faltaGratis > 0 && (
            <p className="text-[13px] text-[#44433D]">
              💡 <T>Agrega</T> {dinero(faltaGratis)} <T>más y tu envío estándar es</T> <b className="text-[#17803F]"><T>gratis</T></b>.
            </p>
          )}
        </div>
      )}
      <ErrorMessage error={error} data-testid="delivery-option-error-message" />
    </section>
  );
};

export default CartShippingMethodsSection;
