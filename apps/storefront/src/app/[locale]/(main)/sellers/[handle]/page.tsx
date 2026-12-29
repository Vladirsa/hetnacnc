import { metaEnIdioma } from "@/i18n/servidor"
import { SellerTabs } from "@/components/organisms/SellerTabs/SellerTabs"
import { SellerPageHeader } from "@/components/sections/SellerPageHeader/SellerPageHeader"
import { retrieveCustomer } from "@/lib/data/customer"
import { getSellerByHandle } from "@/lib/data/seller"
import { SITIO_CANONICO } from "@/lib/helpers/hreflang"
import { SellerDTO } from "@mercurjs/types"
import type { Metadata } from "next"
import { noExiste } from "@/lib/helpers/no-existe"

async function generateMetadataEs({
  params,
}: {
  params: Promise<{ handle: string; locale: string }>
}): Promise<Metadata> {
  const { handle } = await params

  const seller = (await getSellerByHandle(handle)) as SellerDTO
  if (!seller) {
    return {}
  }

  // Cada taller tenía dos páginas indexables: ésta (sólo sus productos) y su
  // mini-sitio /talleres/<handle>, que es la completa. Google debe quedarse con
  // el mini-sitio (27 dic 2026).
  const canonical = `${SITIO_CANONICO}/mx/talleres/${encodeURIComponent(seller.handle)}`

  const title = seller.name
  const description = `${seller.name} - ${
    process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"
  }`

  return {
    title,
    description,
    robots: { index: true, follow: true },
    alternates: { canonical },
    openGraph: {
      title: `${title} | ${process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC"}`,
      description,
      url: canonical,
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "HETNA CNC",
      type: "website",
    },
  }
}

export default async function SellerPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string; locale: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const { handle, locale } = await params
  const { page } = await searchParams

  const seller = (await getSellerByHandle(handle)) as SellerDTO

  const user = await retrieveCustomer()

  const tab = "offers"

  // Antes salía una página vacía con estado 200 ("soft 404" para Google)
  if (!seller) noExiste()

  return (
    <main className="container">
      <SellerPageHeader header seller={seller} user={user} />
      <SellerTabs
        tab={tab}
        seller_id={seller.id}
        seller_handle={seller.handle}
        locale={locale}
        page={page ? parseInt(page, 10) : 1}
      />
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata(...args: Parameters<typeof generateMetadataEs>) {
  return metaEnIdioma(await generateMetadataEs(...args))
}
