// /mx/maquinas/<tipo>/<modelo> — página del modelo: fotos, precio más bajo y cuántos
// vendedores la ofrecen, caja de ofertas (comprar o cotizar con cada vendedor), ficha
// técnica completa y "compara con máquinas parecidas". Schema.org Product + AggregateOffer.
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import Image from "next/image"
import { permanentRedirect } from "next/navigation"
import { noExiste } from "@/lib/helpers/no-existe"

import { JsonLd } from "@/components/hetna/JsonLd"
import { CajaOfertas } from "@/components/hetna/maquinas/CajaOfertas"
import { CostoHora } from "@/components/hetna/maquinas/CostoHora"
import { Comunidad } from "@/components/hetna/maquinas/Comunidad"
import { BarraComparar, BotonComparar } from "@/components/hetna/maquinas/Comparar"
import { TarjetaMaquina } from "@/components/hetna/maquinas/TarjetaMaquina"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { migas } from "@/lib/hetna/schema"
import { areaTexto, modeloMaquina, mostrarValor, pesos } from "@/lib/maquinas/datos"

export const revalidate = 300
const SITIO = "https://hetnacnc.com"

type Props = { params: Promise<{ locale: string; categoria: string; modelo: string }> }

async function generateMetadataEs({ params }: Props): Promise<Metadata> {
  const { modelo } = await params
  const d = await modeloMaquina(modelo)
  if (!d) return {}
  const m = d.maquina
  const area = areaTexto(m.ficha)
  const vendedores = m.ofertas.length
  return {
    title: `${m.titulo}: precio${vendedores > 1 ? ` de ${vendedores} vendedores` : ""} y ficha técnica`,
    description: `${m.titulo}${area ? `, área ${area}` : ""}${m.precio ? `, desde ${pesos(m.precio)} MXN` : ""}. Ficha técnica completa, entrega, garantía e instalación. Compra protegido en HETNA o pide cotización.`,
    alternates: { canonical: `${SITIO}/mx/maquinas/${m.categoria}/${m.handle}` },
    openGraph: m.imagenes[0] ? { images: [{ url: m.imagenes[0] }] } : undefined,
  }
}
export async function generateMetadata(props: Props) {
  return metaEnIdioma(await generateMetadataEs(props))
}

