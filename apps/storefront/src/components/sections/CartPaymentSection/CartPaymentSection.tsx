'use client';

import { T } from "@/components/hetna/i18n/Idioma"
import { mensajeAmable } from '@/lib/hetna/accion-vieja';
import { recargarSiEsVersionVieja } from '@/lib/hetna/recarga-version';
import { useCallback, useEffect, useRef, useState } from 'react';

import { RadioGroup } from '@headlessui/react';
import { CreditCard } from '@medusajs/icons';
import { Container, Text } from '@medusajs/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/atoms/Button/Button'
import ErrorMessage from '@/components/molecules/ErrorMessage/ErrorMessage';
import { initiatePaymentSession } from '@/lib/data/cart';
import { iniciarMercadoPago } from '@/lib/data/mercadopago';

import {
  isMercadoPago as isMercadoPagoFunc,
  isPaypal as isPaypalFunc,
  isStripe as isStripeFunc,
  isTarjeta as isTarjetaFunc
} from '../../../lib/constants';
import { paymentInfoMap } from '../../../lib/pagos';
import { itemsDeCarrito, trackPagoElegido } from '@/lib/analytics/events';
import { ligaWhatsApp } from '@/lib/hetna/empresa';
import { ligaVencida } from '@/lib/hetna/sesion-pago';
import { PasoCheckout } from '../CartAddressSection/PasoCheckout';
import PaymentContainer, {
  StripeCardContainer
} from '../../organisms/PaymentContainer/PaymentContainer';

type StoreCardPaymentMethod = any & {
  service_zone?: {
    fulfillment_set: {
      type: string;
    };
  };
};

