import { TS } from "@/i18n/TS"

// Grupo y canal de WhatsApp de HETNA. Las ligas se cambian en el panel
// (Marketing → Configuración → Grupo y canal de WhatsApp); sin ligas no sale nada.
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"

async function ligas(): Promise<{ grupo: string; canal: string }> {
  try {
    const r = await fetch(`${MEDUSA_BACKEND_URL}/store/hetna-social/comunidad`, {
      headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string },
      next: { revalidate: 300 },
    })
    const d = r.ok ? await r.json() : null
    return { grupo: d?.grupo || "", canal: d?.canal || "" }
  } catch {
    return { grupo: "", canal: "" }
  }
}

const BTN = "inline-flex items-center justify-center rounded-xl px-5 py-3 font-semibold hover:brightness-110"

export async function ComunidadWhatsapp() {
  const { grupo, canal } = await ligas()
  if (!grupo && !canal) return null
  return (
    <section className="mt-12 rounded-2xl border border-[#E7E4DC] bg-white p-5 sm:p-6" data-testid="comunidad-whatsapp">
      <h2 className="text-xl font-extrabold text-[#142033]"><TS>Comunidad HETNA en WhatsApp</TS></h2>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:gap-8">
        {grupo && (
          <div className="flex-1">
            <p className="text-[15px] text-[#44433D]"><TS>En el grupo compartimos trabajos que buscan taller y resolvemos dudas de CNC.</TS></p>
            <a href={grupo} target="_blank" rel="noopener noreferrer nofollow" className={`${BTN} mt-3 bg-[#0B6B3A] text-white`}><TS>Únete al grupo</TS></a>
            <p className="mt-2 text-[13px] text-[#6B675C]"><TS>Los demás miembros del grupo pueden ver tu número.</TS></p>
          </div>
        )}
        {canal && (
          <div className="flex-1">
            <p className="text-[15px] text-[#44433D]"><TS>En el canal publicamos videos, consejos y ofertas de HETNA.</TS></p>
            <a href={canal} target="_blank" rel="noopener noreferrer nofollow" className={`${BTN} mt-3 border border-[#0B6B3A] text-[#0B6B3A]`}><TS>Seguir el canal</TS></a>
          </div>
        )}
      </div>
    </section>
  )
}
