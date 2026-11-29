import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { InvitaCafe } from "@/components/hetna/cafe/InvitaCafe"
import { OfertasHetna } from "@/components/hetna/cafe/OfertasHetna"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// "Invítanos un café": la tarjeta del donativo y la vuelta de Mercado Pago
// (?estado=gracias si se aprobó, ?estado=error si no). Sin indexar: es una
// página de paso (packages/api/src/lib/donativo-cafe.ts).
const metadataEs: Metadata = {
  title: "Invítanos un café",
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ estado?: string }> }

export default async function CafePagina({ searchParams }: Props) {
  const { estado } = await searchParams
  return (
    <main className="container py-10">
      <div className="mx-auto flex max-w-[620px] flex-col gap-5">
        {estado === "gracias" && (
          <div className="rounded-[16px] border border-[#BFE3C9] bg-[#EEF8F0] px-5 py-6 text-center" data-testid="cafe-gracias">
            <p className="m-0 text-[34px] leading-none" aria-hidden="true">☕</p>
            <h1 className="m-0 mt-2 text-[24px] font-extrabold text-[#1F5A2B]"><TS>¡Gracias por el café! Tu apoyo hace crecer HETNA.</TS></h1>
            <p className="m-0 mt-2 text-[14.5px] text-[#44433D]">
              <TS>Con tu donativo seguimos sumando herramientas y diseños gratis para la comunidad CNC.</TS>
            </p>
            <LocalizedClientLink href="/disenar" className="mt-4 inline-block rounded-full bg-[#C2560A] px-5 py-2.5 text-[14px] font-bold text-white hover:bg-[#A84A08]">
              <TS>Seguir diseñando</TS>
            </LocalizedClientLink>
          </div>
        )}
        {estado === "error" && (
          <p className="m-0 rounded-[12px] bg-[#FDECEA] px-4 py-3 text-[14px] text-[#B3261E]" data-testid="cafe-error">
            <TS>El pago no se completó. Si quieres, puedes intentarlo otra vez.</TS>
          </p>
        )}
        {estado !== "gracias" && (
          <>
            <h1 className="m-0 text-[26px] font-extrabold text-[#142033]"><TS>Invítanos un café</TS></h1>
            <InvitaCafe variante="tarjeta" />
          </>
        )}
        {/* Después del café (o de dar las gracias), lo que más le puede servir */}
        <OfertasHetna origen="diseno" />
      </div>
    </main>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
