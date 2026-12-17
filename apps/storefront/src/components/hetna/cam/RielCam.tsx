"use client"

// Riel lateral del programa único del CAM (pantallas grandes): todas las herramientas a un lado,
// agrupadas en el orden de trabajo. En celular se usa la barra de arriba.
import { T } from "@/components/hetna/i18n/Idioma"
import { usePathname } from "next/navigation"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

import { PESTANAS } from "./herramientas-cam"

export function RielCam() {
  const ruta = usePathname() || ""
  const grupos = [...new Set(PESTANAS.map((p) => p.grupo))]
  return (
    <nav
      aria-label="Herramientas del CAM"
      className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-[104px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-white/10 bg-[#0A0C10] p-2 lg:flex"
    >
      {grupos.map((g) => (
        <div key={g} className="flex flex-col gap-1">
          <span className="px-1 text-[10.5px] font-bold uppercase tracking-wider text-white/35"><T>{g}</T></span>
          {PESTANAS.filter((p) => p.grupo === g).map((p) => {
            const activa = ruta.endsWith(p.href)
            return (
              <LocalizedClientLink
                key={p.href}
                href={p.href}
                aria-current={activa ? "page" : undefined}
                title={p.nombre}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1.5 text-center transition ${
                  activa ? "bg-[#F07A1A] text-white shadow-[0_0_14px_rgba(240,122,26,0.35)]" : "text-white/65 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span aria-hidden="true" className="text-[17px] leading-none">{p.icono}</span>
                <span className="text-[12px] font-bold leading-tight"><T>{p.corto}</T></span>
                <span className={`text-[9.5px] leading-tight ${activa ? "text-white/85" : "text-white/40"}`}><T>{p.nombre}</T></span>
              </LocalizedClientLink>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
