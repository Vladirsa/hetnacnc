// HETNA Panel → Más: las páginas que no caben en la barra de abajo del celular.
import { TS } from "@/i18n/TS"
import { redirect } from "next/navigation"

import { Tarjeta } from "@/components/hetna/panel/ui"
import { PAGINAS, puede } from "@/lib/panel/roles"
import { usuarioPanel } from "@/lib/panel/sesion"

export default async function PanelMas({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const u = await usuarioPanel()
  if (!u) redirect(`/${locale}/panel/entrar`)
  const SITIO = (process.env.NEXT_PUBLIC_BASE_URL || "https://hetnacnc.com").replace(/\/$/, "")
  const paginas = PAGINAS.filter((p) => puede(u!.rol, p.clave))
  return (
    <div className="grid gap-3">
      <Tarjeta>
        <ul className="divide-y divide-[#EFEDE6]">
          {paginas.map((p) => (
            <li key={p.clave}>
              <a href={`/${locale}${p.ruta}`} className="flex min-h-[60px] items-center gap-3 py-3 active:bg-[#F8F7F2]">
                <span className="text-2xl">{p.icono}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold text-[#142033]"><TS>{p.nombre}</TS></span>
                  <span className="block text-[12px] text-[#6B675C]"><TS>{p.que}</TS></span>
                </span>
                <span className="text-[#9A968B]">›</span>
              </a>
            </li>
          ))}
        </ul>
      </Tarjeta>
      {u!.rol === "dueno" && (
        <a href={`${SITIO}/dashboard`} target="_blank" rel="noreferrer" className="text-center text-[12px] font-semibold text-[#C2560A]"><TS>Abrir el dashboard completo (mejor en computadora) →</TS></a>
      )}
    </div>
  )
}
