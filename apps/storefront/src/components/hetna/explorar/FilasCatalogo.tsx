// Filas por sección en /categories (opción C, 29 nov 2026). Sólo en la vista
// inicial (pestaña Todo, sin búsqueda ni filtros): una fila por tipo con
// "Ver todos" para que se vea todo lo que hay, incluidos los planos de la
// biblioteca (que no son productos de la tienda). Las secciones sin nada no salen.
import type { HttpTypes } from "@medusajs/types"

import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ProductCard } from "@/components/organisms/ProductCard/ProductCard"
import { paraTarjeta } from "@/lib/helpers/tarjeta-producto"
import { cajasRuedas, svgArmado } from "@/lib/planos/dibujo"
import { medidasGenerales } from "@/lib/planos/calculo"
import type { Plano } from "@/lib/planos/modelos"

const POR_FILA = 5

function Encabezado({ titulo, n, href, ver }: { titulo: string; n: number; href: string; ver: string }) {
  return (
    <div className="mb-4 mt-10 flex items-end justify-between gap-3">
      <h2 className="font-display m-0 text-[22px] font-bold leading-tight tracking-[-0.01em] text-[#142033] sm:text-[26px]">
        <TS>{titulo}</TS> <span className="ml-1 align-middle font-mono text-[13px] font-normal text-[#6B6A63]"><TS>{n}</TS></span>
      </h2>
      <LocalizedClientLink href={href} className="shrink-0 text-[14px] font-bold text-[#B34D07] hover:underline">
        <TS>{ver}</TS> →
      </LocalizedClientLink>
    </div>
  )
}

const REJILLA = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5"

function FilaProductos({ titulo, productos, total, href, ver }: { titulo: string; productos: HttpTypes.StoreProduct[]; total: number; href: string; ver: string }) {
  if (!productos.length) return null
  return (
    <section aria-label={titulo}>
      <Encabezado titulo={titulo} n={total} href={href} ver={ver} />
      <ul className={REJILLA}>
        {productos.slice(0, POR_FILA).map((p) => (
          <li key={p.id} className="min-w-0">
            <ProductCard product={paraTarjeta(p)} className="h-full w-full min-w-0 lg:w-full" />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function FilasCatalogo({
  planos,
  disenos,
  medida,
  productos,
}: {
  planos: Plano[]
  disenos: { lista: HttpTypes.StoreProduct[]; total: number }
  medida: { lista: HttpTypes.StoreProduct[]; total: number }
  productos: { lista: HttpTypes.StoreProduct[]; total: number }
}) {
  return (
    <div data-testid="filas-catalogo">
      {planos.length > 0 && (
        <section aria-label="Planos de muebles para armar">
          <Encabezado titulo="Planos de muebles para armar" n={planos.length} href="/planos" ver={`Ver los ${planos.length} planos`} />
          <ul className={REJILLA}>
            {planos.slice(0, POR_FILA).map((pl) => {
              const m = medidasGenerales(pl)
              return (
                <li key={pl.slug} className="min-w-0">
                  <LocalizedClientLink href={`/planos/${pl.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E7E4DC] bg-white hover:border-[#B34D07]">
                    <span
                      aria-hidden
                      className="flex h-[170px] items-center justify-center bg-[#F6F1E7] p-3 [&_svg]:max-h-full [&_svg]:w-auto"
                      dangerouslySetInnerHTML={{ __html: svgArmado(pl.piezas, pl.nombre, cajasRuedas(pl.piezas, pl.ruedas)) }}
                    />
                    <span className="flex flex-1 flex-col gap-1 p-3.5">
                      <span className="text-[14.5px] font-bold leading-snug text-[#142033] group-hover:text-[#B34D07]"><TS>{pl.nombre}</TS></span>
                      <span className="font-mono text-[11.5px] text-[#6B6A63]">
                        <TS>{m.ancho}</TS> × <TS>{m.fondo}</TS> × <TS>{m.alto}</TS> <TS>mm</TS>
                      </span>
                      <span className="mt-auto flex items-center justify-between pt-2">
                        <span className="text-[15px] font-bold text-[#B34D07]"><TS>Gratis</TS></span>
                        <span className="rounded-md bg-[#FFF1E6] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#B34D07]"><TS>PDF y DXF</TS></span>
                      </span>
                    </span>
                  </LocalizedClientLink>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <FilaProductos titulo="Diseños DXF y STL" productos={disenos.lista} total={disenos.total} href="/categories?tipo=disenos" ver={`Ver los ${disenos.total} diseños`} />
      <FilaProductos titulo="Fabricación a tu medida y servicios" productos={medida.lista} total={medida.total} href="/categories?tipo=medida" ver={medida.total === 1 ? "Ver 1 →" : `Ver los ${medida.total}`} />
      <FilaProductos titulo="Herramientas, materiales y máquinas" productos={productos.lista} total={productos.total} href="/categories?tipo=productos" ver="Ver todos" />
    </div>
  )
}
