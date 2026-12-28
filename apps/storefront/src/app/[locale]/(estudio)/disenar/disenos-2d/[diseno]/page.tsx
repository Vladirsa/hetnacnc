import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { TarjetaDiseno2D } from "@/components/hetna/disenar/TarjetaDiseno2D"
import { ContarUsoHerramienta } from "@/components/hetna/estudio/ContarUsoHerramienta"
import { CorreoTrasDescarga } from "@/components/hetna/estudio/CorreoTrasDescarga"
import { VistaPreviaSinCuenta } from "@/components/hetna/estudio/VistaPreviaSinCuenta"
import { GeneradorDiseno2D } from "@/components/hetna/generador/GeneradorDiseno2D"
import { JsonLd } from "@/components/hetna/JsonLd"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { retrieveCustomer } from "@/lib/data/customer"
import { cargarFicha } from "@/lib/generador/disenos2d/cargar"
import { DISENOS_2D, FAMILIAS, type MetaDiseno, disenoPorId } from "@/lib/generador/disenos2d/catalogo"
import { PROCESOS_CORTE } from "@/lib/generador/procesoCorte"
import { migas } from "@/lib/hetna/schema"
import { alternativas, datosEnIdioma, disenoEnIngles, metaDiseno2d } from "@/lib/seo/paginas-en-ingles"

// Una página por diseño 2D: arriba el generador abierto en él y abajo, en el HTML del servidor, qué
// es, qué se le puede cambiar, para qué máquinas sale y los parecidos. Se arma al momento, como las
// demás del estudio (el marco lee datos de la visita: generateStaticParams daba error 500).
const SITIO = "https://hetnacnc.com"
const url = (d: MetaDiseno) => `${SITIO}/mx/disenar/disenos-2d/${d.id}`

type Props = { params: Promise<{ locale: string; diseno: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { diseno, locale } = await params
  const d = disenoPorId(diseno)
  if (!d) return {}
  const { title, description } = metaDiseno2d(d)
  // /mx y /us son cada una su página principal cuando el diseño está en inglés (lib/seo/paginas-en-ingles.ts)
  const alternates = alternativas(`/disenar/disenos-2d/${d.id}`, locale, disenoEnIngles(d))
  const imagen = `${SITIO}/img/disenos-2d/${d.id}.webp`
  return metaEnIdioma({
    title, description,
    alternates,
    openGraph: { type: "website", locale: "es_MX", siteName: "HETNA CNC", title, description, url: alternates.canonical, images: [{ url: imagen, width: 400, height: 300 }] },
    twitter: { card: "summary", title, description, images: [imagen] },
  })
}

const datos = (d: MetaDiseno) => [
  {
    "@context": "https://schema.org", "@type": "CreativeWork", "@id": `${url(d)}#diseno`, name: d.nombre, description: d.texto, url: url(d), image: `${SITIO}/img/disenos-2d/${d.id}.webp`,
    encodingFormat: ["image/vnd.dxf", "image/svg+xml", "application/pdf"], isAccessibleForFree: true, inLanguage: "es-MX", keywords: d.claves,
    creator: { "@type": "Organization", "@id": `${SITIO}/#organization`, name: "HETNA CNC", url: SITIO },
  },
  migas([{ nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Diseñar", ruta: `${SITIO}/mx/disenar` }, { nombre: "Diseños 2D", ruta: `${SITIO}/mx/disenar/disenos-2d` }, { nombre: d.nombre }]),
]

export default async function PaginaDiseno2D({ params }: Props) {
  const { diseno, locale } = await params
  const d = disenoPorId(diseno)
  if (!d) notFound()
  const [cliente, ficha] = await Promise.all([retrieveCustomer().catch(() => null), cargarFicha(d)])
  const familia = FAMILIAS.find((f) => f.id === d.familia)!
  const parecidos = DISENOS_2D.filter((o) => o.familia === d.familia && o.id !== d.id).slice(0, 10)
  return (
    <>
      <JsonLd datos={datosEnIdioma(datos(d), locale, disenoEnIngles(d))} />
      <ContarUsoHerramienta herramienta="disenos-2d" />
      <CorreoTrasDescarga herramienta="disenos-2d" />
      {!cliente && <VistaPreviaSinCuenta locale={locale} ruta={`/disenar/disenos-2d/${d.id}`} />}
      <h1 className="sr-only"><TS>{d.nombre}</TS></h1>
      <div className="tema-estudio flex-1"><GeneradorDiseno2D meta={d} /></div>
      <section aria-labelledby="acerca-diseno" className="border-t border-[#2B3648] bg-[#0D1015] px-4 py-6 text-[#C9CED6] lg:px-8">
        <div className="mx-auto max-w-[1080px]">
          <h2 id="acerca-diseno" className="m-0 text-[16px] font-semibold text-white"><TS>{d.nombre}</TS></h2>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed"><TS>{d.texto}</TS> <TS>Se ajusta al grueso de tu material y a la holgura de tu máquina. Descargar el DXF, SVG o PDF es gratis.</TS></p>
          <h3 className="m-0 mt-4 text-[14px] font-semibold text-white"><TS>Lo que puedes cambiar</TS></h3>
          <ul className="m-0 mt-1.5 list-disc pl-5 text-[14px] leading-relaxed">
            {ficha.secciones.map((s, n) => {
              const campos = s.campos.filter((c) => c.tipo !== "opciones" || c.etiqueta || c.opciones.length)
              return (
                <li key={n}>
                  <span className="font-semibold text-white"><TS>{s.titulo}</TS></span>:{" "}
                  {campos.map((c, i) => (
                    <span key={c.clave}>
                      {i > 0 && " · "}
                      {c.tipo === "opciones" ? c.opciones.map((o, j) => <span key={o.id}>{j > 0 && ", "}<TS>{o.nombre}</TS></span>) : <TS>{c.etiqueta}</TS>}
                      {c.tipo === "numero" && c.rango && ` (${c.rango[0]}–${c.rango[1]}${(c.sufijo ?? "mm") ? ` ${c.sufijo ?? "mm"}` : ""})`}
                    </span>
                  ))}
                </li>
              )
            })}
          </ul>
          <p className="m-0 mt-3 text-[14px]"><TS>Sale para:</TS> {d.maquinas.map((m, i) => <span key={m}>{i > 0 && ", "}<TS>{PROCESOS_CORTE.find((p) => p.id === m)!.nombre}</TS></span>)}.</p>
          <p className="m-0 mt-1.5 text-[14px]">
            <LocalizedClientLink href="/cotizar" className="font-semibold text-[#FF8A47] hover:text-white"><TS>¿No tienes máquina? Un taller de HETNA te lo corta: pídele precio →</TS></LocalizedClientLink>
          </p>
          <h3 className="m-0 mt-5 text-[14px] font-semibold text-white"><TS>Más de</TS> <TS>{familia.nombre}</TS></h3>
          <nav aria-label="Diseños parecidos" className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{parecidos.map((o) => <TarjetaDiseno2D key={o.id} d={o} />)}</nav>
          <p className="m-0 mt-4 text-[14px]"><LocalizedClientLink href="/disenar/disenos-2d" className="font-semibold text-[#FF8A47] hover:text-white"><TS>Ver todos los diseños 2D →</TS></LocalizedClientLink></p>
        </div>
      </section>
    </>
  )
}
