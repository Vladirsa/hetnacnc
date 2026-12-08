"use client"

// Barra de arriba de los estudios de pantalla completa: cambia entre 3D y 2D
// y entre las herramientas del estudio, sin el encabezado ni el pie del sitio.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect } from "react"
import { useParams, usePathname } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BotonTema } from "./BotonTema"
import { ESCANEAR, ESTUDIOS, estudioDe, pestanaDe, type Estudio } from "@/lib/hetna/disenar"

// Con qué herramienta abre cada estudio desde el botón 3D/2D. No la primera
// pestaña: en temporada es la de Navidad y "2D Studio" abría Adornos navideños
// (ronda 3, dic 2026).
const INICIO_ESTUDIO: Record<Estudio, string> = { "3d": ESCANEAR, "2d": "caja-con-juntas" }

export function BarraEstudio() {
  const params = useParams()
  const ruta = usePathname() || ""
  // el catálogo de cajas (/disenar/cajas y /disenar/cajas/<Id>) cuenta como "Cajas"
  // y el organizador de cajón, que ahora es un tipo de caja
  const herramienta = String(params?.herramienta || "")
  const actual = /\/disenar\/cajas(\/|$)/.test(ruta) ? "caja-con-juntas" : pestanaDe(herramienta)
  const estudio: Estudio = estudioDe(actual)
  // En el celular las pestañas se desplazan de lado: deja a la vista la activa.
  // Sólo desplaza la tira de pestañas de lado (scrollIntoView podía mover la página).
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('[data-pestanas] [aria-current="page"]').forEach((a) => {
      const tira = a.closest<HTMLElement>("[data-pestanas]")
      if (!tira) return
      const ra = a.getBoundingClientRect(), rt = tira.getBoundingClientRect()
      tira.scrollLeft += ra.left - rt.left - (rt.width - ra.width) / 2
    })
  }, [actual])
  // Ronda 9 (Elena): la caja abría desplazada hasta el texto SEO del final.
  // Al entrar a una herramienta sin #ancla, arriba del todo.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0)
  }, [ruta])

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0C10]/95 text-white backdrop-blur">
      {/* En celular cabe justo: gap menor y la palabra HETNA sólo desde 400 px
          (la barra se salía hasta 38 px; prueba 2 con 20 celulares, dic 2026) */}
      <div className="flex h-14 min-w-0 items-center gap-2 px-3 sm:gap-3 lg:px-4">
        <LocalizedClientLink href="/" className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 text-[15px] font-extrabold tracking-wide" aria-label="Ir a HETNA CNC">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F07A1A] shadow-[0_0_12px_#F07A1A]" />
          <span className="hidden min-[400px]:inline"><T>HETNA</T></span>
        </LocalizedClientLink>

        <nav aria-label="Estudio" className="flex shrink-0 rounded-[10px] bg-white/[0.06] p-1">
          {(["3d", "2d"] as const).map((e) => (
            <LocalizedClientLink
              key={e}
              href={`/disenar/${INICIO_ESTUDIO[e]}`}
              aria-current={estudio === e ? "page" : undefined}
              className={`rounded-[8px] px-2.5 py-1 text-[13px] font-bold transition sm:px-3 ${
                estudio === e ? "bg-[#F07A1A] text-white" : "text-white/65 hover:text-white"
              }`}
            >
              <T>{ESTUDIOS[e].nombre}</T>
            </LocalizedClientLink>
          ))}
        </nav>

        <nav aria-label="Herramientas" className="hidden min-w-0 flex-1 lg:block">
          <Pestanas estudio={estudio} actual={actual} />
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 text-[13px] font-semibold sm:gap-1">
          <LocalizedClientLink href="/disenar" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white sm:block">
            <T>Todas</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/user" className="whitespace-nowrap rounded-[8px] px-2 py-1.5 text-white/65 sm:px-2.5 hover:bg-white/10 hover:text-white">
            <T>Mi cuenta</T>
          </LocalizedClientLink>
          <BotonTema />
        </div>
      </div>
      <nav aria-label="Herramientas" className="border-t border-white/5 px-3 pb-2 pt-1 lg:hidden">
        <Pestanas estudio={estudio} actual={actual} />
      </nav>
    </header>
  )
}

function Pestanas({ estudio, actual }: { estudio: Estudio; actual: string }) {
  return (
    <ul data-pestanas className="m-0 flex list-none gap-1 overflow-x-auto p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {ESTUDIOS[estudio].herramientas.map((h) => {
        const es = h.slug === actual
        return (
          <li key={h.slug} className="shrink-0">
            <LocalizedClientLink
              href={`/disenar/${h.slug}`}
              aria-current={es ? "page" : undefined}
              className={`block whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-semibold transition ${
                es ? "bg-white text-[#0D1015]" : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              <T>{h.corto}</T>
            </LocalizedClientLink>
          </li>
        )
      })}
    </ul>
  )
}
