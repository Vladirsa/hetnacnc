import type { Metadata } from "next"
import { TS } from "@/i18n/TS"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { PROGRAMAS } from "@/lib/seo/programas"

// /mx/programas — índice de las herramientas de diseño y CAM (antes daba 404:
// sólo existían las páginas de cada programa).
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Programas gratis para CNC en el navegador | HETNA CNC",
  description: "Diseña cocinas, muebles de melamina, molduras y genera G-code en línea, sin instalar nada.",
  alternates: { canonical: "https://hetnacnc.com/mx/programas" },
}

export default function ProgramasPage() {
  return (
    <main className="bg-white">
      <section className="container py-10 md:py-14">
        <h1 className="text-[30px] font-bold leading-tight text-[#0E2A5C] md:text-[42px]"><TS>Programas para CNC en tu navegador</TS></h1>
        <p className="mt-3 max-w-[720px] text-[17px] text-[#40403A]"><TS>Escoge la herramienta que necesitas. Todas abren en el navegador, sin instalar nada.</TS></p>
        <ul className="mt-8 grid gap-4 p-0 md:grid-cols-2">
          {PROGRAMAS.map((p) => (
            <li key={p.slug} className="list-none rounded-[14px] border border-[#E7E4DC] bg-[#FAF8F4] p-5">
              <h2 className="text-[19px] font-bold text-[#1B1B18]"><TS>{p.herramienta.nombre}</TS></h2>
              <p className="mt-1 text-[15px] text-[#4A4943]"><TS>{p.meta}</TS></p>
              <div className="mt-3 flex flex-wrap gap-4">
                <LocalizedClientLink href={p.herramienta.href} className="inline-flex min-h-[44px] items-center rounded-[10px] bg-[#C2560A] px-4 font-bold text-white"><TS>{p.herramienta.boton}</TS></LocalizedClientLink>
                <LocalizedClientLink href={`/programas/${p.slug}`} className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Cómo funciona</TS></LocalizedClientLink>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-8"><LocalizedClientLink href="/muebles-para-carpinteros" className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Muebles para carpinteros: del 3D al presupuesto y al corte</TS></LocalizedClientLink></p>
        <p className="mt-1"><LocalizedClientLink href="/herramientas-cnc" className="inline-flex min-h-[44px] items-center font-semibold text-[#B34D07] underline"><TS>Ver todas las herramientas CNC</TS></LocalizedClientLink></p>
      </section>
    </main>
  )
}
