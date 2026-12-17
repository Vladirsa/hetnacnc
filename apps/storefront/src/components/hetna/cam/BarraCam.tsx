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
  { href: "/cam/accesorios", corto: "Accesorios", nombre: "listos para fabricar" },
  { href: "/cam/subir", corto: "2D", nombre: "Router y láser" },
  { href: "/cam/lab", corto: "3D", nombre: "3, 4 y 5 ejes" },
  { href: "/cam/torno", corto: "Torno", nombre: "eje rotativo" },
  { href: "/cam/simulador", corto: "Simulador", nombre: "prueba tu G-code" },
]

export function BarraCam() {
  const ruta = usePathname() || ""
  // Ronda 8 (Héctor): en celular la pestaña «Di…» salía cortada y un toque sacaba del diseño de muebles.
  // Ronda 14 (Irene): en celular la barra deslizable se movía al tocar y el segundo toque caía en otra
  // pestaña. Ahora en celular va en su propio renglón, sin deslizar, y todas caben (se acomodan en dos líneas si hace falta).
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && nav.current) nav.current.scrollLeft = Math.max(0, el.offsetLeft - 8)
  }, [ruta])
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0C10]/95 text-white backdrop-blur">
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 sm:flex-nowrap sm:py-0 lg:px-4">
        {/* Logo oficial de HetNa CNC, igual que en el Estudio (nada de punto y letras sueltas) */}
        <LocalizedClientLink href="/" className="flex min-h-[44px] shrink-0 items-center gap-2 text-[15px] font-extrabold tracking-wide" aria-label="Ir a HETNA CNC">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-hetna.webp" alt="HetNa CNC" width={135} height={36} className="h-8 w-auto sm:h-9" />
          <span className="text-[#F07A1A]"><T>CAM</T></span>
        </LocalizedClientLink>

        <div className="relative order-last w-full min-w-0 shrink sm:order-none sm:w-auto">
        <nav ref={nav} aria-label="Modo del CAM" className="flex min-w-0 flex-wrap justify-center gap-0.5 rounded-[10px] bg-white/[0.06] p-1 sm:flex-nowrap sm:justify-start sm:overflow-x-auto sm:overscroll-x-contain sm:[scrollbar-width:none]">
          {PESTANAS.map((p) => {
            const activa = ruta.endsWith(p.href)
            return (
              <LocalizedClientLink
                key={p.href}
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={`shrink-0 whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-bold transition sm:px-3 ${
                  activa ? "bg-[#F07A1A] text-white" : "text-white/65 hover:text-white"
                }`}
              >
                <T>{p.corto}</T>
                <span className="hidden font-medium md:inline"> · <T>{p.nombre}</T></span>
              </LocalizedClientLink>
            )
          })}
        </nav>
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
