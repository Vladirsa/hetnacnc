"use client"

// La tarjeta de un diseño 2D. Va aparte del catálogo para que la página de un diseño no baje los
// textos de todos. Sin precarga: son tantas ligas que cada visita pediría más de cien páginas.
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { T } from "@/components/hetna/i18n/Idioma"
import type { MetaDiseno } from "@/lib/generador/disenos2d/catalogo"
import type { ProcesoCorte } from "@/lib/generador/procesoCorte"

const CORTO: Record<ProcesoCorte, string> = { co2: "Láser", fibra: "Fibra", router: "Router", plasma: "Plasma", "3d": "3D" }

export function TarjetaDiseno2D({ d, primera = false }: { d: MetaDiseno; primera?: boolean }) {
  return (
    <LocalizedClientLink prefetch={false} href={`/disenar/disenos-2d/${d.id}`} className="group flex flex-col overflow-hidden rounded-[14px] border border-[#2B3648] bg-[#141B26] transition hover:border-[#F28A3C] focus-visible:border-[#F28A3C]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/img/disenos-2d/${d.id}.webp`} alt="" width={400} height={300} loading={primera ? "eager" : "lazy"} decoding="async" className="aspect-[4/3] w-full bg-[#F4F2EC] object-contain" />
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-[14px] font-bold leading-tight text-white"><T>{d.nombre}</T></span>
        <span className="text-[12.5px] leading-snug text-[#8A97AB]"><T>{d.texto}</T></span>
        <span className="mt-auto flex flex-wrap gap-1 pt-1.5">
          {d.maquinas.map((m) => <span key={m} className="rounded-[5px] bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-[#C9D2E0]"><T>{CORTO[m]}</T></span>)}
        </span>
      </span>
    </LocalizedClientLink>
  )
}
