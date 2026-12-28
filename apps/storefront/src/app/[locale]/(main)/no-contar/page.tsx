import { TS } from "@/i18n/TS"
import type { Metadata } from "next"
import { cookies } from "next/headers"

import { metaEnIdioma } from "@/i18n/servidor"
import { COOKIE_NO_CONTAR } from "@/lib/hetna/no-contar"

// Para el equipo de HETNA: marca este aparato y sus visitas dejan de contarse
// (lib/hetna/no-contar.ts). La liga está en el panel, en «Resultados».
const metadataEs: Metadata = {
  title: "No contar mis visitas",
  robots: { index: false, follow: false },
}

async function cambiar(datos: FormData) {
  "use server"
  const c = await cookies()
  if (datos.get("contar") === "si") c.delete(COOKIE_NO_CONTAR)
  // 400 días: lo más que guardan los navegadores. Sin httpOnly: también la lee la página
  else c.set(COOKIE_NO_CONTAR, "1", { maxAge: 400 * 86400, path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" })
}

export default async function NoContarPage() {
  const marcado = (await cookies()).get(COOKIE_NO_CONTAR)?.value === "1"
  return (
    <main className="container pb-16">
      <div className="mx-auto max-w-[560px] py-8 lg:py-12">
        <h1 className="text-[26px] font-bold text-[#1B1B18] lg:text-[32px]"><TS>No contar mis visitas</TS></h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#4A4943]">
          <TS>Para el equipo de HETNA. Si trabajas en la página, marca aquí cada computadora y celular que uses: así los resultados sólo cuentan clientes.</TS>
        </p>
        <div role="status" className={`mt-6 rounded-[12px] p-4 text-[15px] font-semibold ${marcado ? "bg-[#E8F5EC] text-[#1A5B33]" : "bg-[#FFFAEB] text-[#5A3A12]"}`}>
          <TS>{marcado ? "✓ Listo: las visitas de este aparato ya no se cuentan." : "Las visitas de este aparato sí se cuentan."}</TS>
        </div>
        <form action={cambiar} className="mt-4">
          <input type="hidden" name="contar" value={marcado ? "si" : "no"} />
          <button className="min-h-[48px] w-full rounded-[10px] bg-[#C2560A] px-6 text-[15px] font-semibold text-white hover:bg-[#A84A08]">
            <TS>{marcado ? "Volver a contar este aparato" : "No contar este aparato"}</TS>
          </button>
        </form>
        <p className="mt-4 text-[13px] text-[#6B6A63]"><TS>Vale para este navegador. Si borras las cookies o usas otro navegador, vuelve a marcarlo.</TS></p>
      </div>
    </main>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
