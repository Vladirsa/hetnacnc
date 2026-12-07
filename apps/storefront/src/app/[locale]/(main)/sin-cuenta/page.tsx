import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import PaginaInfo from "@/components/hetna/PaginaInfo"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { retrieveCustomer } from "@/lib/data/customer"
import { ligaWhatsApp } from "@/lib/hetna/empresa"

// La campana «Mensajes» y «Cuenta» de la barra de abajo mandaban directo al
// inicio de sesión, sin explicar y sin salida para quien compró sin cuenta
// (ronda 4 con 20 celulares: Gaby, Lupita, Marisol). Aquí: entrar o crear
// cuenta, y lo que se puede hacer sin cuenta.

const metadataEs: Metadata = {
  title: "Tu cuenta",
  robots: { index: false, follow: false },
}

const DESTINOS = {
  mensajes: {
    titulo: "Tus mensajes con talleres",
    resumen: "Para ver y contestar los mensajes de los talleres entra a tu cuenta.",
    volver: "/mensajes",
  },
  cuenta: {
    titulo: "Tu cuenta",
    resumen: "Entra para ver tus compras, descargas, solicitudes y mensajes.",
    volver: "/user",
  },
} as const

const OPCION =
  "flex items-center justify-between gap-3 rounded-xl border border-[#E7E4DC] bg-white px-4 py-4 text-[15px] font-semibold text-[#142033] no-underline hover:border-[#C2560A]"

export default async function SinCuenta({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ para?: string }>
}) {
  const [{ locale }, { para }] = await Promise.all([params, searchParams])
  const d = para === "mensajes" ? DESTINOS.mensajes : DESTINOS.cuenta
  const user = await retrieveCustomer().catch(() => null)
  if (user) redirect(`/${locale}${d.volver}`)
  const volver = encodeURIComponent(`/${locale}${d.volver}`)

  return (
    <PaginaInfo etiqueta="Cuenta" titulo={d.titulo} resumen={d.resumen}>
      <div className="not-prose flex flex-col gap-3 sm:flex-row">
        <LocalizedClientLink
          href={`/login?volver=${volver}`}
          className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[#142033] px-5 text-[16px] font-bold text-white no-underline"
        >
          <TS>Entrar a mi cuenta</TS>
        </LocalizedClientLink>
        <LocalizedClientLink
          href={`/register?volver=${volver}`}
          className="flex min-h-12 flex-1 items-center justify-center rounded-xl border-2 border-[#142033] px-5 text-[16px] font-bold text-[#142033] no-underline"
        >
          <TS>Crear cuenta gratis</TS>
        </LocalizedClientLink>
      </div>

      <h2><TS>¿Compraste sin cuenta?</TS></h2>
      <p><TS>Puedes hacer esto sin entrar:</TS></p>
      <div className="not-prose grid gap-3 sm:grid-cols-2">
        <LocalizedClientLink href="/rastrear" className={OPCION}>
          <span><TS>Rastrear mi pedido</TS></span>
          <span aria-hidden="true">→</span>
        </LocalizedClientLink>
        <LocalizedClientLink href="/devoluciones" className={OPCION}>
          <span><TS>Devoluciones y reembolsos</TS></span>
          <span aria-hidden="true">→</span>
        </LocalizedClientLink>
        <LocalizedClientLink href="/contacto" className={OPCION}>
          <span><TS>Contacto</TS></span>
          <span aria-hidden="true">→</span>
        </LocalizedClientLink>
        <a href={ligaWhatsApp("Hola HETNA CNC, tengo una duda.")} target="_blank" rel="noopener noreferrer" className={OPCION}>
          <span><TS>Escribir por WhatsApp</TS></span>
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </PaginaInfo>
  )
}

// Título y descripción en el idioma de la página (src/i18n/servidor.ts)
export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