export default async function ModeloMaquina({ params }: Props) {
  const { categoria, modelo, locale } = await params
  const d = await modeloMaquina(modelo)
  if (!d) noExiste()
  const m = d.maquina
  if (m.categoria !== categoria) permanentRedirect(`/${locale}/maquinas/${m.categoria}/${m.handle}`)
  const url = `${SITIO}/mx/maquinas/${m.categoria}/${m.handle}`
  const fotos = m.imagenes.length ? m.imagenes : m.thumbnail ? [m.thumbnail] : []
  const precios = m.ofertas.map((o) => o.precio).filter((x): x is number => x != null)
  const video = String(m.ficha.video || "")
  const idVideo = video.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1]
  const manual = String(m.ficha.manual_pdf || "")
  // En la tabla, la ficha sin los campos de media ni los vacíos
  const filas = d.campos.filter((c) => !["video", "manual_pdf"].includes(c.clave) && m.ficha[c.clave] != null && m.ficha[c.clave] !== "")

  return (
    <main className="w-full bg-[#FFFFFF] pb-24">
      <JsonLd datos={migas([
        { nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Maquinaria CNC", ruta: `${SITIO}/mx/maquinas` },
        { nombre: d.categoria.nombre, ruta: `${SITIO}/mx/maquinas/${m.categoria}` }, { nombre: m.titulo },
      ])} />
      <JsonLd datos={{
        "@context": "https://schema.org", "@type": "Product", name: m.titulo, url, image: fotos.slice(0, 6),
        description: m.descripcion || `${m.titulo} — ${d.categoria.nombre}`,
        brand: m.ficha.marca ? { "@type": "Brand", name: String(m.ficha.marca) } : undefined,
        model: m.ficha.modelo ? String(m.ficha.modelo) : undefined,
        itemCondition: m.ficha.condicion === "Nueva" || !m.ficha.condicion ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
        ...(d.comunidad?.calificacion ? {
          aggregateRating: { "@type": "AggregateRating", ratingValue: d.comunidad.calificacion.promedio, reviewCount: d.comunidad.calificacion.total, bestRating: 5, worstRating: 1 },
          review: d.comunidad.opiniones.slice(0, 5).map((o) => ({ "@type": "Review", author: { "@type": "Organization", name: o.taller }, reviewRating: { "@type": "Rating", ratingValue: o.estrellas, bestRating: 5 }, reviewBody: o.texto })),
        } : {}),
        ...(precios.length ? {
          offers: {
            "@type": "AggregateOffer", priceCurrency: "MXN", lowPrice: Math.min(...precios), highPrice: Math.max(...precios), offerCount: m.ofertas.length,
            availability: m.ofertas.some((o) => o.datos.disponibilidad === "En existencia") ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          },
        } : {}),
      }} />
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-6">
        <nav className="text-[13px] text-[#6B675C]">
          <LocalizedClientLink href="/maquinas" className="hover:text-[#B34D07]"><TS>Maquinaria CNC</TS></LocalizedClientLink> ›{" "}
          <LocalizedClientLink href={`/maquinas/${m.categoria}`} className="hover:text-[#B34D07]"><TS>{d.categoria.nombre}</TS></LocalizedClientLink>
        </nav>

        <div className="mt-3 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white">
              {fotos[0] ? <Image src={fotos[0]} alt={m.titulo} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-contain p-4" /> : <div className="flex h-full items-center justify-center text-[60px]">⚙️</div>}
            </div>
            {fotos.length > 1 && (
              <div className="mt-2 grid grid-cols-5 gap-2">
                {fotos.slice(1, 6).map((f, i) => (
                  <a key={i} href={f} target="_blank" rel="noopener" className="relative aspect-square overflow-hidden rounded-xl border border-[#E7E4DC] bg-white">
                    <Image src={f} alt={`${m.titulo} foto ${i + 2}`} fill sizes="120px" className="object-contain p-1.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            {m.etiquetas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {m.etiquetas.map((e) => (
                  <span key={e} className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${e === "Fabricado en México" ? "bg-[#1E7A52] text-white" : "bg-[#FFFFFF] text-[#40403A]"}`}>
                    {e === "Fabricado en México" ? "🇲🇽 " : ""}<TS>{e}</TS>
                  </span>
                ))}
              </div>
            )}
            <h1 className="font-display mt-2 text-[26px] font-bold leading-tight text-[#142033] sm:text-[32px]">{m.titulo}</h1>
            <p className="mt-1 text-[14px] text-[#6B675C]">
              {[m.ficha.subtipo, areaTexto(m.ficha), m.ficha.condicion !== "Nueva" ? m.ficha.condicion : null].filter(Boolean).map((x, i) => <span key={i}>{i > 0 && " · "}<TS>{String(x)}</TS></span>)}
            </p>
            <p className="mt-3 text-[13px] text-[#6B675C]"><TS>{m.ofertas.length > 1 ? "Desde" : "Precio"}</TS></p>
            <p className="m-0 text-[32px] font-extrabold text-[#142033]">{pesos(m.precio)} <span className="text-[14px] font-normal text-[#6B675C]">MXN</span></p>
            <div className="mt-2"><BotonComparar handle={m.handle} titulo={m.titulo} categoria={m.categoria} /></div>
            <div className="mt-4">
              <CajaOfertas ofertas={m.ofertas} campos={d.campos_oferta} productoId={m.id} titulo={m.titulo} />
            </div>
          </div>
        </div>

        <section className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Ficha técnica</TS></h2>
            <table className="mt-3 w-full overflow-hidden rounded-2xl border border-[#E7E4DC] bg-white text-[14px]">
              <tbody>
                {filas.map((c) => (
                  <tr key={c.clave} className="border-b border-[#EFECE4] last:border-0">
                    <th scope="row" className="w-[45%] px-4 py-2 text-left font-normal text-[#6B675C]"><TS>{c.nombre}</TS></th>
                    <td className="px-4 py-2 font-semibold text-[#142033]"><TS>{mostrarValor(c, m.ficha[c.clave])}</TS></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {manual && /^https?:\/\//.test(manual) && (
              <a href={manual} target="_blank" rel="noopener nofollow" className="mt-3 inline-block text-[14px] font-semibold text-[#B34D07] hover:underline">📄 <TS>Manual o ficha técnica del fabricante (PDF)</TS></a>
            )}
          </div>
          <div>
            {m.descripcion && (
              <>
                <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Descripción</TS></h2>
                <p className="mt-3 whitespace-pre-line text-[14.5px] leading-relaxed text-[#40403A]">{m.descripcion}</p>
              </>
            )}
            {idVideo && (
              <div className="mt-4 aspect-video overflow-hidden rounded-2xl border border-[#E7E4DC]">
                <iframe src={`https://www.youtube-nocookie.com/embed/${idVideo}`} title={`Video de ${m.titulo}`} loading="lazy" allowFullScreen className="h-full w-full" />
              </div>
            )}
          </div>
        </section>

        {!["refacciones", "accesorios", "software"].includes(m.categoria) && (
          <div className="mt-10"><CostoHora categoria={m.categoria} ficha={m.ficha} precio={m.precio} /></div>
        )}

        <div className="mt-10"><Comunidad productId={m.id} datos={d.comunidad} /></div>

        {d.parecidas.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display m-0 text-[22px] font-bold text-[#142033]"><TS>Compara con máquinas parecidas</TS></h2>
            <p className="mt-1 text-[14px] text-[#6B675C]"><TS>Del mismo tipo, con precio, potencia y área parecidos (±20 %).</TS></p>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {d.parecidas.map((p) => <TarjetaMaquina key={p.id} m={p} />)}
            </div>
          </section>
        )}
      </div>
      <BarraComparar />
    </main>
  )
}
