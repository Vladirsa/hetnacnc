// Sello «Taller en la red HETNA CNC» (plan SEO del 5 dic 2026).
//
// La autoridad del dominio es muy baja (Semrush: 2 de 100) y es la razón
// principal de que «taller cnc» o «servicio de corte láser» salgan en la página
// 4-7 de Google. Cada taller de la red que pega este sello en su página web
// enlaza a su perfil de HETNA: un enlace real, de un negocio real del mismo
// giro, que es justo lo que Google cuenta.
//
// /mx/talleres/sello?taller=<handle> arma el código con la liga a su perfil.
import type { Metadata } from "next"

import { metaEnIdioma } from "@/i18n/servidor"
import { TS } from "@/i18n/TS"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { listarTalleres } from "@/lib/hetna/talleres"

const metadataEs: Metadata = {
  title: "Sello de taller en la red HETNA CNC para tu página web",
  description: "Pon el sello de HETNA CNC en la página web o el Facebook de tu taller: tus clientes ven que estás en la red y llegan a tu perfil para pedirte cotización.",
  alternates: { canonical: "https://hetnacnc.com/mx/talleres/sello" },
}

export default async function SelloPage({ searchParams }: { searchParams: Promise<{ taller?: string }> }) {
  const sp = await searchParams
  const handle = String(sp.taller || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 80)
  const taller = handle ? (await listarTalleres().catch(() => [])).find((t) => t.handle === handle) : null
  const destino = taller ? `https://hetnacnc.com/mx/talleres/${taller.handle}` : "https://hetnacnc.com/mx/talleres"
  const nombre = taller?.nombre || ""
  const codigo = `<a href="${destino}" title="${nombre ? `${nombre} en ` : ""}HETNA CNC: talleres CNC en México" target="_blank" rel="noopener"><img src="https://hetnacnc.com/sello-hetna.svg" alt="Taller en la red HETNA CNC" width="200" height="64" style="border:0"></a>`
  return (
    <main className="mx-auto w-full max-w-[860px] px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-[#C2560A]"><TS>Para talleres</TS></p>
      <h1 className="mt-1 text-3xl font-extrabold text-[#142033]"><TS>Sello de la red HETNA CNC para tu página</TS></h1>
      <p className="mt-2 text-[#44433D]">
        <TS>Pega el sello en tu página web, tu tienda en línea o tu blog. Tus clientes ven que estás en la red de talleres de HETNA y con un clic llegan a tu perfil para pedirte cotización.</TS>
      </p>

      <div className="mt-6 flex items-center gap-6 rounded-2xl border border-[#E7E4DC] bg-white p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sello-hetna.svg" alt="Taller en la red HETNA CNC" width={200} height={64} />
        <p className="text-sm text-[#6B675C]">
          <TS>{taller ? `Este sello lleva al perfil de ${nombre}.` : "Entra desde tu panel (Perfil público del taller) para que el sello lleve directo a tu perfil."}</TS>
        </p>
      </div>

      <h2 className="mt-8 text-xl font-extrabold text-[#142033]"><TS>Código para copiar</TS></h2>
      <p className="mt-1 text-sm text-[#6B675C]"><TS>Cópialo y pégalo en tu página donde quieras que salga (por ejemplo, al pie de página).</TS></p>
      <textarea readOnly rows={5} value={codigo} className="mt-3 w-full rounded-xl border border-[#D9D5C9] bg-[#FAF9F5] p-3 font-mono text-xs text-[#142033]" />

      <h2 className="mt-8 text-xl font-extrabold text-[#142033]"><TS>¿Sin página web?</TS></h2>
      <ul className="mt-2 list-disc pl-5 text-sm leading-relaxed text-[#44433D]">
        <li><TS>Facebook o Instagram: pon la liga de tu perfil de HETNA en la información de tu página.</TS></li>
        <li><TS>Perfil de Empresa en Google: agrega la liga de tu perfil de HETNA como sitio de citas o en tus publicaciones.</TS></li>
        <li><TS>WhatsApp Business: ponla en la descripción de tu negocio.</TS></li>
      </ul>
      <p className="mt-2 break-all font-mono text-sm text-[#142033]">{destino}</p>

      {!taller && (
        <LocalizedClientLink href="/talleres/unete" className="mt-8 inline-block rounded-xl bg-[#C2560A] px-6 py-3 font-semibold text-white hover:brightness-110">
          <TS>¿Aún no estás en la red? Registra tu taller gratis</TS>
        </LocalizedClientLink>
      )}
    </main>
  )
}

export async function generateMetadata() {
  return metaEnIdioma(metadataEs)
}
