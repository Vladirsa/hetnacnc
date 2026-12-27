import { TS } from "@/i18n/TS"
import { metaEnIdioma } from "@/i18n/servidor"
import { ProductListingSkeleton } from "@/components/organisms/ProductListingSkeleton/ProductListingSkeleton"
import { GuiaCategoria, IntroCategoria } from "@/components/hetna/TextoCategoria"
import { contenidoCategoria } from "@/lib/hetna/contenido-categorias"
import { categoriasConProductos, categoriasSugeridas, tieneContenido } from "@/lib/hetna/catalogo"
import { getCategoryByHandle, collectCategorySubtreeIds } from "@/lib/data/categories"
import { Suspense } from "react"

import { IMAGEN_OG } from "@/lib/helpers/seo"
import type { Metadata } from "next"
import { Breadcrumbs } from "@/components/atoms/Breadcrumbs/Breadcrumbs"
import { SearchProductsListing } from "@/components/sections/ProductListing/SearchProductsListing"
import { ProductListing } from "@/components/sections/ProductListing/ProductListing"
import { permanentRedirect, redirect } from "next/navigation"
import ServicioCategoria, { esCategoriaServicio } from "@/components/hetna/servicios/ServicioCategoria"
import AnunciosEspacio from "@/components/hetna/publicidad/AnunciosEspacio"
import isBot from "@/lib/helpers/isBot"
import { headers } from "next/headers"
import { listRegions } from "@/lib/data/regions"
import { listProducts } from "@/lib/data/products"
import { paginaDelCatalogo } from "@/lib/helpers/enlace-pagina"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
} from "@/lib/helpers/hreflang"

// Next entrega el segmento tal como viene en la URL: "diseños-digitales" llega
// como "dise%C3%B1os-digitales" y no coincide con el handle guardado.
const decodificar = (h: string) => {
  try {
    return decodeURIComponent(h)
  } catch {
    return h
  }
}

// Categorías que ligan otras páginas (Fabricación, Foro) pero aún no se crean
// en el admin. Al crearlas con ese handle, el alias deja de usarse solo.
const ALIAS_CATEGORIA: Record<string, string> = {
  "router-cnc": "maquinado-cnc",
}

export const revalidate = 60

// Título y H1 de la página nacional de un servicio cuando la búsqueda real no
// es el nombre de la categoría. Search Console (13 dic 2026): «taller de
// maquinado cnc» (148 apariciones) no tenía página nacional que la contestara.
const ENCABEZADO_SERVICIO: Record<string, { titulo: string; h1: string }> = {
  "maquinado-cnc": { titulo: "Talleres de maquinado CNC en México: cotiza gratis", h1: "Talleres de maquinado CNC en México" },
}

