import { TS } from "@/i18n/TS"
import { Suspense } from "react"
import Image from "@/lib/imagenes/Imagen"
import { HttpTypes } from "@medusajs/types"

import { CartDropdown } from "@/components/cells/CartDropdown/CartDropdown"
import { UserDropdown } from "@/components/cells/UserDropdown/UserDropdown"
import { NavbarSearch } from "@/components/molecules/NavbarSearch/NavbarSearch"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import footerLinks from "@/data/footerLinks"
import { listCategories } from "@/lib/data/categories"
import { categoriasConProductos, podarArbol } from "@/lib/hetna/catalogo"
import { retrieveCustomer } from "@/lib/data/customer"

import { SocialIcon } from "./SocialIcon"
import { BarraNavegacion } from "./BarraNavegacion"
import { menuTienda } from "@/lib/hetna/tienda"
import { FavoritosBoton } from "./Favoritos"
import { CarritoMovil, CuentaMovil } from "@/components/mobile/AccionesMovil"
import { CotizadorBoton } from "./TiendaBoton"
import { CampanitaChat } from "./chat/CampanitaChat"
import { MenuMovil, type HerramientaMenu, type NodoMenu } from "./MenuMovil"
import { GRUPOS_HERRAMIENTAS } from "@/lib/hetna/herramientas"
import { OcultarAlBajar } from "./OcultarAlBajar"
import { BotonMenuFijo } from "./BotonMenuFijo"
import { IdiomaSelector, MonedaSelector } from "./Selectores"
import { listRegions } from "@/lib/data/regions"
import { EnvioA } from "./EnvioA"
import { SaldoCreditos } from "./SaldoCreditos"

