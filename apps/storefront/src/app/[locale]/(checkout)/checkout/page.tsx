import { ValidacionIdioma } from "@/components/sections/CartAddressSection/ValidacionIdioma";
import { OcultarAvisoAgregado } from '@/components/hetna/OcultarAvisoAgregado';
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { Suspense } from 'react';

import { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { TrackEvent } from '@/components/analytics/TrackEvent';
import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import { SincronizarPasoUrl } from '@/components/sections/CartAddressSection/SincronizarPasoUrl';
import { BotonFijoCheckout } from '@/components/sections/CartAddressSection/BotonFijoCheckout';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import { ListaCompacta } from '@/components/sections/CartReview/ListaCompacta';
import { CuponCompra, PagarCompra, ResumenCompra } from '@/components/sections/CartReview/CartReview';
import { ConfianzaCompra, PasosCompra } from '@/components/sections/CartReview/PasosCompra';
import CartShippingMethodsSection from '@/components/sections/CartShippingMethodsSection/CartShippingMethodsSection';
import { fichaDelNavegador, retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { listCartPaymentMethods } from '@/lib/data/payment';
import { leerPagoPendiente } from '@/lib/data/leer-pago-pendiente';
import { carritoConDigital, carritoSoloDigital } from '@/lib/hetna/tipo-ficha';
import { isMercadoPago, isPaypal } from '@/lib/constants';
import { rutaDeEspera } from '@/lib/hetna/pago-diferido';
import { direccionCompleta } from '@/lib/hetna/sesion-pago';

const metadataEs: Metadata = {
  title: 'Finalizar compra',
  description: 'Mi carrito - Finalizar compra',
  robots: { index: false, follow: false }
};

type Props = { params: Promise<{ locale: string }> };

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  return (
    <Suspense
      fallback={<div className="container flex items-center justify-center" data-testid="checkout-page-loading"><TS>Cargando...</TS></div>}
    >
      <CheckoutPageContent locale={locale} />
    </Suspense>
  );
}

async function CheckoutPageContent({ locale }: { locale: string }) {
  const cart = await retrieveCart();

  // Sin carrito o vacío (ya se compró, se venció o la liga es vieja): al carrito,
  // que explica y ofrece productos. Antes salía la página de error 404.
  if (!cart?.items?.length) {
    const ficha = cart ? null : await fichaDelNavegador();
    redirect(ficha ? rutaDeEspera(locale, ficha) : `/${locale}/cart`);
  }
  // Sacó su ficha (o ya pagó) y cerró Mercado Pago sin volver: a la página de espera.
  // Si siguiera aquí, cambiar algo cancelaría la ficha que ya tiene en la mano.
  const sesiones = ((cart.payment_collection as any)?.payment_sessions ?? []) as { provider_id?: string; data?: { referencia?: string } }[];
  const refMP = sesiones.find((s) => isMercadoPago(s.provider_id))?.data?.referencia ?? null;

  // En paralelo: antes iban una tras otra y el cliente veía "Cargando..." más tiempo
  const [shippingMethods, paymentMethods, customer, pagoMP] = await Promise.all([
    listCartShippingMethods(cart.id, false),
    listCartPaymentMethods(cart.region?.id ?? ''),
    retrieveCustomer(),
    refMP ? leerPagoPendiente(cart.id, refMP, { ms: 4000 }) : null,
  ]);
  if (refMP && pagoMP && !['ninguno', 'sin-respuesta'].includes(pagoMP.estado)) redirect(rutaDeEspera(locale, refMP));
  // Los diseños digitales se compran con cuenta (se entregan en Mis descargas):
  // sin sesión, a iniciar sesión y de regreso aquí. Sólo físico: como invitado.
  if (!customer && carritoConDigital(cart.items as any)) {
    redirect(`/${locale}/login?volver=${encodeURIComponent(`/${locale}/checkout`)}`);
  }
  // Sólo archivos o servicios: compra en un paso, sin dirección ni envío (tarea 4)
  const soloDigital = carritoSoloDigital(cart.items as any);
  // Logos de pago: sólo los que esta pasarela ofrece
  const conPaypal = (paymentMethods ?? []).some((m: { id: string }) => isPaypal(m.id));
  // Talleres con opciones de envío: cada uno necesita su envío antes de pagar
  const talleres = new Set(((shippingMethods ?? []) as { seller_id?: string }[]).map((o) => o.seller_id).filter(Boolean)).size;
  // Sin envío elegido, el total de abajo aún no es el final (prueba 2 con 20
  // celulares: "Total $180 · Realizar pedido" antes de elegir envío confundía)
  const envioListo = soloDigital || ((cart.shipping_methods?.length ?? 0) > 0 && (cart.shipping_methods?.length ?? 0) >= talleres);
  // Barra de avance (diseño del checkout, 7 dic 2026)
  const direccionLista = soloDigital ? !!(cart.email && (cart.shipping_methods?.length ?? 0) > 0) : direccionCompleta(cart.shipping_address);
  const pagoListo = !!(cart.payment_collection as any)?.payment_sessions?.some((s: any) => s?.status === 'pending');

  return (
    <PaymentWrapper cart={cart} horaServidor={Date.now()}>
      <TrackEvent
        event="begin_checkout"
        currency={cart.currency_code}
        value={cart.total ?? 0}
        items={(cart.items ?? []).map((item) => ({
          item_id: item.product_id ?? item.id,
          item_name: item.product_title ?? item.title ?? '',
          price: item.unit_price ?? 0,
          quantity: item.quantity
        }))}
      />
      <div className="min-h-screen w-full bg-[#FFFFFF] pt-4">
      <ValidacionIdioma />
      <OcultarAvisoAgregado />
      <main className="container" data-testid="checkout-page">
        {/* Estilo AliExpress (Vlado eligió la opción B, 29 nov 2026): todo en una
            página, sin pasos que se abren y cierran. Izquierda: dirección, lo que
            compras con su envío por taller y la forma de pago. Derecha: resumen
            fijo con el total y el botón de pagar. En celular, el total y un
            botón que lleva al pago quedan fijos abajo. */}
        <h1 className="mb-3 text-[24px] font-extrabold tracking-[-0.01em] text-[#142033] lg:text-[28px]"><TS>Finalizar compra</TS></h1>
        <SincronizarPasoUrl direccion={direccionLista} envio={envioListo} />
        <PasosCompra direccion={direccionLista} envio={envioListo} pago={pagoListo} soloDigital={soloDigital} />
        <div className="grid gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8 lg:pb-0">
          <div id="checkout-steps" className="flex min-w-0 scroll-mt-4 flex-col gap-4" data-testid="checkout-steps-container">
            <CartAddressSection
              cart={cart}
              customer={customer}
              soloDigital={soloDigital}
            />
            {soloDigital ? (
              <section className="rounded-[16px] border border-[#E7E4DC] bg-white p-4" data-testid="checkout-items-container">
                <ListaCompacta items={(cart.items ?? []) as any} moneda={cart.currency_code} />
              </section>
            ) : (
              <CartShippingMethodsSection
                cart={cart}
                availableShippingMethods={shippingMethods as any}
                soloDigital={soloDigital}
              />
            )}
            <CartPaymentSection
              soloDigital={soloDigital}
              cart={cart}
              availablePaymentMethods={paymentMethods}
              talleres={soloDigital ? 0 : talleres}
            />
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start" aria-label="Resumen de tu compra">
            <ResumenCompra cart={cart} soloDigital={soloDigital} sinMiniaturas />
            <CuponCompra cart={cart} />
            <div id="pagar" data-testid="checkout-review-container">
              <PagarCompra cart={cart} conPaypal={conPaypal} soloDigital={soloDigital} talleres={soloDigital ? 0 : talleres} />
            </div>
            <ConfianzaCompra soloDigital={soloDigital} />
          </aside>
        </div>

        {/* Celular: total y botón siempre a la vista */}
        <div id="barra-fija-checkout" className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-[#E7E4DC] bg-white px-4 py-3 lg:hidden">
          <div className="leading-tight">
            <span className="block text-[12px] text-[#6B6A63]">{envioListo ? <TS>Total</TS> : <TS>Subtotal (falta envío)</TS>}</span>
            <span className="text-[20px] font-extrabold text-[#111]">
              {new Intl.NumberFormat('es-MX', { style: 'currency', currency: (cart.currency_code || 'mxn').toUpperCase() }).format(cart.total || 0)}
            </span>
          </div>
          <BotonFijoCheckout envioListo={envioListo} pagoListo={pagoListo} sinEnvios={!soloDigital && direccionLista && (shippingMethods?.length ?? 0) === 0} />
        </div>
      </main>
      </div>
    </PaymentWrapper>
  );
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
