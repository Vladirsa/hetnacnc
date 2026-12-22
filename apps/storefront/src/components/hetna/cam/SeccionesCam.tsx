"use client"

// Barra de secciones de una pantalla unida del CAM (hoy: Maquinar, y Relieve + Accesorios).
// Cada sección sigue siendo una liga de siempre (/cam/subir, /cam/lab, /cam/torno, /cam/simulador): al cambiar
// de sección el trabajo se conserva porque las herramientas ya abiertas se quedan montadas.
import { T } from "@/components/hetna/i18n/Idioma"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

import { usePantallaCompleta } from "./PantallaCompletaCam"
import type { SeccionUnida } from "./herramientas-cam"

export function SeccionesCam({ secciones, activa }: { secciones: SeccionUnida[]; activa: string | null }) {
  const completa = usePantallaCompleta()
  return (
    <nav aria-label="Secciones de la pantalla" className={`flex-wrap items-center gap-2 border-b border-white/10 bg-[#0A0C10]/95 px-3 py-1.5 lg:px-4 ${completa ? "hidden" : "flex"}`}>
      <div role="tablist" className="inline-flex max-w-full overflow-x-auto rounded-[10px] bg-white/[0.06] p-1">
        {secciones.map((s) => {
          const elegida = s.herramienta === activa
          return (
            <LocalizedClientLink
              key={s.href}
              href={s.href}
              role="tab"
              aria-selected={elegida}
              aria-current={elegida ? "page" : undefined}
              className={`whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] font-bold transition sm:px-4 ${
                elegida ? "bg-[#F07A1A] text-white" : "text-white/70 hover:text-white"
              }`}
            >
              <T>{s.titulo}</T>
            </LocalizedClientLink>
          )
        })}
      </div>
      <span className="hidden text-[12px] text-white/45 sm:inline">
        <T>{secciones.find((s) => s.herramienta === activa)?.nota || ""}</T>
      </span>
    </nav>
  )
}
