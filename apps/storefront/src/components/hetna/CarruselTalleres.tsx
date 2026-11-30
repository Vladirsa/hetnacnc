// Carrusel de talleres en el inicio (pedido de Vlado, 30 nov 2026: «promocionar
// los talleres que se afilian»). Primero los fundadores y verificados; al final
// una tarjeta para que otro taller se afilie. Sin talleres, no se dibuja.
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listarTalleres, type Taller } from "@/lib/hetna/talleres"

import CarruselFila from "./CarruselFila"

const MAX = 16

const orden = (t: Taller) => (t.fundador ? 0 : 2) + (t.verificado ? 0 : 1)

function TarjetaTaller({ t }: { t: Taller }) {
  const lugar = [t.perfil?.ciudad, t.perfil?.estado].filter(Boolean).join(", ")
  return (
    <LocalizedClientLink
      href={`/talleres/${t.handle}`}
      className="group flex w-[200px] shrink-0 snap-start flex-col overflow-hidden rounded-[14px] border border-[#E7E4DC] bg-white no-underline transition hover:-translate-y-0.5 hover:border-[#C2560A] hover:shadow-lg"
    >
      <div className="relative h-[88px] bg-gradient-to-br from-[#142033] to-[#24406b]">
        {t.banner && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.banner} alt="" loading="lazy" width={200} height={88} className="absolute inset-0 h-full w-full object-cover opacity-80" />
        )}
        <div className="absolute -bottom-6 left-3 grid h-12 w-12 place-items-center overflow-hidden rounded-full border-2 border-white bg-[#F4F1EA] text-[16px] font-bold text-[#142033]">
          {t.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.logo} alt="" loading="lazy" width={48} height={48} className="h-full w-full object-cover" />
          ) : (
            (t.nombre || "?").slice(0, 1).toUpperCase()
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-7">
        <span className="line-clamp-2 text-[14px] font-bold leading-snug text-[#142033]">{t.nombre}</span>
        {lugar && <span className="text-[12px] text-[#6B6A63]">{lugar}</span>}
        <div className="mt-auto flex flex-wrap gap-1 pt-1">
          {t.fundador && <span className="rounded-md bg-[#FFF1E6] px-1.5 py-0.5 text-[11px] font-bold text-[#B34D07]"><TS>Fundador</TS></span>}
          {t.verificado && <span className="rounded-md bg-[#E8F5EC] px-1.5 py-0.5 text-[11px] font-bold text-[#1E7B3A]"><TS>✓ Verificado</TS></span>}
        </div>
      </div>
    </LocalizedClientLink>
  )
}

export default async function CarruselTalleres() {
  const talleres = (await listarTalleres().catch(() => [] as Taller[]))
    .filter((t) => t.handle && t.nombre)
    .reverse() // los más nuevos primero
    .sort((a, b) => orden(a) - orden(b))
    .slice(0, MAX)
  if (talleres.length < 2) return null
  return (
    <section className="px-4 py-4 lg:px-16">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display m-0 text-[20px] font-bold text-[#142033]"><TS>Talleres en HETNA</TS></h2>
          <p className="m-0 mt-0.5 text-[13px] text-[#6B6A63]"><TS>Talleres CNC de México que fabrican y venden aquí</TS></p>
        </div>
        <LocalizedClientLink href="/talleres" className="shrink-0 text-[13.5px] font-semibold text-[#B34D07] hover:underline">
          <TS>Ver todos →</TS>
        </LocalizedClientLink>
      </div>
      <CarruselFila>
        {talleres.map((t) => (
          <TarjetaTaller key={t.id} t={t} />
        ))}
        <LocalizedClientLink
          href="/talleres/unete"
          className="flex w-[200px] shrink-0 snap-start flex-col justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#C2560A] bg-[#FFF8F2] p-4 no-underline"
        >
          <span className="text-[15px] font-bold text-[#142033]"><TS>¿Tienes un taller CNC?</TS></span>
          <span className="text-[13px] text-[#40403A]"><TS>Regístrate gratis y recibe solicitudes de clientes de tu zona.</TS></span>
          <span className="text-[13px] font-bold text-[#B34D07]"><TS>Afiliar mi taller →</TS></span>
        </LocalizedClientLink>
      </CarruselFila>
    </section>
  )
}
