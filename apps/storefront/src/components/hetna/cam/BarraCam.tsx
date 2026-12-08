"use client"

// Barra de arriba del CAM Studio (pantalla completa, como el 3D y 2D Studio):
// cambia entre Diseñar (vectores), Muebles (3D paramétrico), 2D (router y láser), 3D (3, 4 y 5 ejes) y Torno.
import { T } from "@/components/hetna/i18n/Idioma"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BotonTema } from "@/components/hetna/estudio/BotonTema"

const PESTANAS = [
  { href: "/cam/disenar", corto: "Diseñar", nombre: "vectores" },
  { href: "/cam/muebles", corto: "Muebles", nombre: "3D a tu medida" },
  { href: "/cam/relieve", corto: "Relieve", nombre: "tallado 3D" },
  { href: "/cam/subir", corto: "2D", nombre: "Router y láser" },
  { href: "/cam/lab", corto: "3D", nombre: "3, 4 y 5 ejes" },
  { href: "/cam/torno", corto: "Torno", nombre: "eje rotativo" },
  { href: "/cam/simulador", corto: "Simulador", nombre: "prueba tu G-code" },
]

export function BarraCam() {
  const ruta = usePathname() || ""
  // Ronda 8 (Héctor): en celular la pestaña «Di…» salía cortada y un toque sacaba del diseño de muebles.
  // La pestaña activa se lleva a la vista y un degradado avisa que la barra se desliza.
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && nav.current) nav.current.scrollLeft = Math.max(0, el.offsetLeft - 8)
  }, [ruta])
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0C10]/95 text-white backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 lg:px-4">
        <LocalizedClientLink href="/" className="flex shrink-0 items-center gap-2 text-[15px] font-extrabold tracking-wide" aria-label="Ir a HETNA CNC">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F07A1A] shadow-[0_0_12px_#F07A1A]" />
          <span>
            <T>HETNA</T> <span className="text-[#F07A1A]"><T>CAM</T></span>
            <span className="hidden sm:inline"> <T>Studio</T></span>
          </span>
        </LocalizedClientLink>

        <div className="relative min-w-0 shrink">
        <nav ref={nav} aria-label="Modo del CAM" className="flex min-w-0 snap-x overflow-x-auto overscroll-x-contain rounded-[10px] bg-white/[0.06] p-1 [scrollbar-width:none]">
          {PESTANAS.map((p) => {
            const activa = ruta.endsWith(p.href)
            return (
              <LocalizedClientLink
                key={p.href}
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={`shrink-0 snap-start whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[13px] font-bold transition sm:px-3 ${
                  activa ? "bg-[#F07A1A] text-white" : "text-white/65 hover:text-white"
                }`}
              >
                <T>{p.corto}</T>
                <span className="hidden font-medium md:inline"> · <T>{p.nombre}</T></span>
              </LocalizedClientLink>
            )
          })}
        </nav>
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-6 rounded-r-[10px] bg-gradient-to-l from-[#0A0C10] to-transparent sm:hidden" />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 text-[13px] font-semibold">
          <LocalizedClientLink href="/laboratorio-cam" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white md:block">
            <T>Cómo funciona</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/disenar" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white sm:block">
            <T>Diseñar</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/user/cam" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 min-[420px]:block hover:bg-white/10 hover:text-white">
            <T>Mis trabajos</T>
          </LocalizedClientLink>
          <BotonTema />
        </div>
      </div>
    </header>
  )
}
