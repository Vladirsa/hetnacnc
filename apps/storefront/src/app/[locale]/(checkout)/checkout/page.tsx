import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { Suspense } from 'react';

import { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { TrackEvent } from '@/components/analytics/TrackEvent';
import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import { CartItems as CheckoutItems } from '@/components/sections/CartReview/CartItems';
import { CuponCompra, PagarCompra, ResumenCompra } from '@/components/sections/CartReview/CartReview';
import CartShippingMethodsSection from '@/components/sections/CartShippingMethodsSection/CartShippingMethodsSection';
import { retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { listCartPaymentMethods } from '@/lib/data/payment';
import { carritoConDigital, carritoSoloDigital } from '@/lib/hetna/tipo-ficha';
import { isPaypal } from '@/lib/constants';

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

  if (!cart) {
    return notFound();
  }

  // En paralelo: antes iban una tras otra y el cliente veía "Cargando..." más tiempo
  const [shippingMethods, paymentMethods, customer] = await Promise.all([
    listCartShippingMethods(cart.id, false),
    listCartPaymentMethods(cart.region?.id ?? ''),
    retrieveCustomer(),
  ]);
  // Los diseños digitales se compran con cuenta (se entregan en Mis descargas):
  // sin sesión, a iniciar sesión y de regreso aquí. Sólo físico: como invitado.
  if (!customer && carritoConDigital(cart.items as any)) {
    redirect(`/${locale}/login?volver=${encodeURIComponent(`/${locale}/checkout`)}`);
  }
  // Sólo archivos o servicios: compra en un paso, sin dirección ni envío (tarea 4)
  const soloDigital = carritoSoloDigital(cart.items as any);
  // Logos de pago: sólo los que esta pasarela ofrece
  const conPaypal = (paymentMethods ?? []).some((m: { id: string }) => isPaypal(m.id));

  return (
    <PaymentWrapper cart={cart}>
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
      <main className="container" data-testid="checkout-page">
        {/* Como las tiendas grandes (Baymard, nov 2026): a la izquierda los pasos
            (datos y dirección, envío, pago); a la derecha el resumen con lo que
            compras, cupón y el botón de pagar, siempre a la vista. En celular:
            resumen plegable arriba, pasos y al final el botón de pagar. */}
        <h1 className="mb-4 text-[24px] font-extrabold text-[#111] lg:text-[28px]"><TS>Finalizar compra</TS></h1>
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-4">
          <aside className="order-1 lg:col-start-2 lg:row-start-1" data-testid="checkout-items-container" aria-label="Resumen de tu compra">
            <details className="group rounded-[16px] border border-[#E7E4DC] bg-white lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[15px] font-semibold text-[#111]">
                <span><TS>Ver resumen</TS> ({(cart.items ?? []).reduce((s: number, i: { quantity?: number }) => s + (i.quantity || 0), 0)})</span>
                <span className="flex items-center gap-2"><span data-testid="checkout-total-movil">{new Intl.NumberFormat('es-MX', { style: 'currency', currency: (cart.currency_code || 'mxn').toUpperCase() }).format(cart.total || 0)}</span><span className="transition group-open:rotate-180">▾</span></span>
              </summary>
              <div className="flex flex-col gap-3 border-t border-[#EDEAE2] p-3">
                <CheckoutItems cart={cart} />
                <ResumenCompra cart={cart} soloDigital={soloDigital} sinMiniaturas />
                <CuponCompra cart={cart} />
              </div>
            </details>
            <div className="hidden flex-col gap-3 lg:flex">
              <CheckoutItems cart={cart} />
              <ResumenCompra cart={cart} soloDigital={soloDigital} sinMiniaturas />
              <CuponCompra cart={cart} />
            </div>
          </aside>

          <div className="order-2 flex flex-col gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1" data-testid="checkout-steps-container">
            <CartAddressSection
              cart={cart}
              customer={customer}
              soloDigital={soloDigital}
            />
            <CartShippingMethodsSection
              cart={cart}
              availableShippingMethods={shippingMethods as any}
              soloDigital={soloDigital}
            />
            <CartPaymentSection
              soloDigital={soloDigital}
              cart={cart}
              availablePaymentMethods={paymentMethods}
            />
          </div>

          <div className="order-3 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-2 lg:self-start" data-testid="checkout-review-container">
            <PagarCompra cart={cart} conPaypal={conPaypal} soloDigital={soloDigital} />
          </div>
        </div>
      </main>
    </PaymentWrapper>
  );
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
