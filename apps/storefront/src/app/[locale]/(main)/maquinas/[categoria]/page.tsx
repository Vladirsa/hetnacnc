// /mx/maquinas/<tipo> — modelos de un tipo de máquina con filtros por facetas (salen de
// la ficha técnica: marca, potencia, área, controlador, ciudad, garantía…), orden y
// comparador. Los filtros van en la dirección (?marca=..&min_potencia_w=..): se pueden
// compartir y funcionan sin JavaScript.
import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { noExiste } from "@/lib/helpers/no-existe"

import { JsonLd } from "@/components/hetna/JsonLd"
import { BarraComparar } from "@/components/hetna/maquinas/Comparar"
import { TarjetaMaquina } from "@/components/hetna/maquinas/TarjetaMaquina"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { migas } from "@/lib/hetna/schema"
import { categoriaMaquinas, landingsDe, pesos, rutaModelo, type Faceta } from "@/lib/maquinas/datos"
import { CIUDADES } from "@/lib/seo/guias"

export const revalidate = 300
const SITIO = "https://hetnacnc.com"

type Props = { params: Promise<{ locale: string; categoria: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function generateMetadataEs({ params, searchParams }: Props): Promise<Metadata> {
  const { categoria } = await params
  const d = await categoriaMaquinas(categoria)
  if (!d) return {}
  const filtrada = Object.keys(await searchParams).length > 0
  return {
    // Ronda 14: sin modelos no se promete «precios y comparador»
    title: d.total ? `${d.categoria.nombre} en México: precios, fichas técnicas y comparador` : `${d.categoria.nombre} en México`,
    description: `Compara ${d.total || ""} ${d.categoria.nombre.toLowerCase()} de distribuidores y fabricantes mexicanos: ${d.categoria.descripcion} Precio, entrega, garantía e instalación de cada vendedor.`.replace(/\s+/g, " "),
    alternates: { canonical: `${SITIO}/mx/maquinas/${categoria}` },
    // Las combinaciones de filtros no se indexan (contenido repetido); la categoría sí, si tiene máquinas
    robots: filtrada || !d.total ? { index: false, follow: true } : { index: true, follow: true },
  }
}
export async function generateMetadata(props: Props) {
  return metaEnIdioma(await generateMetadataEs(props))
}

const ORDENES = [["", "Más recientes"], ["precio", "Precio: menor a mayor"], ["precio_desc", "Precio: mayor a menor"]] as const

export default async function CategoriaMaquinas({ params, searchParams }: Props) {
  const { categoria } = await params
  const sp = await searchParams
  const d = await categoriaMaquinas(categoria, sp)
  if (!d) noExiste()
  const valor = (k: string) => (Array.isArray(sp[k]) ? (sp[k] as string[]).join("|") : String(sp[k] || ""))
  const marcados = (k: string) => new Set(valor(k).split("|").filter(Boolean))
  const hayFiltros = Object.keys(sp).some((k) => k !== "orden" && valor(k))
  const url = `${SITIO}/mx/maquinas/${categoria}`
  // Enlaces a "para <uso>" y "en <ciudad>" (sólo sin filtros: es la lista completa)
  const landings = !hayFiltros ? landingsDe(d.maquinas, CIUDADES) : { etiquetas: [], ciudades: [] }

  return (
    <main className="w-full bg-[#FFFFFF] pb-24">
      <JsonLd datos={migas([{ nombre: "Inicio", ruta: `${SITIO}/mx` }, { nombre: "Maquinaria CNC", ruta: `${SITIO}/mx/maquinas` }, { nombre: d.categoria.nombre }])} />
      {d.maquinas.length > 0 && (
        <JsonLd datos={{
          "@context": "https://schema.org", "@type": "ItemList", name: d.categoria.nombre, url,
          itemListElement: d.maquinas.slice(0, 30).map((m, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITIO}/mx${rutaModelo(m)}`, name: m.titulo })),
        }} />
      )}
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-6">
        <nav className="text-[13px] text-[#6B675C]">
          <LocalizedClientLink href="/maquinas" className="hover:text-[#B34D07]"><TS>Maquinaria CNC</TS></LocalizedClientLink> › <span className="text-[#1B1B18]"><TS>{d.categoria.nombre}</TS></span>
        </nav>
        <h1 className="font-display mt-2 text-[28px] font-bold text-[#142033] sm:text-[34px]"><TS>{d.categoria.nombre}</TS></h1>
        <p className="mt-1 max-w-[760px] text-[15px] text-[#40403A]"><TS>{d.categoria.descripcion}</TS></p>

        <div className={`mt-6 grid gap-6 ${d.total ? "lg:grid-cols-[260px_1fr]" : ""}`}>
          {/* Ronda 15: con 0 modelos, filtros y "Aplicar" no sirven de nada */}
          <form method="get" hidden={!d.total} className="h-fit rounded-2xl border border-[#E7E4DC] bg-white p-4 text-[13.5px]">
            <div className="flex items-center justify-between">
              <p className="m-0 text-[15px] font-bold text-[#142033]"><TS>Filtros</TS></p>
              {hayFiltros && <LocalizedClientLink href={`/maquinas/${categoria}`} className="text-[12.5px] text-[#B34D07] hover:underline"><TS>Quitar filtros</TS></LocalizedClientLink>}
            </div>
            <label className="mt-3 block">
              <span className="text-[12.5px] font-semibold text-[#40403A]"><TS>Buscar</TS></span>
              <input name="q" defaultValue={valor("q")} placeholder="Marca o modelo" className="mt-1 w-full rounded-lg border border-[#D9D5CB] px-2.5 py-1.5" />
            </label>
            {d.facetas.map((f) => <BloqueFaceta key={f.clave} f={f} marcados={marcados(f.clave)} min={valor(`min_${f.clave}`)} max={valor(`max_${f.clave}`)} />)}
            <label className="mt-4 block">
              <span className="text-[12.5px] font-semibold text-[#40403A]"><TS>Ordenar</TS></span>
              <select name="orden" defaultValue={valor("orden")} className="mt-1 w-full rounded-lg border border-[#D9D5CB] px-2 py-1.5">
                {ORDENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </label>
            <button type="submit" className="mt-4 w-full rounded-lg bg-[#142033] py-2 text-[14px] font-bold text-white"><TS>Aplicar</TS></button>
          </form>

          <div>
            <p className="m-0 text-[13.5px] text-[#6B675C]">
              <TS>{`${d.maquinas.length} de ${d.total} ${d.total === 1 ? "modelo" : "modelos"}`}</TS>
            </p>
            {d.maquinas.length ? (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {d.maquinas.map((m) => <TarjetaMaquina key={m.id} m={m} />)}
              </div>
            ) : (
              <div className="mt-3 rounded-2xl border border-dashed border-[#D9D5CB] bg-white p-6 text-center">
                <p className="m-0 text-[16px] font-bold text-[#142033]"><TS>{d.total ? "Ninguna máquina cumple esos filtros" : "Todavía no hay máquinas de este tipo"}</TS></p>
                <p className="mt-2 text-[14px] text-[#40403A]">
                  <TS>{d.total ? "Quita algún filtro para ver más." : "Estamos sumando distribuidores y fabricantes. Si vendes este tipo de máquina, publícala gratis."}</TS>
                </p>
                {!d.total && (
                  <div className="mt-3 flex flex-wrap justify-center gap-3">
                    <LocalizedClientLink href="/cotizar" className="inline-flex min-h-[44px] items-center rounded-lg bg-[#C2560A] px-4 text-[14px] font-bold text-white"><TS>Mientras: cotiza tu pieza con un taller</TS></LocalizedClientLink>
                    <LocalizedClientLink href="/maquinas/vender" className="inline-flex min-h-[44px] items-center rounded-lg border border-[#142033] px-4 text-[14px] font-bold text-[#142033]"><TS>Vendo máquinas: publicar</TS></LocalizedClientLink>
                  </div>
                )}
              </div>
            )}
            {(landings.etiquetas.length > 0 || landings.ciudades.length > 0) && (
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {landings.etiquetas.length > 0 && (
                  <div>
                    <p className="m-0 text-[14px] font-bold text-[#142033]"><TS>Por uso y material</TS></p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {landings.etiquetas.map((e) => (
                        <LocalizedClientLink key={e.slug} href={`/maquinas/${categoria}/para/${e.slug}`} className="rounded-full border border-[#D9D5CB] bg-white px-3 py-1 text-[13px] text-[#40403A] hover:border-[#C2560A]">
                          <TS>{e.etiqueta}</TS> <span className="text-[#9A968C]">{e.total}</span>
                        </LocalizedClientLink>
                      ))}
                    </div>
                  </div>
                )}
                {landings.ciudades.length > 0 && (
                  <div>
                    <p className="m-0 text-[14px] font-bold text-[#142033]"><TS>Por ciudad</TS></p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {landings.ciudades.map((c) => (
                        <LocalizedClientLink key={c.slug} href={`/maquinas/${categoria}/en/${c.slug}`} className="rounded-full border border-[#D9D5CB] bg-white px-3 py-1 text-[13px] text-[#40403A] hover:border-[#C2560A]">
                          <TS>{`En ${c.nombre}`}</TS> <span className="text-[#9A968C]">{c.total}</span>
                        </LocalizedClientLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <BarraComparar />
    </main>
  )
}

function BloqueFaceta({ f, marcados, min, max }: { f: Faceta; marcados: Set<string>; min: string; max: string }) {
  if (f.tipo === "rango") {
    const fmt = (n: number) => (f.clave === "precio" ? pesos(n) : `${n.toLocaleString("es-MX")}${f.unidad ? ` ${f.unidad}` : ""}`)
    return (
      <fieldset className="mt-4 border-0 p-0">
        <legend className="text-[12.5px] font-semibold text-[#40403A]"><TS>{f.nombre}</TS></legend>
        <div className="mt-1 flex items-center gap-1.5">
          <input name={`min_${f.clave}`} defaultValue={min} inputMode="decimal" placeholder={fmt(f.min)} className="w-full rounded-lg border border-[#D9D5CB] px-2 py-1.5 text-[13px]" aria-label={`${f.nombre} mínimo`} />
          <span className="text-[#6B675C]">–</span>
          <input name={`max_${f.clave}`} defaultValue={max} inputMode="decimal" placeholder={fmt(f.max)} className="w-full rounded-lg border border-[#D9D5CB] px-2 py-1.5 text-[13px]" aria-label={`${f.nombre} máximo`} />
        </div>
      </fieldset>
    )
  }
  if (!f.valores.length) return null
  return (
    <fieldset className="mt-4 border-0 p-0">
      <legend className="text-[12.5px] font-semibold text-[#40403A]"><TS>{f.nombre}</TS></legend>
      <div className="mt-1 flex max-h-[180px] flex-col gap-1 overflow-auto">
        {f.valores.map((v) => (
          <label key={v.valor} className="flex items-center gap-2">
            <input type="checkbox" name={f.clave} value={v.valor} defaultChecked={marcados.has(v.valor)} />
            <span><TS>{v.valor}</TS></span>
            <span className="ml-auto text-[12px] text-[#9A968C]">{v.total}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
