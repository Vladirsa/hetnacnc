'use client';
import { usePantallaCompleta } from '@/components/hetna/cam/PantallaCompletaCam';
import { T } from "@/components/hetna/i18n/Idioma"
import { usePathname } from 'next/navigation';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';

// Barra de abajo del celular (dic 2026, a pedido de Vlado): lo propio de HETNA.
// Inicio se abre con el logo; favoritos, carrito y cuenta están arriba
// (HetnaHeader / AccionesMovil). Licitaciones (abiertas en HETNA y de
// gobierno) + Talleres (directorio), elegido por Vlado dic 2026. Cada botón se marca activo también en las
// páginas que cuelgan de él (`tambien`).
type Item = { href: string; label: string; d: string; tambien?: string[]; externo?: boolean };
const LICITACIONES: Item = { href: '/trabajos', label: 'Licitaciones', tambien: ['/licitaciones-gobierno'], d: 'M9 3h6a1 1 0 0 1 1 1v2H8V4a1 1 0 0 1 1-1zM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12l2 2 4-4M9 17h6' };
const HERRAMIENTAS: Item = { href: '/herramientas-cnc', label: 'Herramientas', tambien: ['/disenar', '/laboratorio-cam', '/cam', '/calculadora-cnc'], d: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4 2.5-2.5z' };
// El Cotizador del taller (la app, dic 2026 a pedido de Vlado): con sesión
// entra directo; sin sesión, entrar-cotizador manda a la página de la app.
const COTIZAR: Item = { href: '/api/app/entrar-cotizador', label: 'Cotizador', externo: true, tambien: ['/servicios/cotizador-cnc'], d: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01M15 17h.01' };
// Ronda 16: «Taller» abría la app del Cotizador para dueños; quien busca un
// taller esperaba el directorio (luis, tomas). La app sigue en el menú.
const TALLER: Item = { href: '/talleres', label: 'Talleres', d: 'M3 21V10l5 3V10l5 3V7l8 4v10H3zM7 17h2M12 17h2M17 17h2' };
const FORO: Item = { href: '/foro-cnc', label: 'Foro', d: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12zM8 11h8M8 14.5h5' };

const BASE = 'relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium';

const Icon = ({ d }: { d: string }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

export function MobileBottomNav() {
  const completa = usePantallaCompleta();
  const pathname = usePathname() || '/';
  // La primera parte de la ruta es el idioma/región: /mx/cart -> /cart
  const rest = '/' + pathname.split('/').filter(Boolean).slice(1).join('/');

  const locale = pathname.split('/').filter(Boolean)[0] || 'mx';
  const tab = (it: Item) => {
    const active = [it.href, ...(it.tambien ?? [])].some((h) => rest === h || rest.startsWith(h + '/'));
    const clase = `${BASE} ${active ? 'text-[#F08A3C]' : 'text-[#6B6A63]'}`;
    const contenido = (
      <>
        {active && <span className="absolute top-0 h-0.5 w-8 bg-[#F08A3C] rounded-b" />}
        <Icon d={it.d} />
        <span className="whitespace-nowrap tracking-tight max-[359px]:text-[9.5px]"><T>{it.label}</T></span>
      </>
    );
    return it.externo ? (
      <a key={it.href} href={`${it.href}?l=${encodeURIComponent(locale)}`} className={clase}>{contenido}</a>
    ) : (
      <LocalizedClientLink key={it.href} href={it.href} className={clase} aria-current={active ? 'page' : undefined}>{contenido}</LocalizedClientLink>
    );
  };

  // En el checkout no: tapa el botón de pagar y distrae (Baymard: checkout sin salidas)
  if (rest.startsWith('/checkout')) return null;
  // Ni en las apps de CAM: tapa los controles de reproducción y el aviso de descarga.
  // Tampoco en el diseñador: en celular le quitaba 60 px a un lienzo que ya era chico y tapaba su barra de estado.
  if (/^\/cam\/(lab|subir|torno|disenar)/.test(rest)) return null;
  // Ni en los estudios de diseño (generadores, visor): ya traen su barra y su
  // pie fijo con DXF/SVG/Fabrícamelo; el menú de abajo se comía esos toques
  // (ronda 10: Paola, Ana, Kevin en la cajonera).
  if (/^\/(disenar\/.+|visor)/.test(rest)) return null;
  // Ni con la pantalla completa del CAM (Diseñar, Muebles): ahí todo el alto es para el trabajo
  if (completa) return null;

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E7E4DC] grid grid-cols-5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Navegación principal"
      >
        {tab(LICITACIONES)}
        {tab(HERRAMIENTAS)}
        {tab(COTIZAR)}
        {tab(TALLER)}
        {tab(FORO)}
      </nav>
    </>
  );
}
