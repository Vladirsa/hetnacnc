import { TS } from "@/i18n/TS"

import { JsonLd } from "@/components/hetna/JsonLd"
import { BarraComparar } from "@/components/hetna/maquinas/Comparar"
import { TarjetaMaquina } from "@/components/hetna/maquinas/TarjetaMaquina"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { migas } from "@/lib/hetna/schema"
import { rutaModelo, type CategoriaMaquina, type ResumenMaquina } from "@/lib/maquinas/datos"

const SITIO = "https://hetnacnc.com"

// Página de aterrizaje "Láser CO2 para regalos personalizados" o "Router CNC en Guadalajara":
// las máquinas de ese tipo que cumplen, con un texto corto y enlaces a la categoría.
export function ListadoLanding({ categoria, titulo, intro, maquinas, ruta, otras }: {
  categoria: CategoriaMaquina; titulo: string; intro: string; maquinas: ResumenMaquina[]; ruta: string
  otras: { texto: string; href: string }[]
}) {
  return (
    <main className="w-full bg-[#FAF9F6] pb-24">
      <JsonLd datos={migas([
        { nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Maquinaria CNC", ruta: `${SITIO}/mx/maquinas` },
        { nombre: categoria.nombre, ruta: `${SITIO}/mx/maquinas/${categoria.slug}` }, { nombre: titulo },
      ])} />
      {maquinas.length > 0 && (
        <JsonLd datos={{ "@context": "https://schema.org", "@type": "ItemList", name: titulo, url: `${SITIO}/mx${ruta}`,
          itemListElement: maquinas.slice(0, 30).map((m, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITIO}/mx${rutaModelo(m)}`, name: m.titulo })) }} />
      )}
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-6">
        <nav className="text-[13px] text-[#6B675C]">
          <LocalizedClientLink href="/maquinas" className="hover:text-[#B34D07]"><TS>Maquinaria CNC</TS></LocalizedClientLink> ›{" "}
          <LocalizedClientLink href={`/maquinas/${categoria.slug}`} className="hover:text-[#B34D07]"><TS>{categoria.nombre}</TS></LocalizedClientLink>
        </nav>
        <h1 className="font-display mt-2 text-[28px] font-bold text-[#142033] sm:text-[34px]"><TS>{titulo}</TS></h1>
        <p className="mt-1 max-w-[780px] text-[15px] text-[#40403A]"><TS>{intro}</TS></p>
        {maquinas.length ? (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {maquinas.map((m) => <TarjetaMaquina key={m.id} m={m} />)}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-[#D9D5CB] bg-white p-6 text-center">
            <p className="m-0 text-[16px] font-bold text-[#142033]"><TS>Todavía no hay máquinas aquí</TS></p>
            <p className="mt-2 text-[14px] text-[#40403A]"><TS>Mira todas las del mismo tipo o vuelve pronto: estamos sumando distribuidores y fabricantes.</TS></p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <LocalizedClientLink href={`/maquinas/${categoria.slug}`} className="rounded-full bg-[#142033] px-4 py-2 text-[13.5px] font-bold text-white"><TS>{`Ver todas: ${categoria.nombre}`}</TS></LocalizedClientLink>
          {otras.map((o) => (
            <LocalizedClientLink key={o.href} href={o.href} className="rounded-full border border-[#D9D5CB] bg-white px-4 py-2 text-[13.5px] text-[#40403A] hover:border-[#C2560A]"><TS>{o.texto}</TS></LocalizedClientLink>
          ))}
        </div>
      </div>
      <BarraComparar />
    </main>
  )
}