const CartPaymentSection = ({
  cart,
  availablePaymentMethods,
  soloDigital = false,
  talleres = 1
}: {
  cart: any;
  availablePaymentMethods: StoreCardPaymentMethod[] | null;
  // Compra digital: sin paso de envío, el pago es el paso 2 (tarea 4)
  soloDigital?: boolean;
  // Talleres del carrito (cada uno necesita su envío antes de abrir el pago)
  talleres?: number;
}) => {
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (paymentSession: any) => paymentSession.status === 'pending'
  );

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardBrand, setCardBrand] = useState<string | null>(null);
  const [cardComplete, setCardComplete] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(
    activeSession?.provider_id ?? ''
  );

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Estilo AliExpress: la forma de pago siempre está a la vista; se elige con
  // un clic y la sesión de pago se abre sola cuando ya hay envío.
  const isOpen = true;

  const isStripe = isStripeFunc(selectedPaymentMethod);

  const setPaymentMethod = async (method: string) => {
    setError(null);
    setSelectedPaymentMethod(method);
    trackPagoElegido(itemsDeCarrito(cart), cart?.total ?? 0, cart?.currency_code || 'mxn', method);
    if (isStripeFunc(method)) {
      await initiatePaymentSession(cart, {
        provider_id: method
      });
      return;
    }
    if (enviosCompletos || soloDigital) await prepararPago(method);
  };

  const paidByGiftcard = cart?.gift_cards && cart?.gift_cards?.length > 0 && cart?.total === 0;

  const paymentReady = (activeSession && cart?.shipping_methods.length !== 0) || paidByGiftcard;

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);

      return params.toString();
    },
    [searchParams]
  );

  const handleEdit = () => {
    router.push(pathname + '?' + createQueryString('step', 'payment'), {
      scroll: false
    });
  };

  // La sesión sirve sólo si es del método elegido y por el total de hoy
  const enviosCompletos = (cart?.shipping_methods?.length ?? 0) >= Math.max(1, talleres);
  const montoSesion = Number(activeSession?.amount ?? cart?.payment_collection?.amount ?? NaN);
  const sesionAlDia = !!activeSession && !ligaVencida(activeSession) && activeSession.provider_id === selectedPaymentMethod && Math.abs(montoSesion - Number(cart?.total ?? 0)) < 0.01;

  // Abre (o renueva) la sesión de pago del método elegido, por el monto actual
  // del carrito. Al terminar de pagar, el cliente regresa a /checkout/mercadopago,
  // /checkout/paypal o /checkout/tarjeta.
  // «Reintentar» llega por un evento registrado al elegir el método: con el
  // carrito de ese momento volvía a pedir una colección de pago que ya existe y
  // Medusa la rechazaba. Siempre se usa el carrito de hoy.
  const cartHoy = useRef(cart);
  cartHoy.current = cart;

  const prepararPago = async (method: string) => {
    setIsLoading(true);
    setError(null);
    try {
      if (isMercadoPagoFunc(method) || isPaypalFunc(method) || isTarjetaFunc(method)) {
        const locale = pathname.split('/')[1] || 'mx';
        const rutaRetorno = isPaypalFunc(method) ? 'paypal' : isTarjetaFunc(method) ? 'tarjeta' : 'mercadopago';
        const res = await iniciarMercadoPago(cartHoy.current, method, `${window.location.origin}/${locale}/checkout/${rutaRetorno}`);
        if (!res.ok) throw new Error(res.error);
      } else if (activeSession?.provider_id !== method || !sesionAlDia) {
        await initiatePaymentSession(cartHoy.current, { provider_id: method });
      }
      router.refresh();
    } catch (err: any) {
      // Página vieja tras un despliegue: recarga sola; nunca el texto técnico
      if (!recargarSiEsVersionVieja(err)) setError(mensajeAmable(err, 'No se pudo preparar el pago. Inténtalo de nuevo.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Si cambia el envío o el total, Medusa tira la sesión de pago: se vuelve a
  // abrir sola con el método que el cliente ya eligió (una vez por monto).
  const preparadoPara = useRef('');
  useEffect(() => {
    if (!selectedPaymentMethod || isStripeFunc(selectedPaymentMethod) || isLoading) return;
    if (!enviosCompletos && !soloDigital) return;
    if (sesionAlDia) return;
    const clave = `${selectedPaymentMethod}|${cart?.total}|${(cart?.shipping_methods ?? []).map((m: any) => m.shipping_option_id).join(',')}`;
    if (preparadoPara.current === clave) return;
    preparadoPara.current = clave;
    prepararPago(selectedPaymentMethod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPaymentMethod, activeSession?.provider_id, montoSesion, cart?.total, cart?.shipping_methods?.length, enviosCompletos]);

  // Ronda 19: el resumen ofrece «Reintentar» si el pago tarda demasiado.
  useEffect(() => {
    const oir = () => {
      if (!selectedPaymentMethod || isStripeFunc(selectedPaymentMethod)) return
      preparadoPara.current = ''
      prepararPago(selectedPaymentMethod)
    }
    window.addEventListener('hetna:reintentar-pago', oir)
    return () => window.removeEventListener('hetna:reintentar-pago', oir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPaymentMethod])

  const handleSubmit = async () => {
    // Sólo para tarjeta con Stripe en la página (pide los datos antes)
    await prepararPago(selectedPaymentMethod);
  };

  useEffect(() => {
    setError(null);
  }, [isOpen]);

  const isEditEnabled = !isOpen && !!cart?.payment_collection?.payment_sessions?.length;

  // Sin método de envío elegido no se puede abrir una sesión de pago por el
  // monto correcto, así que se dice aquí en vez de dejar que el botón falle.
  const faltaEnvio = (cart?.shipping_methods?.length ?? 0) < Math.max(1, talleres)

  const listoPago = sesionAlDia && (enviosCompletos || soloDigital);

  // Nombre del botón que cobra (PaymentButton): el aviso y la barra fija usan
  // exactamente el mismo (ronda 18: decían «Pagar con Mercado Pago» e «Ir a pagar»).
  const etiquetaPagar = isMercadoPagoFunc(selectedPaymentMethod)
    ? 'Pagar con Mercado Pago'
    : isPaypalFunc(selectedPaymentMethod)
      ? 'Pagar con PayPal'
      : isTarjetaFunc(selectedPaymentMethod)
        ? 'Pagar con tarjeta'
        : 'Pagar';

  // Ronda 17 (Sofía, Mariana, Héctor, Beto): la barra fija se calculaba sólo en
  // el servidor y seguía en «Elegir forma de pago». Se avisa aquí, en el
  // cliente, y la dirección pasa a step=payment sin recargar.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('hetna:pago-listo', { detail: listoPago ? etiquetaPagar : '' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listoPago, etiquetaPagar]);

  // Ronda 18 (Marisol, Lupita): la URL seguía en step=delivery con la forma de
  // pago ya elegida. Se cambia en cuanto hay envío y método, sin esperar la
  // sesión. Y el resumen deja de decir «Elige tu forma de pago».
  useEffect(() => {
    if (!selectedPaymentMethod) return;
    window.dispatchEvent(new CustomEvent('hetna:metodo-elegido', { detail: selectedPaymentMethod }));
    if ((enviosCompletos || soloDigital) && new URLSearchParams(window.location.search).get('step') !== 'payment') {
      const params = new URLSearchParams(window.location.search);
      params.set('step', 'payment');
      window.history.replaceState(window.history.state, '', pathname + '?' + params.toString());
    }
  }, [selectedPaymentMethod, enviosCompletos, soloDigital, pathname]);

  return (
    <section id="pago" className="scroll-mt-4 rounded-[16px] border border-[#E7E4DC] bg-white p-4 sm:p-5" data-testid="checkout-step-payment">
      <h2 className="mb-3 flex items-center gap-2.5 text-[17px] font-bold text-[#142033]">
        <span className="flex h-7 w-7 items-center justify-center rounded-[9px] bg-[#EAF1FB] text-[15px]" aria-hidden="true">💳</span>
        <T>Forma de pago</T>
      </h2>
      {faltaEnvio && !paidByGiftcard && (
        <p className="mb-3 rounded-[10px] bg-[#FFFFFF] px-3 py-2.5 text-[13px] text-[#44433D]">
          {soloDigital ? <T>Primero escribe tu correo y tu nombre arriba.</T> : <T>Elige cómo pagar; tu pago queda listo en cuanto elijas el envío.</T>}
        </p>
      )}
      {!paidByGiftcard && availablePaymentMethods?.length ? (
        <RadioGroup value={selectedPaymentMethod} onChange={(value: string) => setPaymentMethod(value)} className="grid gap-2 sm:grid-cols-2">
          {availablePaymentMethods.map(paymentMethod => (
            <div key={paymentMethod.id} className={isStripeFunc(paymentMethod.id) ? 'sm:col-span-2' : ''}>
              {isStripeFunc(paymentMethod.id) ? (
                <StripeCardContainer
                  paymentProviderId={paymentMethod.id}
                  selectedPaymentOptionId={selectedPaymentMethod}
                  paymentInfoMap={paymentInfoMap}
                  setCardBrand={setCardBrand}
                  setError={setError}
                  setCardComplete={setCardComplete}
                />
              ) : (
                <PaymentContainer
                  paymentInfoMap={paymentInfoMap}
                  paymentProviderId={paymentMethod.id}
                  selectedPaymentOptionId={selectedPaymentMethod}
                />
              )}
            </div>
          ))}
        </RadioGroup>
      ) : !paidByGiftcard ? (
        // Antes quedaba el título solo, sin decir qué hacer (el servidor no
        // respondió la lista o ninguna forma de pago está activa).
        <div className="rounded-[10px] border border-[#F2C9A8] bg-[#FFF6EC] px-3 py-2.5" role="alert" data-testid="sin-formas-de-pago">
          <p className="text-[13px] font-semibold text-[#44433D]">
            <T>No pudimos cargar las formas de pago. Tu carrito sigue guardado.</T>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => router.refresh()} className="min-h-[44px] rounded-[10px] bg-[#C2560A] px-4 text-[14px] font-bold text-white">
              <T>Reintentar</T>
            </button>
            <a
              href={ligaWhatsApp('Hola HETNA CNC, no me aparecen las formas de pago de mi compra. ¿Me ayudan?')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-semibold text-[#17803F] underline"
            >
              <T>Escríbenos por WhatsApp</T>
            </a>
          </div>
        </div>
      ) : null}

      {paidByGiftcard && (
        <Text className="txt-medium text-ui-fg-subtle" data-testid="payment-method-summary"><T>Tarjeta de regalo</T></Text>
      )}

      <ErrorMessage error={error} data-testid="payment-method-error-message" />

      {isLoading ? (
        <p className="mt-3 text-[13px] text-[#6B6A63]"><T>Preparando tu pago…</T></p>
      ) : listoPago ? (
        <p className="mt-3 text-[13px] font-medium text-[#17803F]" data-testid="payment-details-summary">
          ✓{' '}
          <T>{isTarjetaFunc(selectedPaymentMethod)
            ? 'Listo: toca «Pagar con tarjeta» para terminar en la página segura de Stripe.'
            : etiquetaPagar !== 'Pagar'
              ? `Listo: toca «${etiquetaPagar}» para terminar.`
              : `Listo: ${paymentInfoMap[selectedPaymentMethod]?.title || 'forma de pago elegida'}.`}</T>
        </p>
      ) : null}

      {/* Tarjeta con Stripe en la página: hay que capturar la tarjeta primero */}
      {isStripe && !activeSession && (
        <Button className="mt-4 px-6 py-2.5" onClick={handleSubmit} loading={isLoading} disabled={faltaEnvio || !cardComplete}>
          <T>Usar esta tarjeta</T>
        </Button>
      )}
    </section>
  );
};

export default CartPaymentSection;
