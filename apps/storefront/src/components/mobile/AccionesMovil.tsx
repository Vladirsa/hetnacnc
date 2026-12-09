'use client';
import { useCartContext } from '@/components/providers/Cart/context';
import { useT } from '@/components/hetna/i18n/Idioma';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';

// Carrito y cuenta en el encabezado del celular. La barra de abajo quedó para
// lo propio de HETNA (licitaciones, herramientas, cotizar, taller, foro), y
// estos dos subieron junto a favoritos y la campanita, como en las tiendas
// grandes. El inicio se abre tocando el logo.
const CLASE = 'relative p-2 text-[#142033]';

export function CarritoMovil() {
  const { cart } = useCartContext();
  const n = (cart?.items ?? []).reduce((s: number, i: { quantity?: number }) => s + (i.quantity ?? 0), 0);
  const t = useT();
  const etiqueta = n > 0 ? `${t('Carrito')} (${n})` : t('Carrito');
  return (
    <LocalizedClientLink href="/cart" aria-label={etiqueta} title={etiqueta} className={CLASE}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 6h15l-1.5 9h-12L6 6zm0 0L5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
      </svg>
      {n > 0 && (
        <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#C2560A] text-white text-[10px] font-bold flex items-center justify-center">
          {n > 9 ? '9+' : n}
        </span>
      )}
    </LocalizedClientLink>
  );
}

export function CuentaMovil() {
  const t = useT();
  return (
    <LocalizedClientLink href="/user" aria-label={t('Mi cuenta')} title={t('Mi cuenta')} className={CLASE}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
      </svg>
    </LocalizedClientLink>
  );
}
