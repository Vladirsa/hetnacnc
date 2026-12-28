import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { GeneradorCajas } from "@/components/hetna/disenar/GeneradorCajas"
import { VistaPreviaSinCuenta } from "@/components/hetna/estudio/VistaPreviaSinCuenta"
import { JsonLd } from "@/components/hetna/JsonLd"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { idiomaServidor, metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import { retrieveCustomer } from "@/lib/data/customer"
import { rutaArchivo, type EsquemaCajas } from "@/lib/hetna/cajas"
import { cajaConocida, esquemaCaja, listarCajas } from "@/lib/hetna/cajas-datos"
import { cajaEnIngles, esquemaEnIngles, tieneIngles } from "@/lib/hetna/cajas-en-ingles"
import { migas } from "@/lib/hetna/schema"
import { metaCaja } from "@/lib/seo/cajas"
import { alternativas, datosEnIdioma } from "@/lib/seo/paginas-en-ingles"

// Una caja de Boxes.py abierta dentro del 2D Studio (pantalla completa, con
// la barra de los estudios), igual que la caja con juntas. Misma URL que antes.
// Abajo, en el HTML del servidor: qué es, qué medidas se cambian y las parecidas.
const SITIO = "https://hetnacnc.com"

type Props = { params: Promise<{ locale: string; generador: string }> }

// Lee la sesión (la caja se usa con cuenta): se arma al momento
export const dynamic = "force-dynamic"

/** La caja en el idioma de la página. */
const leer = async (id: string) => {
  const [e, idioma] = await Promise.all([esquemaCaja(id), idiomaServidor()])
  return { e: e && idioma === "en" ? esquemaEnIngles(e) : e, idioma }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { generador, locale } = await params
  const { e, idioma } = await leer(generador)
  if (!e) return {}
  const { title, description } = metaCaja(e, idioma === "en" && tieneIngles(e.id) ? "en" : "es")
  // /mx y /us son cada una su página principal (lib/seo/paginas-en-ingles.ts)
  const alternates = alternativas(`/disenar/cajas/${e.id}`, locale, tieneIngles(e.id))
  return metaEnIdioma({
    title,
    description,
    alternates,
    openGraph: { type: "website", locale: "es_MX", siteName: "HETNA CNC", title, description, url: alternates.canonical },
    twitter: { card: "summary", title, description },
  })
}

const datos = (e: EsquemaCajas) => {
  const url = `${SITIO}/mx/disenar/cajas/${e.id}`
  return [
    {
      "@context": "https://schema.org", "@type": "CreativeWork", "@id": `${url}#diseno`, name: e.nombre, description: e.descripcion || e.nombre, url,
      encodingFormat: ["image/vnd.dxf", "image/svg+xml", "application/pdf"], isAccessibleForFree: true, inLanguage: "es-MX",
      // El motor es de Boxes.py; HETNA pone la página y la conexión con talleres
      isBasedOn: "https://github.com/florianfesti/boxes",
      provider: { "@type": "Organization", "@id": `${SITIO}/#organization`, name: "HETNA CNC", url: SITIO },
    },
    migas([{ nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Diseñar", ruta: `${SITIO}/mx/disenar` }, { nombre: "Cajas", ruta: `${SITIO}/mx/disenar/cajas` }, { nombre: e.nombre }]),
  ]
}

export default async function PaginaCaja({ params }: Props) {
  const { generador, locale } = await params
  // Ronda 8: las cajas son gratis y se descargan sin cuenta; sin sesión sólo
  // se sugiere crearla para guardar diseños.
  const [{ e, idioma }, cliente, { generadores }] = await Promise.all([leer(generador), retrieveCustomer().catch(() => null), listarCajas()])
  if (!e) {
    if (cajaConocida(generador)) throw new Error(`El servicio de cajas no contestó (${generador})`)
    notFound()
  }
  const parecidas = generadores.filter((g) => g.grupo === e.grupo && g.id !== e.id)
  // siempre diez, empezando por las que siguen a ésta: así todas reciben ligas
  const desde = generadores.filter((g) => g.grupo === e.grupo).findIndex((g) => g.id === e.id)
  const diez = [...parecidas.slice(desde), ...parecidas.slice(0, desde)].slice(0, 10).map((g) => (idioma === "en" ? cajaEnIngles(g) : g))
  return (
    <>
      <JsonLd datos={datosEnIdioma(datos(e), locale, tieneIngles(e.id))} />
      {!cliente && <VistaPreviaSinCuenta locale={locale} ruta={`/disenar/cajas/${e.id}`} />}
      <GeneradorCajas esquema={e} locale={locale} />
      <section aria-labelledby="acerca-caja" className="border-t border-[#2B3648] bg-[#0D1015] px-4 py-6 text-[#C9CED6] lg:px-8">
        <div className="mx-auto max-w-[1080px]">
          <h2 id="acerca-caja" className="m-0 text-[16px] font-semibold text-white">{e.nombre}</h2>
          <p className="m-0 mt-1.5 text-[14px] leading-relaxed">
            {(e.descripcion || e.nombre).replace(/[.\s]+$/, "")}. <TS>Las uniones se ajustan solas al espesor de tu material y al kerf de tu láser. Descargar el DXF, SVG o PDF es gratis.</TS>
          </p>
          <h3 className="m-0 mt-4 text-[14px] font-semibold text-white"><TS>Lo que puedes cambiar</TS></h3>
          <ul className="m-0 mt-1.5 list-disc pl-5 text-[14px] leading-relaxed">
            {e.grupos.map((g) => (
              <li key={g.titulo}><span className="font-semibold text-white">{g.titulo}</span>: {g.args.map((a) => a.etiqueta).join(" · ")}</li>
            ))}
          </ul>
          <p className="m-0 mt-3 text-[14px]">
            <LocalizedClientLink href="/cotizar" className="font-semibold text-[#FF8A47] hover:text-white"><TS>¿No tienes máquina? Un taller de HETNA te lo corta: pídele precio →</TS></LocalizedClientLink>
          </p>
          {diez.length > 0 && (
            <>
              <h3 className="m-0 mt-5 text-[14px] font-semibold text-white"><TS>Cajas y diseños parecidos</TS></h3>
              <ul className="m-0 mt-2 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
                {diez.map((g) => (
                  <li key={g.id}>
                    <LocalizedClientLink href={`/disenar/cajas/${g.id}`} className="flex h-full flex-col overflow-hidden rounded-[12px] border border-[#2B3648] bg-[#121923] hover:border-[#FF6A1A]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={rutaArchivo(locale, "miniatura", g.id)} alt="" width={200} height={100} loading="lazy" className="h-[100px] w-full object-cover" />
                      <span className="p-2 text-[13px] font-semibold leading-snug text-white">{g.nombre}</span>
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="m-0 mt-4 text-[14px]"><LocalizedClientLink href="/disenar/cajas" className="font-semibold text-[#FF8A47] hover:text-white"><TS>Ver todas las cajas →</TS></LocalizedClientLink></p>
        </div>
      </section>
    </>
  )
}
