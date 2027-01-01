import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import RecuperarLiga from "@/components/hetna/taller/RecuperarLiga"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// "¿Perdiste tu liga?": para el cliente que mandó su solicitud sin cuenta y ya
// no encuentra el correo con la liga de sus propuestas.
const metadataEs: Metadata = {
  title: "Recupera la liga de tu solicitud",
  description: "Te mandamos otra vez la liga de tus solicitudes para que veas las propuestas de los talleres.",
  robots: { index: false, follow: true },
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}

export default function RecuperarPage() {
  return (
    <main className="mx-auto w-full max-w-[560px] px-4 pb-16 pt-10">
      <h1 className="text-2xl font-bold text-[#1F1F1B]">
        <TS>¿Perdiste la liga de tu solicitud?</TS>
      </h1>
      <p className="mb-6 mt-3 text-base text-[#40403A]">
        <TS>Escribe el correo con el que la mandaste y te enviamos otra vez la liga de cada solicitud. Ahí ves las propuestas de los talleres, las comparas y eliges.</TS>
      </p>
      <RecuperarLiga />
      <p className="mt-8 text-sm text-[#6B675C]">
        <TS>Para no volver a perderlas, crea tu cuenta con ese mismo correo: tus solicitudes aparecen en «Mis solicitudes».</TS>{" "}
        <LocalizedClientLink href="/user/solicitudes" className="font-semibold text-[#C2560A] hover:underline">
          <TS>Ir a Mis solicitudes</TS>
        </LocalizedClientLink>
      </p>
    </main>
  )
}
