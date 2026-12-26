"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import { useCallback, useEffect, useRef, useState } from "react"

// Marco común de las vistas 3D (Caja3D y Malla3D): botón de pantalla completa
// y pie con la ayuda de uso. La vista de adentro se redibuja sola al cambiar
// de tamaño (ResizeObserver), así que aquí sólo se cambia el contenedor.
export function Visor3D({ children, alto = "h-[440px] lg:h-[600px]", oscuro = false, fijo = false }: { children: React.ReactNode; alto?: string; oscuro?: boolean; /** el 3D está fijo arriba y no estorba para bajar: el dedo lo gira sin tocar antes un botón */ fijo?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [completa, setCompleta] = useState(false)
  // En el celular, el visor ocupa casi toda la pantalla y atrapaba el dedo: la página no bajaba
  // (ronda 13, Mariana). Hasta tocar «Girar el modelo», una capa deja pasar el scroll.
  const [girando, setGirando] = useState(false)

  useEffect(() => {
    const onCambio = () => setCompleta(document.fullscreenElement === ref.current)
    document.addEventListener("fullscreenchange", onCambio)
    return () => document.removeEventListener("fullscreenchange", onCambio)
  }, [])

  const alternar = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else el.requestFullscreen?.().catch(() => {})
  }, [])

  return (
    <div ref={ref} className={`relative w-full ${fijo ? "[--min-visor:0px] lg:[--min-visor:260px]" : ""} ${oscuro ? "bg-[#0F151E]" : "bg-white"} ${completa ? "h-screen" : alto} [&>div:first-child]:h-full`}>
      {children}
      {!fijo && !completa && !girando && (
        <div className="absolute inset-0 z-[5] touch-pan-y [@media(pointer:fine)]:hidden">
          <button
            type="button"
            onClick={() => setGirando(true)}
            // arriba de los datos de Malla3D (medidas y si cabe en la cama), que en pantallas angostas usan hasta dos renglones
            className="absolute bottom-24 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full sm:bottom-16 bg-[#142033]/85 px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <T>Tocar para girar el modelo</T>
          </button>
        </div>
      )}
      {!fijo && !completa && girando && (
        <button
          type="button"
          onClick={() => setGirando(false)}
          className="absolute top-2 left-2 z-10 rounded-[8px] bg-[#142033]/85 px-3 py-1.5 text-[12.5px] font-semibold text-white [@media(pointer:fine)]:hidden"
        >
          <T>Listo, volver a bajar</T>
        </button>
      )}
      <button
        type="button"
        onClick={alternar}
        data-visor-completa=""
        className="absolute top-2 right-2 z-10 flex items-center gap-1.5 rounded-[8px] bg-[#142033]/85 px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#142033]"
        aria-label={completa ? "Salir de pantalla completa" : "Ver en pantalla completa"}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {completa ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /> : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
        </svg>
        <T>{completa ? "Salir" : "Pantalla completa"}</T>
      </button>
      <span className={`${fijo ? "max-lg:hidden" : ""} pointer-events-none absolute bottom-2 left-2 rounded-[6px] px-2 py-1 text-[11.5px] ${oscuro ? "bg-black/50 text-[#C9D2E0]" : "bg-white/80 text-[#4A4943]"}`}><span className="[@media(pointer:coarse)]:hidden"><T>Arrastra para girar · rueda para acercar</T></span><span className="hidden [@media(pointer:coarse)]:inline"><T>Arrastra para girar · pellizca para acercar</T></span></span>
    </div>
  )
}
