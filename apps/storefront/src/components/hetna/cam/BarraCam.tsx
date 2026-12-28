"use client"

// Barra de arriba del CAM Studio (pantalla completa, como el 3D y 2D Studio):
// cambia entre Diseñar (vectores), Muebles (3D paramétrico), 2D (router y láser), 3D (3, 4 y 5 ejes) y Torno.
import { T } from "@/components/hetna/i18n/Idioma"
import { usePathname } from "next/navigation"
import { Fragment, useEffect, useRef } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { BotonTema } from "@/components/hetna/estudio/BotonTema"

import { InstalarApp } from "./InstalarApp"
import { BotonPantallaCompleta, GuardiaPantallaCompleta, usePantallaCompleta } from "./PantallaCompletaCam"
import { PESTANAS, entradaActiva } from "./herramientas-cam"

export function BarraCam() {
  const ruta = usePathname() || ""
  // Ronda 8 (Héctor): en celular la pestaña «Di…» salía cortada y un toque sacaba del diseño de muebles.
  // Ronda 14 (Irene): en celular la barra deslizable se movía al tocar y el segundo toque caía en otra
  // pestaña. Ahora en celular va en su propio renglón, sin deslizar, y todas caben (se acomodan en dos líneas si hace falta).
  const completa = usePantallaCompleta()
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (el && nav.current) nav.current.scrollLeft = Math.max(0, el.offsetLeft - 8)
  }, [ruta])
  return (
    <>
    {/* Diseñar ya trae su propio botón para salir en su barra: ahí la pestañita sobra y tapaba «Mi proyecto» */}
    <GuardiaPantallaCompleta sinPestanita={/\/cam\/disenar\/?$/.test(ruta)} />
    <header data-barra-cam className={`sticky top-0 z-40 border-b border-white/10 bg-[#0A0C10]/95 text-white backdrop-blur ${completa ? "hidden" : ""}`}>
      {/* La barra puede acomodarse en dos renglones en cualquier ancho: si los botones de la derecha no caben (por ejemplo
          cuando aparece «Instalar app» en una tableta), bajan al segundo renglón en vez de recortar las pestañas. */}
      <div className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 sm:py-1.5 lg:px-4">
        {/* Logo oficial de HetNa CNC, igual que en el Estudio (nada de punto y letras sueltas) */}
        <LocalizedClientLink href="/" className="flex min-h-[44px] shrink-0 items-center gap-2 text-[15px] font-extrabold tracking-wide" aria-label="Ir a HETNA CNC">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-hetna.webp" alt="HetNa CNC" width={135} height={36} className="h-8 w-auto sm:h-9" />
          <span className="text-[#F07A1A]"><T>CAM</T></span>
        </LocalizedClientLink>

        <div className="relative order-last w-full min-w-0 shrink sm:order-none sm:w-auto sm:shrink-0">
        <nav ref={nav} aria-label="Modo del CAM" className="flex min-w-0 flex-wrap justify-center gap-0.5 rounded-[10px] bg-white/[0.06] p-1 sm:flex-nowrap sm:justify-start sm:overflow-x-auto sm:overscroll-x-contain sm:[scrollbar-width:none]">
          {PESTANAS.map((p, i) => {
            const activa = entradaActiva(p, ruta)
            return (
              <Fragment key={p.href}>
              {i > 0 && PESTANAS[i - 1].grupo !== p.grupo && <span aria-hidden="true" className="mx-1 hidden h-5 w-px shrink-0 self-center bg-white/20 lg:block" />}
              <LocalizedClientLink
                href={p.href}
                aria-current={activa ? "page" : undefined}
                title={p.nombre}
                className={`shrink-0 whitespace-nowrap rounded-[8px] px-2 py-1.5 text-[13px] font-bold transition md:px-3 ${
                  activa ? "bg-[#F07A1A] text-white" : "text-white/65 hover:text-white"
                }`}
              >
                <T>{p.corto}</T>
                {/* La descripción larga sólo donde de verdad cabe junto a los botones de la derecha (con «Instalar app» incluido).
                    Antes salía también en tabletas (768 a 1023 px) y en 1536 px: las pestañas quedaban cortadas o escondidas. */}
                <span className="hidden font-medium min-[1720px]:inline"> · <T>{p.nombre}</T></span>
              </LocalizedClientLink>
              </Fragment>
            )
          })}
        </nav>
                </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 text-[13px] font-semibold">
          {/* en tableta se le deja el lugar a las pestañas: estas dos ligas vuelven en pantallas anchas */}
          <LocalizedClientLink href="/laboratorio-cam" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white lg:block">
            <T>Cómo funciona</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/disenar" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 hover:bg-white/10 hover:text-white lg:block">
            <T>Diseñar</T>
          </LocalizedClientLink>
          <LocalizedClientLink href="/user/cam" className="hidden rounded-[8px] px-2.5 py-1.5 text-white/65 min-[420px]:block hover:bg-white/10 hover:text-white">
            <T>Mis trabajos</T>
          </LocalizedClientLink>
          <BotonPantallaCompleta />
          <InstalarApp />
          <BotonTema />
        </div>
      </div>
    </header>
    </>
  )
}