async function generateMetadataEs({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}): Promise<Metadata> {
  // La página 2, 3… de una categoría tiene su propia dirección (sin filtros)
  const pagina = paginaDelCatalogo(await searchParams)
  const { category: handleCrudo, locale } = await params
  const categoryHandle = decodificar(handleCrudo)
  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`

  const cat = await getCategoryByHandle(categoryHandle)
  if (!cat) {
    return {}
  }

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: `/categories/${categoryHandle}${pagina > 1 ? `?page=${pagina}` : ""}`,
    locale,
    locales,
  })

  const servicio = esCategoriaServicio(categoryHandle)
  const title = ENCABEZADO_SERVICIO[categoryHandle]?.titulo || (servicio ? `${cat.name} en México: cotiza con talleres CNC` : `${cat.name}`)
  const description = servicio
    ? `${cat.name} con talleres CNC de todo México. Describe tu pieza, recibe propuestas y paga seguro en ${process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"}.`
    : `Compra ${cat.name.toLowerCase()} en ${process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"}: precios en pesos y envío a todo México.`

  const texto = contenidoCategoria(categoryHandle)
  return {
    // La plantilla del layout ya agrega "| HETNA CNC": se quita si el título SEO la trae
    title: (texto?.titulo_seo || title).replace(/\s*[|·—-]\s*HETNA( CNC)?\s*$/i, "") + (pagina > 1 ? ` (página ${pagina})` : ""),
    description: texto?.descripcion_seo || description,
    alternates: {
      canonical,
      languages,
    },
    // Catálogo honesto: una categoría sin productos no se indexa hasta que tenga
    robots: { index: tieneContenido(cat as any, await categoriasConProductos()), follow: true },
    openGraph: {
      title: `${title} | ${process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"}`,
      description,
      url: canonical,
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC",
      type: "website",
      images: [IMAGEN_OG],
    },
  }
}

async function Category({
  params,
  searchParams,
}: {
  params: Promise<{
    category: string
    locale: string
  }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { category: handleCrudo, locale } = await params
  const filtros = await searchParams
  const categoryHandle = decodificar(handleCrudo)
  const texto = contenidoCategoria(categoryHandle)

  // La raíz de Servicios ahora es /fabricacion: ahí está todo lo que necesita
  // quien quiere que le fabriquen algo. Las subcategorías (corte-laser,
  // maquinado-cnc...) se quedan aquí.
  if (categoryHandle === "servicios") {
    permanentRedirect(`/${locale}/fabricacion`)
  }

  const category = await getCategoryByHandle(categoryHandle)

  if (!category) {
    // Ligas a categorías que todavía no existen en la tienda (p. ej. Servicios ›
    // Router CNC): mientras se crea, se manda a la más cercana.
    const alias = ALIAS_CATEGORIA[categoryHandle]
    if (alias) redirect(`/${locale}/categories/${alias}`)
    // Ninguna categoría da 404: la que no existe manda a la tienda
    redirect(`/${locale}/tienda`)
  }

  // Include the whole category subtree so a parent department page lists every
  // product in its sub-categories, not just products attached to the parent.
  const categoryIds = collectCategorySubtreeIds(category)
  const ua = (await headers()).get("user-agent") || ""
  const bot = isBot(ua)

  const breadcrumbsItems = [
    {
      path: `/categories/${categoryHandle}`,
      label: category.name,
    },
  ]

  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`
  const {
    response: { products: jsonLdProducts },
  } = await listProducts({
    countryCode: locale,
    queryParams: { limit: 8, order: "created_at", fields: "id,title,handle" },
    category_id: categoryIds,
  })

  const itemList = jsonLdProducts.slice(0, 8).map((p, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    url: `${baseUrl}/${locale}/products/${p.handle}`,
    name: p.title,
  }))

  return (
    <main className="container">
      {/* <script> plano (no next/script): necesario en el HTML inicial para
          crawlers que no esperan a la hidratación. */}
      <script
        id="ld-breadcrumbs-category"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: category.name,
                item: `${baseUrl}/${locale}/categories/${categoryHandle}`,
              },
            ],
          }).replace(/</g, "\\u003c"),
        }}
      />
      <script
        id="ld-itemlist-category"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: itemList,
          }).replace(/</g, "\\u003c"),
        }}
      />
      <div className="hidden md:block mb-2">
        <Breadcrumbs items={breadcrumbsItems} />
      </div>

      {esCategoriaServicio(categoryHandle) ? (
        <>
          <h1 className="sr-only"><TS>{ENCABEZADO_SERVICIO[categoryHandle]?.h1 || category.name}</TS></h1>
          <ServicioCategoria handle={categoryHandle} />
        </>
      ) : (
        <>
          <h1 className="heading-xl uppercase"><TS>{category.name}</TS></h1>
          {texto && <IntroCategoria c={texto} />}
        </>
      )}

      {/* Publicidad de categorías (no dibuja nada si no hay anuncios vigentes) */}
      <AnunciosEspacio espacio="categorias_lateral" className="my-4" />

      {esCategoriaServicio(categoryHandle) && jsonLdProducts.length === 0 ? null : (
      <Suspense fallback={<div data-testid="category-page-loading"><ProductListingSkeleton /></div>}>
        {bot || process.env.NEXT_PUBLIC_LISTADO_CLIENTE !== "1" ? (
          <ProductListing category_id={categoryIds} showSidebar locale={locale} searchParams={filtros} />
        ) : (
          <SearchProductsListing category_id={categoryIds} locale={locale} sugerencias={await categoriasSugeridas()} />
        )}
      </Suspense>
      )}

      {texto && !esCategoriaServicio(categoryHandle) && <GuiaCategoria c={texto} nombre={category.name} />}
    </main>
  )
}

export default Category

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
