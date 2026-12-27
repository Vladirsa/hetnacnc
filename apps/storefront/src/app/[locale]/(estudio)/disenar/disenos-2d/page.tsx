import type { Metadata } from "next"

import { CatalogoDisenos2D } from "@/components/hetna/disenar/CatalogoDisenos2D"
import { ContarUsoHerramienta } from "@/components/hetna/estudio/ContarUsoHerramienta"
import { JsonLd } from "@/components/hetna/JsonLd"
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { DISENOS_2D } from "@/lib/generador/disenos2d/catalogo"
import { buscarHerramientaDiseno } from "@/lib/hetna/disenar"
import { migas } from "@/lib/hetna/schema"
import { alternativas, datosEnIdioma, herramientaEnIngles } from "@/lib/seo/paginas-en-ingles"

// El catálogo de diseños 2D. Cada diseño tiene su página en ./[diseno]; su texto está en
// lib/generador/disenos2d/catalogo.ts.
const SITIO = "https://hetnacnc.com"
const URL_CATALOGO = `${SITIO}/mx/disenar/disenos-2d`
const H = buscarHerramientaDiseno("disenos-2d")!

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = H.titulo, description = H.meta!
  // /mx y /us son cada una su página principal: el catálogo está en inglés (lib/seo/paginas-en-ingles.ts)
  const alternates = alternativas("/disenar/disenos-2d", (await params).locale, herramientaEnIngles(H))
  return metaEnIdioma({
    title, description,
    alternates,
    openGraph: { type: "website", locale: "es_MX", siteName: "HETNA CNC", title, description, url: alternates.canonical },
    twitter: { card: "summary", title, description },
  })
}

export default async function PaginaDisenos2D({ params }: Props) {
  const { locale } = await params
  return (
    <>
      <JsonLd
        datos={datosEnIdioma([
          { "@context": "https://schema.org", "@type": "ItemList", name: H.titulo, numberOfItems: DISENOS_2D.length, itemListElement: DISENOS_2D.map((d, i) => ({ "@type": "ListItem", position: i + 1, name: d.nombre, url: `${URL_CATALOGO}/${d.id}` })) },
          migas([{ nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Diseñar", ruta: `${SITIO}/mx/disenar` }, { nombre: H.nombre }]),
        ], locale, herramientaEnIngles(H))}
      />
      <ContarUsoHerramienta herramienta="disenos-2d" />
      <div className="tema-estudio flex-1 bg-[#0D1015]">
        <header className="mx-auto w-full max-w-[1280px] px-4 pb-4 pt-6 lg:px-8">
          <h1 className="m-0 text-[24px] font-bold leading-tight text-white lg:text-[30px]"><TS>Diseños para cortar, a tu medida</TS></h1>
          <p className="m-0 mt-1.5 max-w-[760px] text-[14.5px] leading-relaxed text-[#C9CED6]"><TS>Elige uno, ponle tu texto y tus medidas, y descarga gratis el DXF, SVG o PDF. Se ajusta al grueso de tu material y a tu máquina.</TS></p>
        </header>
        <CatalogoDisenos2D />
      </div>
    </>
  )
}