// Encabezado HETNA CNC: barra superior, barra principal con buscador
// y barra azul marino con las categorias reales de la tienda.
// Siempre queda fijo arriba. Al bajar por la página, la barra superior y la
// barra azul se esconden y solo quedan: logo, dirección, buscador, favoritos,
// mis compras, campanita de mensajes, login y carrito.
export const HetnaHeader = async ({ locale }: { locale: string }) => {
  // Todo lo del encabezado se pide a la vez: antes eran 5 esperas en fila en
  // cada página, y el catálogo (conteos y menú) se leía después de las demás.
  const [user, regionesRes, cats, conProductos, menu] = await Promise.all([
    retrieveCustomer().catch(() => null),
    listRegions().catch(() => []),
    listCategories({ query: { include_ancestors_tree: true } }).catch(() => ({ categories: [], parentCategories: [] })),
    categoriasConProductos(),
    menuTienda(locale).catch(() => null),
  ])
  const isLoggedIn = Boolean(user)
  const regions = regionesRes || []

  const { categories, parentCategories } = cats as {
    categories: HttpTypes.StoreProductCategory[]
    parentCategories: HttpTypes.StoreProductCategory[]
  }

  // Catálogo honesto: sin categorías vacías en la barra ni en el menú de celular
  const navCategories = podarArbol(parentCategories, conProductos)
  // Menú "Todos los productos" en computadora: categorías de la tienda con conteo real
  // Para el menú de celular: árbol mínimo (sin "Servicios", que vive en
  // Fabricación) y herramientas reducidas. Ver MenuMovil.
  const aNodo = (c: HttpTypes.StoreProductCategory): NodoMenu => ({
    n: c.name,
    h: c.handle,
    c: ((c.category_children as HttpTypes.StoreProductCategory[] | undefined) ?? []).map(aNodo),
  })
  const arbolMenu = navCategories.filter((c) => c.handle !== "servicios").map(aNodo)
  const herramientasMenu: HerramientaMenu[] = GRUPOS_HERRAMIENTAS.map((g) => ({
    id: g.id,
    titulo: g.titulo,
    href: g.href ?? `/herramientas-cnc#${g.id}`,
    icono: g.icono,
  }))
  const redes = footerLinks.connect
  const whatsapp = redes.find((r) => r.label === "WhatsApp")?.path

  return (
    <header data-testid="header" data-locale={locale} className="w-full sticky top-0 z-50">
      {/* Barra superior (solo computadora; se esconde al bajar) */}
      <OcultarAlBajar tambienEscritorio>
        <div className="hidden md:flex bg-[#0F1826] text-[#C9D2E0] text-[12px] px-4 lg:px-16 py-2 justify-between items-center">
          <span><TS>Envíos a toda la República Mexicana</TS></span>
          <div className="flex gap-5 items-center">
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                <TS>Ayuda por WhatsApp</TS>
              </a>
            )}
            <a href="/seller" className="hover:text-white">
              <TS>Vender en HETNA CNC</TS>
            </a>
            <div className="flex gap-3 items-center border-l border-[#23324A] pl-4">
              {redes.map((r) => (
                <a
                  key={r.label}
                  href={r.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={r.label}
                  className="hover:text-white"
                >
                  <SocialIcon label={r.label} size={14} />
                </a>
              ))}
            </div>
            <IdiomaSelector oscuro />
            <MonedaSelector regions={regions} oscuro />
            <SaldoCreditos isLoggedIn={isLoggedIn} oscuro />
          </div>
        </div>
      </OcultarAlBajar>

      {/* En celular se oculta al bajar; solo queda el buscador. En computadora siempre visible. */}
      <OcultarAlBajar>
      {/* Barra principal (z-50: sus menus, como el carrito, quedan por encima de la barra azul) */}
      <div className="barra-translucida relative z-50 border-b border-[#E7E4DC]/80 px-4 max-[359px]:px-3 lg:px-16 py-3 lg:py-4 flex items-center gap-3 max-[359px]:gap-2 md:gap-4 lg:gap-8">
        {/* Celular y tableta (hasta lg): menú de 3 rayitas */}
        <MenuMovil
          arbol={arbolMenu}
          herramientas={herramientasMenu}
          ajustes={
            <>
              <IdiomaSelector />
              <MonedaSelector regions={regions} />
            </>
          }
        />
        <LocalizedClientLink
          href="/"
          className="shrink-0 flex items-center"
          data-testid="header-logo-link"
        >
          {/* unoptimized: Cloudflare guarda una sola versión de /_next/image sin mirar el formato que pide
              el navegador; si guardaba la JPEG (sin transparencia), el logo salía con fondo negro. */}
          <Image src="/logo-hetna.webp" width={180} height={48} alt="HETNA CNC" priority unoptimized className="h-auto w-[110px] max-[359px]:w-[74px] md:w-[180px]" />
        </LocalizedClientLink>
        <div className="hidden md:flex shrink-0">
          <EnvioA user={user} />
        </div>
        <div className="hidden md:block flex-1 max-w-[760px]">
          <Suspense fallback={null}>
            <NavbarSearch />
          </Suspense>
        </div>
        <div
          className="ml-auto hidden md:flex items-center gap-4 lg:gap-6"
          data-testid="header-actions"
        >
          {/* Cinco cosas, en este orden: favoritos, notificaciones, cotizador,
              cuenta y carrito. "Mi tienda" (panel del vendedor) pasó al menú
              de la cuenta. Salieron dos: "Mis compras", que ya es la
              primera opción del menú de la cuenta, y una campana repetida --
              NotificacionesBoton y CampanitaChat dibujaban EL MISMO icono, uno
              junto al otro, apuntando a dos bandejas distintas. Se quedó
              CampanitaChat porque es la que trae el contador de no leídos. */}
          <FavoritosBoton />
          <CampanitaChat isLoggedIn={isLoggedIn} />
          <CotizadorBoton locale={locale} isLoggedIn={isLoggedIn} />
          <UserDropdown
            isLoggedIn={isLoggedIn}
            nombre={user?.first_name || user?.company_name || null}
            correo={user?.email || null}
          />
          <CartDropdown />
        </div>
        {/* Celular: favoritos, carrito, cuenta y campanita. Idioma y moneda están
            en el menú de 3 rayitas. Carrito y cuenta subieron de la barra de abajo
            (dic 2026), que quedó para licitaciones, herramientas, cotizar, taller y foro. */}
        <div className="ml-auto flex md:hidden items-center gap-1.5 max-[359px]:gap-0">
          <span className="p-1.5 [&>a]:m-0 [&>a]:p-0 [&_svg]:h-[22px] [&_svg]:w-[22px] text-[#142033]"><FavoritosBoton /></span>
          <CarritoMovil />
          <CuentaMovil />
          <CampanitaChat isLoggedIn={isLoggedIn} compacto />
        </div>
      </div>
      </OcultarAlBajar>

      {/* Buscador en celular (siempre visible), con el saldo de créditos al
          lado: en la fila de arriba, junto a la moneda, ya no cabe. */}
      <div className="barra-translucida relative z-40 md:hidden border-b border-[#E7E4DC]/80 px-4 pb-3 flex items-center gap-2">
        <BotonMenuFijo />
        <div className="min-w-0 flex-1">
          <Suspense fallback={null}>
            <NavbarSearch />
          </Suspense>
        </div>
        <SaldoCreditos isLoggedIn={isLoggedIn} />
      </div>

      {/* Menú principal (sólo computadora, desde lg; se esconde al bajar).
          En celular y tableta lo reemplaza MenuMovil. */}
      <OcultarAlBajar tambienEscritorio>
        <div className="hidden lg:block">
          {/* Computadora: el menú completo de categorías, como antes del 14 nov
              (Vlado lo prefiere: se ve más profesional). El celular sigue con
              las categorías que tienen productos. */}
          <BarraNavegacion categorias={navCategories} tienda={menu} />
        </div>
      </OcultarAlBajar>
    </header>
  )
}
