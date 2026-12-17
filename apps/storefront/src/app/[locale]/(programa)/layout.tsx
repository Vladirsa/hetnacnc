import { redirect } from "next/navigation"

import { checkRegion } from "@/lib/helpers/check-region"
import { GUION_TEMA } from "@/lib/hetna/tema-estudio-guion"

import "../tema-claro-estudio.css"

// Programas de pantalla completa (Estudio de Muebles): sin el encabezado ni el
// pie del sitio ni la barra de los estudios; cada programa trae su propia barra.
export default async function ProgramaLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!(await checkRegion(locale))) return redirect("/")
  return (
    <div className="zona-estudio h-[100dvh] overflow-hidden bg-[#0D1015]" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: GUION_TEMA }} />
      <main id="contenido" className="h-full">
        {children}
      </main>
    </div>
  )
}
