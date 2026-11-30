// Lo que dicen los clientes, en el inicio (pedido de Vlado, 30 nov 2026):
// reseñas reales y moderadas de toda la tienda (4 y 5 estrellas) y una tira con
// las fotos que suben los compradores de sus piezas. Sin reseñas, no se dibuja.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { resenasRecientes } from "@/lib/resenas/acciones"

import CarruselFila from "./CarruselFila"

const Estrellas = ({ n }: { n: number }) => (
  <span aria-label={`${n} de 5 estrellas`} className="text-[14px] tracking-[1px] text-[#E8A317]">
    {"★★★★★".slice(0, Math.round(n))}
    <span className="text-[#D9D6CC]">{"★★★★★".slice(Math.round(n))}</span>
  </span>
)

export default async function ResenasInicio() {
  const [resenas, conFotos] = await Promise.all([resenasRecientes({ limite: 12 }), resenasRecientes({ limite: 16, conFotos: true })])
  if (!resenas.length && !conFotos.length) return null
  const fotos = conFotos.flatMap((r) => r.fotos.map((f) => ({ f, r }))).slice(0, 16)
  return (
    <section className="px-4 py-6 lg:px-16" aria-label="Opiniones de clientes">
      <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><TS>Lo que dicen nuestros clientes</TS></h2>
      <p className="m-0 mb-3 mt-0.5 text-[13px] text-[#6B6A63]"><TS>Opiniones de compras reales en HETNA</TS></p>
      {resenas.length > 0 && (
        <CarruselFila>
          {resenas.map((r) => (
            <LocalizedClientLink
              key={r.id}
              href={`/products/${r.producto.handle}`}
              className="flex w-[270px] shrink-0 snap-start flex-col gap-2 rounded-[14px] border border-[#E7E4DC] bg-white p-4 no-underline transition hover:border-[#C2560A]"
            >
              <Estrellas n={r.calificacion} />
              {r.comentario && <p className="m-0 line-clamp-4 text-[14px] leading-snug text-[#40403A]">“{r.comentario}”</p>}
              <div className="mt-auto flex items-center gap-2 pt-1">
                {r.producto.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.producto.thumbnail} alt="" width={36} height={36} loading="lazy" className="h-9 w-9 rounded-md object-cover" />
                )}
                <span className="line-clamp-2 text-[12.5px] font-semibold text-[#142033]">{r.producto.title}</span>
              </div>
            </LocalizedClientLink>
          ))}
        </CarruselFila>
      )}
      {fotos.length > 0 && (
        <>
          <h3 className="m-0 mb-2 mt-5 text-[15px] font-bold text-[#142033]"><TS>Fotos de nuestros clientes</TS></h3>
          <CarruselFila>
            {fotos.map(({ f, r }) => (
              <LocalizedClientLink key={f} href={`/products/${r.producto.handle}`} className="block shrink-0 snap-start overflow-hidden rounded-[12px] border border-[#E7E4DC]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/resena-foto/${f}`} alt={r.producto.title} width={160} height={160} loading="lazy" className="h-[160px] w-[160px] object-cover" />
              </LocalizedClientLink>
            ))}
          </CarruselFila>
        </>
      )}
    </section>
  )
}
