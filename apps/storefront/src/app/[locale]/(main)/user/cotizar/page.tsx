import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import { AsistenteCotizar } from "@/components/hetna/cotizador/AsistenteCotizar"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { retrieveCustomer } from "@/lib/data/customer"

export const dynamic = "force-dynamic"

const metadataEs: Metadata = {
  title: "Cotizar una pieza",
  description: "Contesta unas preguntas sencillas o sube tu archivo y recibe propuestas de talleres CNC verificados.",
  robots: { index: false, follow: false },
}

export default async function CotizarClientePage() {
  const customer = await retrieveCustomer()
  const nombre = customer ? [customer.first_name, customer.last_name].filter(Boolean).join(" ") : undefined

  return (
    <section className="pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold text-[#1B1B18]"><TS>Cotizar una pieza</TS></h1>
          <p className="mt-1 max-w-[640px] text-[15px] text-[#4A4943]">
            <TS>Contesta unas preguntas sencillas o sube tu archivo. Los talleres verificados te mandan su propuesta con precio y tú eliges.</TS>
          </p>
        </div>
        <LocalizedClientLink href="/user/solicitudes" className="text-sm font-semibold text-[#C2560A] hover:underline">
          <TS>Ver mis solicitudes →</TS>
        </LocalizedClientLink>
      </div>
      <div className="mt-6">
        <AsistenteCotizar emailInicial={customer?.email} nombreInicial={nombre} />
      </div>
    </section>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
