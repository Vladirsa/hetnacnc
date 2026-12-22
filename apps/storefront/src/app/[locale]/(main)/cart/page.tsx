import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { Cart } from '@/components/sections/Cart/Cart'
import { OcultarAvisoAgregado } from '@/components/hetna/OcultarAvisoAgregado'
import { fichaDelNavegador } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { rutaDeEspera } from '@/lib/hetna/pago-diferido';

const metadataEs: Metadata = {
  title: 'Tu carrito',
  description: 'Revisa lo que vas a comprar antes de pagar.',
  robots: { index: false, follow: false },
};

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <main className="container grid grid-cols-12 pb-12">
      <OcultarAvisoAgregado />
      <Suspense
        fallback={
          <div className="col-span-12 py-16 text-center text-[14px] text-[#6B6A63]">
            <TS>Cargando tu carrito…</TS>
          </div>
        }
      >
        <CartConSesion locale={locale} />
      </Suspense>
    </main>
  );
}

// Con sesión o sin ella: los diseños digitales piden cuenta para pagarse
async function CartConSesion({ locale }: { locale: string }) {
  const [customer, ficha] = await Promise.all([retrieveCustomer().catch(() => null), fichaDelNavegador()]);
  if (ficha) redirect(rutaDeEspera(locale, ficha));
  return <Cart conSesion={!!customer} />;
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
