import { TS } from "@/i18n/TS"
import type { Metadata } from "next"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// Ronda 20 (gaby): «Soy taller: quiero cotizar» abría el panel del vendedor
// en blanco y terminaba en su login sin explicar nada.
export const metadata: Metadata = {
  title: "Cotizar trabajos como taller | HETNA CNC",
}

export default function SoyTaller() {
  return (
    <main className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-[26px] font-bold text-[#142033]">
        <TS>Para cotizar trabajos necesitas tu cuenta de taller</TS>
      </h1>
      <p className="mt-3 text-[#4A4740]">
        <TS>Los talleres registrados en HETNA reciben las solicitudes de clientes y envían sus propuestas desde su panel. Registrarte es gratis.</TS>
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <LocalizedClientLink
          href="/talleres/unete#registro"
          className="min-h-[44px] rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110"
        >
          <TS>Registrar mi taller</TS>
        </LocalizedClientLink>
        {/* El panel del taller no vive bajo /mx: va sin LocalizedClientLink. */}
        <a
          href="/seller/solicitudes"
          className="min-h-[44px] rounded-xl border border-[#D9D5C9] px-6 py-3 font-semibold text-[#142033]"
        >
          <TS>Ya tengo cuenta: iniciar sesión</TS>
        </a>
        <LocalizedClientLink
          href="/trabajos"
          className="min-h-[44px] rounded-xl px-6 py-3 font-semibold text-[#142033] underline"
        >
          <TS>← Volver a los trabajos</TS>
        </LocalizedClientLink>
      </div>
    </main>
  )
}
