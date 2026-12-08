import { redirect } from "next/navigation"

import { AvisoCafeDescargas } from "@/components/hetna/cafe/AvisoCafeDescargas"
import { BarraEstudio } from "@/components/hetna/estudio/BarraEstudio"
import { checkRegion } from "@/lib/helpers/check-region"
import { GUION_TEMA } from "@/lib/hetna/tema-estudio-guion"

import "../tema-claro-estudio.css"

// Los estudios 3D y 2D ocupan toda la pantalla, como un programa: sin el
// encabezado ni el pie del sitio, sólo su barra con las herramientas.
export default async function EstudioLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!(await checkRegion(locale))) return redirect("/")
  return (
    // data-tema="claro" lo pone el guion (fondo blanco elegido con el botón de la barra; lib/hetna/tema-estudio)
    <div className="zona-estudio flex min-h-[100dvh] flex-col bg-[#0D1015]" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: GUION_TEMA }} />
      <BarraEstudio />
      <main id="contenido" className="flex min-h-0 flex-1 flex-col">
        {children}
      </main>
      {/* "Invítanos un café" después de cualquier descarga de las herramientas */}
      <AvisoCafeDescargas sinMenu />
    </div>
  )
}
