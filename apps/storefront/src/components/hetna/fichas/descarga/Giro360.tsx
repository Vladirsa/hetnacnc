"use client"

// Vista 360 de un diseño en madera. No es un modelo 3D: es UNA imagen con las 36 fotos
// de la vuelta completa (6 × 6) y se enseña un cuadro a la vez. Por eso abre rápido en
// el celular y nadie puede sacar el STL de aquí.
import { useEffect, useRef, useState } from "react"

import { T } from "@/components/hetna/i18n/Idioma"

const CUADROS = 36
const COLUMNAS = 6
// Arrastrar todo el ancho da poco más de una vuelta
const PIXELES_POR_CUADRO = 12

export function Giro360({ url, titulo }: { url: string; titulo: string }) {
  const [cuadro, setCuadro] = useState(0)
  const [lista, setLista] = useState<"cargando" | "lista" | "error">("cargando")
  const [tocada, setTocada] = useState(false)
  const arrastre = useRef<{ x: number; cuadro: number } | null>(null)
  const poner = (n: number) => setCuadro(((n % CUADROS) + CUADROS) % CUADROS)

  useEffect(() => {
    const im = new window.Image()
    im.onload = () => setLista("lista")
    im.onerror = () => setLista("error")
    im.src = url
    return () => {
      im.onload = im.onerror = null
    }
  }, [url])

  // Gira sola hasta que la tocan; quieta si la persona pidió menos movimiento
  useEffect(() => {
    if (lista !== "lista" || tocada || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const t = setInterval(() => setCuadro((c) => (c + 1) % CUADROS), 140)
    return () => clearInterval(t)
  }, [lista, tocada])

  if (lista === "error") return <p className="absolute inset-0 m-0 flex items-center justify-center p-6 text-center text-[14px] text-[#5B6370]"><T>No se pudo cargar la vista 360. Recarga la página.</T></p>

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Vista 360 de ${titulo}`}
        aria-valuemin={0}
        aria-valuemax={350}
        aria-valuenow={cuadro * 10}
        aria-valuetext={`${cuadro * 10} grados`}
        className="aspect-square h-full max-w-full cursor-grab touch-pan-y select-none bg-white outline-none focus-visible:ring-2 focus-visible:ring-[#E85D04] active:cursor-grabbing"
        style={lista === "lista" ? {
          backgroundImage: `url("${url}")`,
          backgroundSize: `${COLUMNAS * 100}% ${COLUMNAS * 100}%`,
          backgroundPosition: `${((cuadro % COLUMNAS) / (COLUMNAS - 1)) * 100}% ${(Math.floor(cuadro / COLUMNAS) / (COLUMNAS - 1)) * 100}%`,
        } : undefined}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          arrastre.current = { x: e.clientX, cuadro }
          setTocada(true)
        }}
        onPointerMove={(e) => {
          if (arrastre.current) poner(arrastre.current.cuadro - Math.round((e.clientX - arrastre.current.x) / PIXELES_POR_CUADRO))
        }}
        onPointerUp={() => (arrastre.current = null)}
        onPointerCancel={() => (arrastre.current = null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
          e.preventDefault()
          setTocada(true)
          poner(cuadro + (e.key === "ArrowRight" ? 1 : -1))
        }}
      />
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-[12.5px] font-semibold text-[#1E2329] shadow-sm">
        {lista === "cargando" ? <T>Cargando vista 360…</T> : <T>↔ Arrastra para girar</T>}
      </span>
    </div>
  )
}
